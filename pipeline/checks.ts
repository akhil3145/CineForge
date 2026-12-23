import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { CAPTION_CHARS, captionPages, FPS, sceneAssets, spokenWords, timeline, type Storyboard } from "../src/storyboard.ts";
import { run } from "./ffmpeg.ts";
import { VOICE, type Placed } from "./sound.ts";
import { align, type Heard, type Line } from "./voice.ts";

export type Check = { name: string; ok: boolean; detail: string };

const number = (text: string, pattern: RegExp) => Number(text.match(pattern)?.[1] ?? NaN);

/** Every listed asset must exist, hold data and be readable as media. */
export const checkAssets = (board: Storyboard, dir: string): Promise<Check[]> =>
  Promise.all(
    board.assets.map(async ({ file }) => {
      const name = `asset ${file}`;
      const info = await stat(path.join(dir, file)).catch(() => null);
      if (!info) return { name, ok: false, detail: "file is missing" };
      if (!info.size) return { name, ok: false, detail: "file is empty" };
      const probe = await run("ffprobe", ["-v", "error", "-show_entries", "stream=codec_type", "-of", "csv=p=0", path.join(dir, file)]).catch(
        (e: Error) => e,
      );
      return typeof probe === "string" && /video|audio/.test(probe)
        ? { name, ok: true, detail: "readable" }
        : { name, ok: false, detail: "not readable as media" };
    }),
  );

/** A clip that ends before its scene would leave a frozen or empty picture. */
export const checkFootage = async (board: Storyboard, dir: string): Promise<Check> => {
  const clips = board.scenes.flatMap((s) => sceneAssets(s).filter((a) => /\.(mp4|webm|mov)$/i.test(a)).map((file) => ({ id: s.id, file, needed: s.durationInFrames / FPS })));
  const faults = await Promise.all(
    clips.map(async ({ id, file, needed }) => {
      const seconds = Number(await run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path.join(dir, file)]));
      return seconds >= needed ? [] : [`${id}: ${file} lasts ${seconds.toFixed(1)}s, the scene ${needed.toFixed(1)}s`];
    }),
  );
  return { name: "clip lengths", ok: !faults.flat().length, detail: faults.flat().join("; ") || "every clip lasts as long as its scene" };
};

/** Finds flattened peaks. Runs on source audio, because lowering the volume later would hide them. */
export const checkClipping = async (file: string): Promise<Check> => {
  const out = await run("ffmpeg", ["-hide_banner", "-i", file, "-af", "aformat=sample_fmts=s16,astats=measure_perchannel=none", "-f", "null", "-"]);
  const peak = number(out, /Peak level dB: (\S+)/);
  const count = number(out, /\] Peak count: (\S+)/);
  const flat = number(out, /Flat factor: (\S+)/);
  // Calibrated on known files: clean music and noise stay under 5, pure hums reach 14, clipped music reaches 32.
  // shortcut: mild clipping that was later turned down is not detected. Narration is checked before any gain is applied.
  const ok = !(peak > -0.1 && count > 8) && !(peak > -20 && flat > 20);
  return { name: `clipping ${path.basename(file)}`, ok, detail: `peak ${peak.toFixed(1)} dB, ${count} samples at peak, flatness ${flat.toFixed(1)}` };
};

/** Compares what was heard with the script, line by line. */
export const checkNarration = (lines: Pick<Line, "id" | "text" | "say">[], heard: Heard[][]): Check[] =>
  lines.map(({ id, text, say }, i) => {
    const { script, missing, changed, extra } = align(say ?? text, heard[i]);
    // Whisper may write a word differently ("38" for "thirty-eight"), but a word it never heard is a fault.
    // The small model is weaker in Hindi: it may join or drop a short word there, so all faults count toward one limit.
    const limit = Math.max(1, Math.floor(script.length * 0.2));
    const ok = say ? missing.length + changed.length + extra.length <= limit : missing.length === 0 && changed.length + extra.length <= limit;
    const notes = [missing.length && `not heard: ${missing.join(", ")}`, changed.length && `heard differently: ${changed.join(", ")}`, extra.length && `extra: ${extra.join(", ")}`].filter(Boolean);
    return { name: `narration ${id}`, ok, detail: notes.join("; ") || `all ${script.length} words heard` };
  });

/** Every narrated scene has readable captions that stay in order and inside the scene. */
export const checkCaptions = (board: Storyboard): Check => {
  const faults = board.scenes.flatMap((s) => {
    if (!s.narration) return [];
    const words = s.words ?? [];
    const limit = (s.durationInFrames / FPS) * 1000;
    const found: string[] = [];
    if (words.map((w) => w.text).join(" ") !== spokenWords(s.narration).join(" ")) found.push("text differs from the script");
    if (words.some((w, i) => w.endMs < w.startMs || w.startMs < (words[i - 1]?.endMs ?? 0))) found.push("words overlap or run backwards");
    for (const chars of Object.values(CAPTION_CHARS))
      for (const p of captionPages(words, chars, limit)) {
        const text = p.words.map((w) => w.text).join(" ");
        if (text.length > chars) found.push(`"${text}" is too wide`);
        if (p.endMs - p.startMs < 250) found.push(`"${text}" flashes past`);
        if (p.endMs > limit) found.push(`"${text}" outlasts its scene`);
      }
    return found.map((f) => `${s.id}: ${f}`);
  });
  return { name: "captions", ok: faults.length === 0, detail: faults.join("; ") || `${board.scenes.reduce((n, s) => n + (s.words?.length ?? 0), 0)} words, in order and in bounds` };
};

/**
 * Listens to the finished soundtrack, music included, and compares each word with the moment its caption lights up.
 * This catches a line that was mixed in at the wrong place, which the line-by-line check cannot see.
 */
export const checkSync = (board: Storyboard, heard: Heard[]): Check => {
  const words = timeline(board.scenes).flatMap(({ scene, start }) => (scene.words ?? []).map((w) => ({ text: w.text, at: start / FPS + w.startMs / 1000 })));
  const hindi = board.script?.every((p) => p.say);
  const said = hindi ? board.script!.flatMap((p) => spokenWords(p.say!)) : words.map((w) => w.text);
  const { times } = align(said.join(" "), heard);
  // The Hindi listener starts the first word after a pause too early, inside the silence. Those words count as heard, but not for their time.
  const paused = (i: number) => hindi && (!i || /[,.?!…।]$/.test(words[i - 1].text));
  const found = times.filter(Boolean).length / words.length;
  const drift = times.flatMap((t, i) => (t && !paused(i) ? [Math.abs(t.start - words[i].at)] : [])).sort((a, b) => a - b);
  const typical = drift[Math.floor(drift.length * 0.95)] ?? Infinity;
  // In Hindi a few words go unheard by the small model; the ones it does hear still prove where the voice sits.
  return { name: "caption timing", ok: found >= (hindi ? 0.8 : 0.9) && typical <= 0.35, detail: `${Math.round(found * 100)}% of words heard in the mix, 95% of them within ${typical.toFixed(2)}s of their caption` };
};

/** Every effect must be heard on the effects track at the moment it was placed. */
export const checkEffects = async (track: string, placed: Placed[], frames: number): Promise<Check> => {
  const pcm = Uint8Array.from((await readFile(track)).subarray(-Math.round((frames / FPS) * 48000) * 4));
  const samples = new Int16Array(pcm.buffer);
  const faults = placed.flatMap((p) => {
    const from = Math.round(p.moment * 48000) * 2;
    // A one-off sound is heard within a quarter of a second, a scene-long one by the middle of the scene.
    const heard = samples.subarray(from, from + (p.fill ? p.seconds / 2 : 0.25) * 48000 * 2).reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    return heard < 60 ? [`${p.scene}: ${p.sound} is silent at ${p.moment.toFixed(2)}s`] : [];
  });
  return { name: "sound effects", ok: faults.length === 0, detail: faults.join("; ") || `${placed.length} heard at their moments` };
};

/** Loudness of the last 0.4 s, every 0.1 s. */
const momentary = async (file: string) =>
  [...(await run("ffmpeg", ["-v", "error", "-i", file, "-af", "ebur128=metadata=1,ametadata=print:key=lavfi.r128.M:file=-", "-f", "null", "-"])).matchAll(/lavfi\.r128\.M=(\S+)/g)].map((m) => Number(m[1]));

/**
 * Measures the music on its own track while someone speaks. The loudest moment decides, not the average,
 * so one line with the music still up, or one loud passage in the music itself, is enough to fail.
 */
export const checkDucking = async (music: string, spans: [number, number][]): Promise<Check> => {
  const m = await momentary(music);
  const under = spans.flatMap(([a, b]) => m.slice(Math.ceil((a + 0.4) * 10), Math.floor(b * 10)).map((level, i) => ({ level, at: a + 0.4 + i / 10 })));
  const worst = under.reduce((x, y) => (y.level > x.level ? y : x), { level: -Infinity, at: 0 });
  const gap = VOICE - worst.level;
  return { name: "music under the voice", ok: gap >= 10, detail: `at least ${gap.toFixed(0)} LU quieter than the voice${gap < 10 ? `, needs 10. It is loudest at ${worst.at.toFixed(1)}s: choose calmer music` : ""}` };
};

type Expected = { width: number; height: number; frames: number };

/** Measures the finished file itself, so nothing upstream is taken on trust. */
export const checkVideo = async (file: string, want: Expected): Promise<Check[]> => {
  const [info, packets, scan] = await Promise.all([
    run("ffprobe", ["-v", "error", "-show_streams", "-of", "json", file]).then((s) => JSON.parse(s).streams as Record<string, string>[]),
    run("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "packet=pts_time", "-of", "csv=p=0", file]),
    run("ffmpeg", [
      "-hide_banner", "-i", file,
      "-vf", "blackdetect=d=0.03:pic_th=0.98:pix_th=0.10,freezedetect=n=-60dB:d=0.5",
      "-af", "ebur128=peak=true", "-f", "null", "-",
    ]),
  ]);
  const v = info.find((s) => s.codec_type === "video");
  const a = info.find((s) => s.codec_type === "audio");
  const pts = packets.split(/[\s,]+/).filter(Boolean).map(Number).sort((x, y) => x - y);
  const gaps = pts.slice(1).filter((t, i) => Math.abs(t - pts[i] - 1 / FPS) > 0.001).length;
  const seconds = want.frames / FPS;
  const black = [...scan.matchAll(/black_start:(\S+) black_end:(\S+)/g)].map((m) => `${m[1]}-${m[2]}s`);
  const frozen = [...scan.matchAll(/freeze_start: (\S+)/g)].map((m) => `${m[1]}s`);
  const summary = scan.slice(scan.lastIndexOf("Summary:"));
  const lufs = number(summary, /I:\s+(\S+) LUFS/);
  const peak = number(summary, /Peak:\s+(\S+) dBFS/);
  return [
    {
      name: "format",
      ok: v?.codec_name === "h264" && Number(v.width) === want.width && Number(v.height) === want.height && v.r_frame_rate === `${FPS}/1` && a?.sample_rate === "48000",
      detail: `${v?.codec_name} ${v?.width}x${v?.height} ${v?.r_frame_rate} fps, audio ${a?.sample_rate ?? "missing"}`,
    },
    { name: "frames and joins", ok: pts.length === want.frames && gaps === 0, detail: `${pts.length} of ${want.frames} frames, ${gaps} uneven gaps` },
    {
      name: "audio length",
      ok: Math.abs(Number(a?.duration) - seconds) <= 1 / FPS && Math.abs(Number(a?.start_time)) <= 0.001,
      detail: `audio ${a?.duration ?? "missing"} s, video ${seconds.toFixed(3)} s`,
    },
    { name: "black frames", ok: black.length === 0, detail: black.join(", ") || "none" },
    { name: "frozen picture", ok: frozen.length === 0, detail: frozen.join(", ") || "none" },
    { name: "loudness", ok: Math.abs(lufs + 14) <= 1, detail: `${lufs} LUFS` },
    { name: "true peak", ok: peak <= -1, detail: `${peak} dBTP` },
  ];
};
