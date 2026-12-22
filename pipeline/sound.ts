import { CACHE } from "./paths.ts";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { AMBIENT, FPS, ONCE, plain, timeline, totalFrames, type Effect, type Storyboard } from "../src/storyboard.ts";
import { run } from "./ffmpeg.ts";

const RATE = 48000;
type Name = (typeof ONCE)[number] | (typeof AMBIENT)[number];

/** Repeatable noise: the same sound file every time. */
const noise = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
  return ((x ^ (x >>> 14)) >>> 0) / 2 ** 31 - 1;
};

/** Noise through a filter whose pitch can move. `width` near 2 is airy, near 0.3 is a whistle. */
const air = (seed: number, width: number, kind: "band" | "low" = "band") => {
  const next = noise(seed);
  let low = 0;
  let band = 0;
  return (hz: number) => {
    const f = 2 * Math.sin((Math.PI * hz) / RATE);
    low += f * band;
    band += f * (next() - low - width * band);
    return kind === "band" ? band : low;
  };
};

/** A tone whose pitch can move without clicks. */
const tone = () => {
  let phase = 0;
  return (hz: number) => Math.sin((phase += (2 * Math.PI * hz) / RATE));
};

const bell = (t: number, middle: number, width: number) => Math.exp(-(((t - middle) / width) ** 2));
const fall = (t: number, seconds: number) => (t < 0 ? 0 : Math.exp(-t / seconds) * Math.min(1, t / 0.002));

/**
 * Each sound is a function of time for one side, so left and right get their own noise and sound wide.
 * `peak` is the moment that should land on the picture: a riser ends on it, an impact starts on it.
 */
const SOUNDS: Record<Name, { seconds: number; peak: number; make: (side: number) => (t: number) => number }> = {
  whoosh: { seconds: 1, peak: 0.5, make: (side) => { const n = air(side + 1, 0.7); return (t) => n(250 + 2200 * bell(t, 0.5, 0.22)) * bell(t, 0.47 + side * 0.06, 0.17); } },
  impact: { seconds: 1.8, peak: 0.01, make: (side) => { const n = air(side + 3, 1.4, "low"); const s = tone(); return (t) => s(44 + 80 * Math.exp(-t / 0.05)) * fall(t, 0.38) + n(900) * fall(t, 0.05) * 0.8; } },
  riser: { seconds: 2.2, peak: 2.1, make: (side) => { const n = air(side + 5, 0.5); const s = tone(); return (t) => { const up = Math.min(1, t / 2.1); return (n(300 + 3800 * up ** 2) + 0.12 * s(110 + 330 * up ** 2)) * up ** 2.4 * (t > 2.1 ? Math.exp(-(t - 2.1) / 0.015) : 1); }; } },
  tick: { seconds: 0.12, peak: 0.002, make: () => { const a = tone(); const b = tone(); return (t) => (a(2100) + 0.5 * b(3400)) * fall(t, 0.012); } },
  pop: { seconds: 0.2, peak: 0.02, make: () => { const s = tone(); return (t) => s(320 + 560 * Math.min(1, t / 0.07)) * fall(t, 0.035); } },
  chime: { seconds: 2.4, peak: 0.005, make: (side) => { const s = [tone(), tone(), tone(), tone()]; return (t) => s[0](659.3 + side) * fall(t, 0.9) + 0.6 * s[1](987.8 - side) * fall(t, 0.7) + 0.25 * s[2](1818) * fall(t, 0.3) + 0.12 * s[3](3560) * fall(t, 0.12); } },
  shutter: { seconds: 0.3, peak: 0.004, make: (side) => { const a = air(side + 7, 0.9); const b = air(side + 9, 0.9); return (t) => a(3200) * fall(t, 0.009) + 0.8 * b(2100) * fall(t - 0.085, 0.014); } },
  wind: { seconds: 8, peak: 0, make: (side) => { const n = air(side + 11, 0.45); return (t) => n(330 + 170 * Math.sin(0.9 * t + side) + 80 * Math.sin(2.3 * t)) * (0.7 + 0.3 * Math.sin(1.1 * t + side * 0.6)); } },
  waves: { seconds: 8, peak: 0, make: (side) => { const n = air(side + 13, 1.3); return (t) => { const swell = 0.5 + 0.5 * Math.sin((2 * Math.PI * t) / 5 - 1 + side * 0.25); return n(380 + 900 * swell) * (0.25 + 0.75 * swell ** 2); }; } },
  rumble: { seconds: 8, peak: 0, make: (side) => { const n = air(side + 15, 1, "low"); return (t) => n(75 + 15 * Math.sin(1.7 * t)) * (0.8 + 0.2 * Math.sin(2.9 * t + side)); } },
};

/** Writes 16-bit stereo. Samples are scaled so the loudest one sits at -1 dB. */
const wav = (left: Float64Array, right: Float64Array) => {
  const top = Math.max(...[left, right].map((side) => side.reduce((m, v) => Math.max(m, Math.abs(v)), 0)));
  const data = Buffer.alloc(44 + left.length * 4);
  data.write("RIFF", 0); data.writeUInt32LE(36 + left.length * 4, 4); data.write("WAVEfmt ", 8); data.writeUInt32LE(16, 16);
  data.writeUInt16LE(1, 20); data.writeUInt16LE(2, 22); data.writeUInt32LE(RATE, 24); data.writeUInt32LE(RATE * 4, 28);
  data.writeUInt16LE(4, 32); data.writeUInt16LE(16, 34); data.write("data", 36); data.writeUInt32LE(left.length * 4, 40);
  left.forEach((v, i) => { data.writeInt16LE(Math.round((v / top) * 29200), 44 + i * 4); data.writeInt16LE(Math.round((right[i] / top) * 29200), 46 + i * 4); });
  return data;
};

/** Makes one built-in sound. Takes a few milliseconds, so it is simply made again on every run. */
export const makeSound = async (name: Name) => {
  const { seconds, make } = SOUNDS[name];
  const side = (n: number) => { const f = make(n); return Float64Array.from({ length: seconds * RATE }, (_, i) => f(i / RATE) * Math.min(1, (seconds - i / RATE) / 0.1)); }; // The last 0.1 s fades, so nothing is cut off while it rings.
  const dir = path.join(CACHE, "..", "sounds");
  await mkdir(dir, { recursive: true });
  const file = path.join(dir, `${name}.wav`);
  await writeFile(file, wav(side(0), side(1)));
  return file;
};

/** Integrated loudness in LUFS. `seconds` measures only that much, repeating a shorter file. */
export const loudness = async (file: string, seconds?: number) => {
  const out = await run("ffmpeg", ["-hide_banner", ...(seconds ? ["-stream_loop", "-1", "-t", `${seconds}`] : []), "-i", file, "-af", "ebur128", "-f", "null", "-"]);
  return Number(out.slice(out.lastIndexOf("Summary:")).match(/I:\s+(\S+) LUFS/)?.[1]);
};

const loudest = async (file: string) => Number((await run("ffmpeg", ["-hide_banner", "-i", file, "-af", "aformat=channel_layouts=stereo,volumedetect", "-f", "null", "-"])).match(/max_volume: (\S+) dB/)?.[1]);

/** `moment` is when it should be noticed, `start` when the file begins to play. Both in seconds of the film. */
export type Placed = Effect & { scene: string; moment: number; start: number; seconds: number };

/** When every effect plays. Needs the finished captions, because an effect can sit on a spoken word. */
export const placeEffects = (board: Storyboard): Placed[] =>
  timeline(board.scenes).flatMap(({ scene, start, end }) =>
    (scene.effects ?? []).map((e) => {
      const word = typeof e.at === "string" ? scene.words?.find((w) => plain(w.text) === plain(e.at as string)) : undefined;
      if (typeof e.at === "string" && !word) throw new Error(`scene ${scene.id}: no time is known for the word "${e.at}"`);
      const into = word ? word.startMs / 1000 : typeof e.at === "number" ? e.at : (scene.transition?.frames ?? 0) / 2 / FPS;
      const moment = start / FPS + (e.fill ? 0 : into);
      const own = SOUNDS[e.sound as Name] as (typeof SOUNDS)[Name] | undefined;
      const seconds = e.fill ? (end - start) / FPS : (own?.seconds ?? Infinity);
      return { ...e, scene: scene.id, moment, start: moment - (e.fill ? 0 : (own?.peak ?? 0)), seconds };
    }),
  );

// Levels before the final gain, in LUFS except the one marked as a peak.
export const VOICE = -23;
const MUSIC = { speaking: VOICE - 18, open: VOICE - 6, alone: VOICE + 3 };
const ONCE_PEAK = -14;
const FILL_LOUDNESS = -38;

/** Seconds the music takes to go down before speech, stay down after it, and come back up. */
const DUCK = { down: 0.35, hold: 0.15, up: 0.8 };

/** When someone is speaking, in seconds. A gap too short for the music to come back and leave again is not a gap. */
export const speechSpans = (board: Storyboard) => {
  const spans: [number, number][] = [];
  for (const { scene, start } of timeline(board.scenes))
    for (const w of scene.words ?? []) {
      const [from, to] = [w.startMs, w.endMs].map((ms) => start / FPS + ms / 1000);
      const last = spans.at(-1);
      if (last && from - last[1] < DUCK.down + DUCK.hold + DUCK.up + 0.4) last[1] = Math.max(last[1], to);
      else spans.push([from, to]);
    }
  return spans;
};

/** The music on its own: repeated or cut to length, at its level, and lowered while someone speaks. */
export const musicTrack = async (music: string, output: string, seconds: number, spans: [number, number][]) => {
  const top = spans.length ? MUSIC.open : MUSIC.alone;
  // 1 while speaking, 0 when not, with a slope on each side.
  const speaking = spans.map(([a, b]) => `clip(min((t-${(a - DUCK.down - 0.05).toFixed(3)})/${DUCK.down},(${(b + DUCK.hold + DUCK.up).toFixed(3)}-t)/${DUCK.up}),0,1)`).join("+");
  const duck = spans.length ? `,asetnsamples=240,volume='pow(10,(${MUSIC.speaking - MUSIC.open}/20)*(${speaking}))':eval=frame` : "";
  await run("ffmpeg", [
    "-v", "error", "-y", "-stream_loop", "-1", "-i", music,
    "-af", `atrim=0:${seconds},aresample=${RATE},aformat=channel_layouts=stereo,volume=${(top - (await loudness(music, seconds))).toFixed(2)}dB${duck},afade=t=in:d=0.4,afade=t=out:st=${seconds - 1.2}:d=1.2`,
    "-c:a", "pcm_s16le", output,
  ]);
};

/** Every effect at its place on one track as long as the film. */
export const effectsTrack = async (board: Storyboard, assets: string, output: string) => {
  const placed = placeEffects(board);
  const length = totalFrames(board.scenes) / FPS;
  const files = await Promise.all(placed.map((p) => (p.sound.includes(".") ? path.join(assets, p.sound) : makeSound(p.sound as Name))));
  const levels = await Promise.all(placed.map(async (p, i) => p.gain + (p.fill ? FILL_LOUDNESS - (await loudness(files[i], p.seconds)) : ONCE_PEAK - (await loudest(files[i])))));
  const chains = placed.map((p, i) => {
    const skip = Math.max(0, -p.start); // The part that would play before the film begins.
    const fades = p.fill ? `,afade=t=in:d=0.4,afade=t=out:st=${p.seconds - 0.4}:d=0.4` : "";
    return `[${i}]aresample=${RATE},aformat=channel_layouts=stereo,atrim=${skip}${p.seconds === Infinity ? "" : `:${p.seconds}`},asetpts=N/SR/TB,volume=${levels[i].toFixed(2)}dB${fades},adelay=${Math.round(Math.max(0, p.start) * RATE)}S:all=1[e${i}]`;
  });
  await run("ffmpeg", [
    "-v", "error", "-y", ...files.flatMap((f, i) => [...(placed[i].fill ? ["-stream_loop", "-1"] : []), "-i", f]),
    "-filter_complex", `${chains.join(";")};anullsrc=r=${RATE}:cl=stereo,atrim=0:${length}[base];[base]${placed.map((_, i) => `[e${i}]`).join("")}amix=inputs=${placed.length + 1}:normalize=0:duration=first`,
    "-c:a", "pcm_s16le", output,
  ]);
  return placed;
};
