import { CACHE, DATA } from "./paths.ts";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { FPS, plain, spokenWords, timeline, type Storyboard, type Word } from "../src/storyboard.ts";

const MODELS = path.join(DATA, "models");
const VOICE_CACHE = path.join(CACHE, "..", "voice");
const VOICE_RATE = 24000;
const WAV_HEADER = 44;

export type Heard = { text: string; start: number; end: number };
export type Line = { id: string; text: string; file: string; seconds: number };

/** Runs a Python helper in its own locked environment. Its job goes in as JSON. */
const python = (script: string, job: object) => {
  const r = spawnSync("uv", ["run", "--script", path.join(import.meta.dirname, script)], { input: JSON.stringify(job), encoding: "utf8", maxBuffer: 64 * 2 ** 20, windowsHide: true });
  if (r.status !== 0) throw new Error(`${script} failed: ${(r.error?.message ?? r.stderr).trim().slice(-600)}`);
  return r.stdout;
};

const NUMBER = /\d|\b(hundred|thousand|million|billion|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)\b/i;

/** How fast each line is spoken, next to the speed of the voice. A `pace` in the storyboard always wins. */
export const pace = (board: Storyboard, i: number) => {
  const { narration = "", pace: chosen, type } = board.scenes[i];
  if (chosen) return { slow: 0.88, normal: 1, quick: 1.1 }[chosen];
  if (board.voice.pacing === "even") return 1;
  const words = spokenWords(narration).length;
  const spoken = board.scenes.flatMap((s, n) => (s.narration ? [n] : []));
  if (i === spoken.at(-1)) return 0.92; // The closing line lands.
  if (type === "quote") return 0.94;
  if (NUMBER.test(narration)) return 0.95; // Numbers need a moment.
  if (i === spoken[0] || words <= 5) return 0.96; // An opening or a short, weighty line.
  return words >= 12 ? 1.03 : 1; // A long line moves on.
};

/** Speaks every narrated scene, or every paragraph of a script. Lines already spoken with the same words, voice and speed are reused. */
export const speak = async (board: Storyboard): Promise<Line[]> => {
  const jobs = board.script
    ? board.script.map((p, i) => ({ id: `paragraph ${i + 1}`, narration: p.text, speed: p.speed }))
    : board.scenes.flatMap(({ id, narration }, i) => (narration ? [{ id, narration, speed: pace(board, i) }] : []));
  await mkdir(VOICE_CACHE, { recursive: true });
  // The helper's own text is part of the key, so changing it or its engine version speaks everything again.
  const helper = await readFile(path.join(import.meta.dirname, "speak.py"), "utf8");
  const lines = jobs.map(({ id, narration, speed: own }) => {
    const speed = Number((board.voice.speed * own).toFixed(3));
    const key = createHash("sha256").update(JSON.stringify([helper, board.voice.name, speed, narration])).digest("hex").slice(0, 20);
    return { id, text: spokenWords(narration).join(" "), narration, speed, file: path.join(VOICE_CACHE, `${key}.wav`) };
  });
  const missing = lines.filter((l) => !existsSync(l.file));
  if (missing.length) python("speak.py", { models: path.join(MODELS, "kokoro"), voice: board.voice.name, lines: missing.map((l) => ({ text: l.narration, speed: l.speed, out: l.file })) });
  return Promise.all(lines.map(async ({ id, text, file }) => ({ id, text, file, seconds: ((await readFile(file)).length - WAV_HEADER) / 2 / VOICE_RATE })));
};

/** What Whisper hears in each file, also cached. */
export const listen = async (files: string[]): Promise<Heard[][]> => {
  const helper = await readFile(path.join(import.meta.dirname, "listen.py"), "utf8");
  const version = createHash("sha256").update(helper).digest("hex").slice(0, 8);
  // Named by content, so a changed recording is always heard again.
  const notes = new Map(await Promise.all(files.map(async (f) => [f, path.join(VOICE_CACHE, `${createHash("sha256").update(await readFile(f)).digest("hex").slice(0, 20)}.${version}.json`)] as const)));
  const missing = files.filter((f) => !existsSync(notes.get(f)!));
  if (missing.length) {
    const heard = JSON.parse(python("listen.py", { model: path.join(MODELS, "whisper-small.en"), files: missing })) as Heard[][];
    for (const [i, f] of missing.entries()) {
      await writeFile(`${notes.get(f)}.part`, JSON.stringify(heard[i]));
      await rename(`${notes.get(f)}.part`, notes.get(f)!);
    }
  }
  return Promise.all(files.map(async (f) => JSON.parse(await readFile(notes.get(f)!, "utf8"))));
};

/**
 * Moves a word next to a pause to the moment the sound really starts. Whisper can be 0.3 s off there,
 * while its times inside running speech are good and stay as they are.
 */
export const snapToSound = (heard: Heard[], samples: Int16Array): Heard[] => {
  const PER_SECOND = 50;
  const step = VOICE_RATE / PER_SECOND;
  const loud = Array.from({ length: Math.floor(samples.length / step) }, (_, i) => samples.subarray(i * step, (i + 1) * step).some((v) => Math.abs(v) > 650)); // about -34 dB
  return heard.map((w, i) => {
    const from = Math.round((heard[i - 1]?.end ?? 0) * PER_SECOND);
    let at = Math.round(w.start * PER_SECOND);
    if (loud[at]) {
      let back = at;
      while (back > from && loud[back - 1]) back--;
      // Reaching the previous word without a pause means this is running speech.
      if (back > from || i === 0) at = back;
    } else while (at < loud.length - 1 && !loud[at]) at++;
    const start = at === Math.round(w.start * PER_SECOND) ? w.start : at / PER_SECOND;
    return { ...w, start, end: Math.max(w.end, start) };
  });
};

/** What was said in each line, with word times matched to the sound. */
export const listenToLines = async (lines: Line[]): Promise<Heard[][]> => {
  const heard = await listen(lines.map((l) => l.file));
  return Promise.all(
    lines.map(async (l, i) => {
      const pcm = Uint8Array.from((await readFile(l.file)).subarray(WAV_HEADER));
      return snapToSound(heard[i], new Int16Array(pcm.buffer));
    }),
  );
};

/** Frames before the voice starts: just after the transition into the scene has finished. */
const lead = (board: Storyboard, i: number) => (i ? (board.scenes[i].transition?.frames ?? 0) + 2 : 12);
/** Frames of silence before the next line: longer after a question or an unfinished thought, shorter in mid-sentence. */
const breath = ({ narration = "" }: Storyboard["scenes"][number]) => {
  const end = narration.replace(/[\s*|"'”’)]+$/, "");
  if (/(\?|…|\.\.\.)$/.test(end)) return 16;
  return /[.!]$/.test(end) ? 4 : 0;
};
/** Frames after it ends: the breath, then the transition out. The last scene gets room to fade. */
const tail = (board: Storyboard, i: number) => (board.scenes[i + 1] ? (board.scenes[i + 1].transition?.frames ?? 0) + (board.voice.pacing === "even" ? 4 : breath(board.scenes[i])) : 45);

/** The voice decides how long a narrated scene lasts, so picture and sound cannot drift apart. */
export const fitToSpeech = (board: Storyboard, lines: Pick<Line, "id" | "seconds">[]): Storyboard => ({
  ...board,
  scenes: board.scenes.map((s, i) => {
    const line = lines.find((l) => l.id === s.id);
    return line ? { ...s, durationInFrames: Math.max(30, lead(board, i) + Math.ceil(line.seconds * FPS) + tail(board, i)) } : s;
  }),
});

const SMALL = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
const TENS = "twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
/** 250 as it is said: "two hundred and fifty". shortcut: whole numbers below a million; Whisper writes larger ones as "4 million". */
export const inWords = (n: number): string => {
  if (n < 20) return SMALL[n];
  if (n < 100) return TENS[Math.floor(n / 10) - 2] + (n % 10 ? `-${SMALL[n % 10]}` : "");
  const [size, name] = n < 1000 ? [100, "hundred"] : [1000, "thousand"];
  const rest = n % size;
  return `${inWords(Math.floor(n / size))} ${name}${rest ? ` ${rest < 100 ? "and " : ""}${inWords(rest)}` : ""}`;
};

/** Whisper writes "250" for "two hundred and fifty" and "light years" for "light-years". Puts such words back as the script has them. */
const likeScript = (script: string[], heard: Heard[]): Heard[] => {
  const written = ` ${script.map(plain).join(" ")} `;
  const joined = heard.reduce<Heard[]>((all, w) => {
    const last = all.at(-1);
    if (last && script.some((s) => s.includes("-") && plain(s) === plain(last.text + w.text))) all[all.length - 1] = { text: `${last.text}-${w.text}`, start: last.start, end: w.end };
    else all.push(w);
    return all;
  }, []);
  return joined.flatMap((w) => {
    const n = Number(w.text.replace(/,(?=\d{3})/g, "").replace(/[.,!?:;]+$/, ""));
    if (!/^\d/.test(w.text) || !Number.isInteger(n) || n >= 1e6) return [w];
    const said = [inWords(n), inWords(n).replace(/^one /, "a ")].map((t) => t.split(" ")).find((t) => written.includes(` ${t.map(plain).join(" ")} `));
    if (!said) return [w];
    // The words share the time of the number, longer ones taking more of it.
    const letters = said.join("").length;
    let at = w.start;
    return said.map((text) => ({ text, start: at, end: (at += ((w.end - w.start) * text.length) / letters) }));
  });
};

/**
 * Gives every script word the time it was heard. The script decides the spelling, Whisper only the times.
 * Also counts the differences: words never heard, words heard as something else, and extra words.
 */
export const align = (text: string, whisper: Heard[]) => {
  const script = spokenWords(text);
  // Whisper cuts "384,400" and "21.5" in two at the mark, cuts "held-out" in two at the hyphen, and writes "percent" as "%".
  const heard = likeScript(script, whisper.reduce<Heard[]>((all, w) => {
    const last = all.at(-1);
    if (last && ((/\d$/.test(last.text) && /^[.,]\d/.test(w.text)) || /^-\w/.test(w.text))) all[all.length - 1] = { text: last.text + w.text, start: last.start, end: w.end };
    else all.push(/^%\W*$/.test(w.text) ? { ...w, text: "percent" } : w);
    return all;
  }, []));
  const n = script.length;
  const m = heard.length;
  const same = (i: number, j: number) => plain(script[i]) === plain(heard[j].text);
  // Smallest number of edits between the two word lists.
  const cost = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => (i ? (j ? 0 : i) : j)));
  for (let i = 1; i <= n; i++)
    for (let j = 1; j <= m; j++) cost[i][j] = Math.min(cost[i - 1][j - 1] + (same(i - 1, j - 1) ? 0 : 1), cost[i - 1][j] + 1, cost[i][j - 1] + 1);

  const times: (Heard | undefined)[] = Array(n);
  const missing: string[] = [];
  const changed: string[] = [];
  const extra: string[] = [];
  for (let i = n, j = m; i || j; ) {
    if (i && j && cost[i][j] === cost[i - 1][j - 1] + (same(i - 1, j - 1) ? 0 : 1)) {
      if (!same(i - 1, j - 1)) changed.unshift(`${script[i - 1]} → ${heard[j - 1].text}`);
      times[--i] = heard[--j];
    } else if (i && cost[i][j] === cost[i - 1][j] + 1) missing.unshift(script[--i]);
    else extra.unshift(heard[--j].text);
  }
  return { script, times, missing, changed, extra };
};

/** Word times counted from the start of the scene. An unheard word shares the gap between its neighbours. */
export const captionWords = ({ script, times }: ReturnType<typeof align>, seconds: number, leadFrames: number): Word[] => {
  const words: Word[] = [];
  let from = 0;
  for (let i = 0; i < script.length; i++) {
    const known = times[i];
    let start = known?.start ?? from;
    let end = known?.end ?? from;
    if (!known) {
      let next = i;
      while (next < script.length && !times[next]) next++;
      const limit = times[next]?.start ?? seconds;
      end = start + Math.max(0, limit - start) / (next - i);
    }
    // In order, inside the line, and never overlapping.
    start = Math.min(Math.max(start, from), seconds);
    end = Math.min(Math.max(end, start), seconds);
    const ms = (s: number) => Math.round(s * 1000 + (leadFrames / FPS) * 1000);
    words.push({ text: script[i], startMs: ms(start), endMs: ms(end) });
    from = end;
  }
  return words;
};

export const addCaptions = (board: Storyboard, lines: Line[], heard: Heard[][]): Storyboard => ({
  ...board,
  scenes: board.scenes.map((s, i) => {
    const l = lines.findIndex((x) => x.id === s.id);
    return l < 0 ? s : { ...s, words: captionWords(align(lines[l].text, heard[l]), lines[l].seconds, lead(board, i)) };
  }),
});

const OPENING = 1; // seconds before the first word of a script
const CLOSING = 2.6; // seconds after its last

/** When each paragraph of a script starts, in seconds. */
const paragraphs = (board: Storyboard, lines: Pick<Line, "seconds">[]) => {
  let at = OPENING;
  return lines.map((l, i) => {
    const start = at;
    at += l.seconds + board.script![i].gap;
    return start;
  });
};

/** Cuts a script into its shots: each scene takes its share of the words and begins just before the first of them. */
export const cutScript = (board: Storyboard, lines: Pick<Line, "text" | "seconds">[], heard: Heard[][]): Storyboard => {
  const starts = paragraphs(board, lines);
  const words = lines.flatMap((l, i) => captionWords(align(l.text, heard[i]), l.seconds, 0).map((w) => ({ ...w, startMs: w.startMs + starts[i] * 1000, endMs: w.endMs + starts[i] * 1000 })));
  let next = 0;
  const shares = board.scenes.map((s) => words.slice(next, (next += spokenWords(s.narration!).length)));
  // Never before the last word of the shot before it has been said.
  const cuts = shares.map((own, i) => (i ? Math.max(Math.ceil((shares[i - 1].at(-1)!.endMs / 1000) * FPS - 2), Math.round((own[0].startMs / 1000 - (board.scenes[i].lead ?? 0.13)) * FPS)) : 0));
  cuts.push(Math.ceil((words.at(-1)!.endMs / 1000 + CLOSING) * FPS));
  return {
    ...board,
    scenes: board.scenes.map((s, i) => {
      const from = (cuts[i] / FPS) * 1000;
      const durationInFrames = cuts[i + 1] - cuts[i] + (s.transition?.frames ?? 0);
      // A transition begins early, over the end of the shot before, so the words keep their place in the film.
      const early = ((s.transition?.frames ?? 0) / FPS) * 1000;
      const limit = (durationInFrames / FPS) * 1000;
      return { ...s, durationInFrames, words: shares[i].map((w) => ({ text: w.text, startMs: Math.max(0, Math.round(w.startMs - from + early)), endMs: Math.min(limit, Math.round(w.endMs - from + early)) })) };
    }),
  };
};

/** Every line at its exact place on one silent track. */
export const voiceTrack = async (board: Storyboard, lines: Line[], output: string) => {
  const spans = timeline(board.scenes);
  const starts = board.script ? paragraphs(board, lines) : spans.flatMap(({ scene, start }, i) => (scene.narration ? [(start + lead(board, i)) / FPS] : []));
  const size = (spans.at(-1)!.end * VOICE_RATE * 2) / FPS;
  const track = Buffer.alloc(WAV_HEADER + size);
  // Same sound format as the lines, so their header is reused with the new length.
  (await readFile(lines[0].file)).copy(track, 0, 0, WAV_HEADER);
  track.writeUInt32LE(WAV_HEADER - 8 + size, 4);
  track.writeUInt32LE(size, 40);
  for (const [i, line] of lines.entries()) (await readFile(line.file)).copy(track, WAV_HEADER + Math.round(starts[i] * VOICE_RATE) * 2, WAV_HEADER);
  await writeFile(output, track);
};
