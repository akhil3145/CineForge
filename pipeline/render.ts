import { CACHE } from "./paths.ts";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { bundle } from "@remotion/bundler";
import { openBrowser, renderMedia, renderStill, selectComposition } from "@remotion/renderer";
import { FORMATS, FPS, sceneAssets, timeline, totalFrames, type Format, type Scene, type Storyboard } from "../src/storyboard.ts";
import { checkVideo, type Check } from "./checks.ts";
import { run } from "./ffmpeg.ts";
import { loudness, VOICE } from "./sound.ts";

const REPO = path.resolve(import.meta.dirname, "..");
// angle uses the Intel GPU. It leaks memory, so each segment gets a fresh browser.
const CHROME = { gl: "angle" } as const;
const ENCODE = { codec: "h264-ts", crf: 18, x264Preset: "veryfast", colorSpace: "bt709", jpegQuality: 90, concurrency: 2, muted: true } as const;

const sha = (data: string | Buffer) => createHash("sha256").update(data).digest("hex").slice(0, 20);

/** Whether a source file can change a picture of this scene. A file that belongs to another kind of scene, or another drawing, cannot. */
export const concerns = (file: string, scene: Scene) => {
  const [, name, view] = file.replaceAll("\\", "/").match(/^scenes\/(\w+?)(?:\/(\w+))?\.tsx$/) ?? [];
  if (!name) return true;
  if ({ WorldMap: "map" }[name] !== scene.type && name.toLowerCase() !== scene.type) return false;
  return !view || view === "parts" || ("view" in scene && view.toLowerCase() === scene.view);
};

/** Fingerprints, for any scene, everything outside the storyboard that can change its pixels. */
export const sources = async () => {
  const files = (await readdir(path.join(REPO, "src"), { recursive: true })).filter((f) => /\.(tsx?|json)$/.test(f)).sort();
  const parts = await Promise.all(files.map(async (f) => ({ f, hash: f + sha(await readFile(path.join(REPO, "src", f))) })));
  const rest = sha(await readFile(path.join(REPO, "package-lock.json"))) + JSON.stringify([ENCODE, CHROME]);
  return (scene: Scene) => sha(parts.filter(({ f }) => concerns(f, scene)).map((p) => p.hash).join() + rest);
};

export type Segment = { id: string; from: number; to: number; key: string };

/**
 * One segment per scene. It starts where the scene starts, so it holds the transition from the
 * previous scene. The key covers exactly those scenes: an edit re-renders one or two segments.
 */
export const segments = (board: Storyboard, salt: string, assetHash: Record<string, string> = {}, code: (scene: Scene) => string = () => ""): Segment[] => {
  const spans = timeline(board.scenes);
  const print = (i: number) => {
    const s = { ...board.scenes[i], effects: undefined }; // A new sound needs no new picture.
    return [s, sceneAssets(s).map((a) => assetHash[a] ?? null), code(s)];
  };
  return spans.map(({ scene, start, end }, i) => ({
    id: scene.id,
    from: start,
    to: spans[i + 1]?.start ?? end,
    // The theme colours every scene; a screen after a screen stays in its window instead of arriving.
    // The counter shows time since the film began, so with it every scene depends on where it starts.
    key: sha(JSON.stringify([salt, board.theme, print(i), board.scenes[i - 1]?.type, scene.transition ? print(i - 1) : null, (spans[i + 1]?.start ?? end) - start, board.counter ? [board.counter, start] : null])),
  }));
};

/** Mixes the finished tracks, brings them to -14 LUFS, and cuts them to exactly the length of the picture. */
export const master = async (music: string | undefined, output: string, frames: number, voice?: string, effects?: string) => {
  const seconds = frames / FPS;
  const inputs = ["-hide_banner", "-y", ...(music ? ["-stream_loop", "-1", "-i", music] : ["-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo"]), ...[voice, effects].flatMap((f) => (f ? ["-i", f] : []))];
  const parts = [`[0]atrim=0:${seconds},aformat=channel_layouts=stereo[m]`];
  if (voice) parts.push(`[1]volume=${(VOICE - (await loudness(voice))).toFixed(2)}dB,acompressor=threshold=-20dB:ratio=3:attack=5:release=90,aresample=48000,aformat=channel_layouts=stereo[v]`);
  if (effects) parts.push(`[${voice ? 2 : 1}]anull[e]`);
  const mix = `${parts.join(";")};[m]${voice ? "[v]" : ""}${effects ? "[e]" : ""}amix=inputs=${parts.length}:normalize=0:duration=first`;
  // One gain for the whole film, then a limiter for the peaks. FFmpeg's loudnorm would change the volume as it goes and undo the ducking.
  const finish = (gain: number) => `${mix},volume=${gain.toFixed(2)}dB,aresample=192000,alimiter=limit=-2dB:level=false:attack=2:release=60:latency=true,aresample=48000`;
  let gain = 0;
  // The limiter takes a little loudness away, so the second round measures with it and corrects for that.
  for (let i = 0; i < 2; i++) {
    const out = await run("ffmpeg", [...inputs, "-filter_complex", `${i ? finish(gain) : mix},ebur128`, "-f", "null", "-"]);
    gain += -14 - Number(out.slice(out.lastIndexOf("Summary:")).match(/I:\s+(\S+) LUFS/)?.[1]);
  }
  await run("ffmpeg", [...inputs, "-filter_complex", finish(gain), "-ac", "2", "-c:a", "pcm_s16le", output]);
};

// The bundler cache takes over 70 MB and saves no time here: 1.0 to 1.3 s without it, 1.7 s with it.
export const makeBundle = (assets: string) =>
  // shortcut: Remotion copies the assets into every bundle on Windows. Fine until a project holds gigabytes; then serve them over localhost.
  bundle({ entryPoint: path.join(REPO, "src", "index.ts"), publicDir: assets, rspack: true, enableCaching: false });

export type Result = { file: string; checks: Check[]; timings: { id: string; frames: number; seconds: number; cached: boolean }[] };

export const renderFilm = async (o: { board: Storyboard; format: Format; assets: string; out: string; serveUrl: string; scale: number; log: (s: string) => void }): Promise<Result> => {
  const { board, format, assets, out, serveUrl, scale, log } = o;
  const inputProps = board as unknown as Record<string, unknown>;
  const composition = await selectComposition({ serveUrl, id: `film-${format}`, inputProps, chromiumOptions: CHROME });
  const hashes = Object.fromEntries(await Promise.all(board.assets.map(async (a) => [a.file, sha(await readFile(path.join(assets, a.file)))])));
  const parts = segments(board, `${format}:${scale}`, hashes, await sources());
  await mkdir(CACHE, { recursive: true });
  await mkdir(out, { recursive: true });

  const timings: Result["timings"] = [];
  for (const s of parts) {
    const file = path.join(CACHE, `${s.key}.ts`);
    const cached = existsSync(file);
    const begun = performance.now();
    if (!cached) {
      // Rename only when complete, so an interrupted render never looks finished.
      const partial = path.join(CACHE, `${s.key}.partial.ts`);
      await renderMedia({ ...ENCODE, composition, serveUrl, inputProps, scale, chromiumOptions: CHROME, frameRange: [s.from, s.to - 1], outputLocation: partial, overwrite: true, logLevel: "error" });
      await rename(partial, file);
    }
    const seconds = (performance.now() - begun) / 1000;
    timings.push({ id: s.id, frames: s.to - s.from, seconds: Number(seconds.toFixed(1)), cached });
    log(`  ${format} ${s.id}: ${s.to - s.from} frames ${cached ? "from cache" : `in ${seconds.toFixed(1)}s (${((s.to - s.from) / seconds).toFixed(1)} fps)`}`);
  }

  const list = path.join(CACHE, `${format}-${process.pid}.txt`);
  // Exact lengths: left to measure, FFmpeg can come out a frame short on a busy segment (a starfield), shifting the next one.
  await writeFile(list, parts.map((s) => `file '${s.key}.ts'\nduration ${((s.to - s.from) / FPS).toFixed(6)}`).join("\n"));
  const joined = path.join(out, `.${format}.joining.mp4`);
  await run("ffmpeg", [
    "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", list, "-i", path.join(assets, "_master.wav"),
    "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", joined,
  ]);
  await rm(list, { force: true });
  const { width, height } = FORMATS[format];
  const checks = await checkVideo(joined, { width: width * scale, height: height * scale, frames: totalFrames(board.scenes) });
  // A failed video is kept for inspection, but never under the final name.
  const file = path.join(out, `${checks.every((c) => c.ok) ? "" : "REJECTED-"}${format}${scale === 1 ? "" : "-draft"}.mp4`);
  await rename(joined, file);
  return { file, checks, timings };
};

/** One frame from the middle of every scene, both formats, for approval before rendering. */
export const contactSheet = async (board: Storyboard, serveUrl: string, out: string, formats = Object.keys(FORMATS) as Format[]) => {
  const inputProps = board as unknown as Record<string, unknown>;
  const dir = path.join(CACHE, "stills");
  await mkdir(dir, { recursive: true });
  await mkdir(out, { recursive: true });
  const browser = await openBrowser("chrome", { chromiumOptions: CHROME });
  try {
    for (const format of formats) {
      const composition = await selectComposition({ serveUrl, id: `film-${format}`, inputProps, puppeteerInstance: browser });
      const spans = timeline(board.scenes);
      const columns = format === "9x16" ? 5 : 3;
      for (const [i, { start, end }] of spans.entries()) {
        await renderStill({ composition, serveUrl, inputProps, puppeteerInstance: browser, frame: Math.round(start + (end - start) * 0.62), output: path.join(dir, `${format}-${i}.jpeg`), imageFormat: "jpeg", scale: 0.5 });
      }
      // The folder may still hold stills of an earlier, longer film: only this film's are read.
      await run("ffmpeg", ["-v", "error", "-y", "-start_number", "0", "-i", path.join(dir, `${format}-%d.jpeg`), "-frames:v", "1", "-vf", `trim=end_frame=${spans.length},tile=${columns}x${Math.ceil(spans.length / columns)}:padding=12`, path.join(out, `storyboard-${format}.jpg`)]);
    }
  } finally {
    await browser.close({ silent: true });
  }
};
