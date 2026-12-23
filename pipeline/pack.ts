import "./paths.ts";
import { copyFile, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { openBrowser, renderStill, selectComposition } from "@remotion/renderer";
import { captionPages, FPS, Storyboard, timeline, type Scene } from "../src/storyboard.ts";
import { makeBundle } from "./render.ts";

const stamp = (ms: number, mark = ",") => `${new Date(Math.round(ms)).toISOString().slice(11, 19)}${mark}${String(Math.round(ms) % 1000).padStart(3, "0")}`;

/** Subtitles as a file of their own, cut where sentences end, at the times of the finished film. */
export const subtitles = (board: Storyboard) =>
  timeline(board.scenes)
    .flatMap(({ scene, start }) => captionPages(scene.words ?? [], 38, (scene.durationInFrames / FPS) * 1000).map((p) => ({ from: (start / FPS) * 1000 + p.startMs, to: (start / FPS) * 1000 + p.endMs, text: p.words.map((w) => w.text).join(" ") })))
    .map(({ from, to, text }, i, all) => `${i + 1}\n${stamp(from)} --> ${stamp(Math.min(to, all[i + 1]?.from ?? to))}\n${text}\n`)
    .join("\n");

const cell = (text: string) => text.replaceAll("|", "\\|");

/** Everything that goes with a finished film: subtitles, manifests, script, storyboard, clean voice, cover. */
export const pack = async (root: string) => {
  const out = path.join(root, "output");
  const board = JSON.parse(await readFile(path.join(out, "board.json"), "utf8")) as Storyboard;
  const spans = timeline(board.scenes);
  const say = board.script?.map((p) => p.say ?? p.text) ?? [];
  const when = (frame: number) => stamp((frame / FPS) * 1000, ".").slice(3, 10);
  const files: Record<string, string> = {
    "output/captions.srt": subtitles(board),
    "scene_manifest.json": JSON.stringify({ title: board.title, fps: FPS, scenes: spans.map(({ scene, start, end }) => ({ id: scene.id, type: scene.type, view: "view" in scene ? scene.view : undefined, start: start / FPS, end: end / FPS, purpose: scene.purpose, narration: scene.narration, effects: scene.effects })) }, null, 2),
    "voice_manifest.json": JSON.stringify({ ...(board.voice?.name.startsWith("hi_") ? { engine: "Supertonic 3 (local)", licence: "OpenRAIL-M" } : { engine: "Kokoro-82M v1.0 (int8, local)", licence: "Apache-2.0" }), voice: board.voice, paragraphs: board.script, words: spans.flatMap(({ scene, start }) => (scene.words ?? []).map((w) => ({ text: w.text, start: Number((start / FPS + w.startMs / 1000).toFixed(3)), end: Number((start / FPS + w.endMs / 1000).toFixed(3)) }))) }, null, 2),
    "script.md": `# ${board.title}\n\n${(board.script ?? []).map((p, i) => `${p.text}\n\n> ${say[i]}\n`).join("\n")}\nIn the spoken line, \`*word*\` is stressed and \`|\` is a pause.\n`,
    "storyboard.md": `# Storyboard: ${board.title}\n\n| Time | Shot | Picture | Words |\n|---|---|---|---|\n${spans.map(({ scene, start, end }) => `| ${when(start)}-${when(end)} | ${scene.id} | ${cell(scene.purpose)} | ${cell(scene.narration ?? "")} |`).join("\n")}\n`,
  };
  for (const [name, text] of Object.entries(files)) await writeFile(path.join(root, name), text);
  await copyFile(path.join(root, "audio", "voice.wav"), path.join(out, "narration.wav"));
  const cover = JSON.parse(await readFile(path.join(root, "cover.json"), "utf8").catch(() => "null")) as Partial<Scene> | null;
  if (cover) {
    const inputProps = Storyboard.parse({ title: board.title, theme: board.theme, assets: board.assets, scenes: [{ id: "cover", purpose: "the cover picture", durationInFrames: 60, ...cover }] }) as unknown as Record<string, unknown>;
    const serveUrl = await makeBundle(path.join(root, "assets"));
    const browser = await openBrowser("chrome", { chromiumOptions: { gl: "angle" } });
    const composition = await selectComposition({ serveUrl, id: "film-9x16", inputProps, puppeteerInstance: browser });
    await renderStill({ composition, serveUrl, inputProps, puppeteerInstance: browser, frame: 40, output: path.join(out, "thumbnail.jpg"), imageFormat: "jpeg", jpegQuality: 92 });
    await browser.close({ silent: true });
  }
  return [...Object.keys(files), "output/narration.wav", ...(cover ? ["output/thumbnail.jpg"] : [])];
};
