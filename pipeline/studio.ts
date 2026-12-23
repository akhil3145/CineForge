import { CACHE, DATA } from "./paths.ts";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";
import { z } from "zod";
import { FORMATS, FPS, Storyboard, totalFrames, type Format } from "../src/storyboard.ts";
import { checkAssets, checkCaptions, checkClipping, checkDucking, checkEffects, checkFootage, checkNarration, checkSync, type Check } from "./checks.ts";
import { addGenerated, makeJob } from "./ai.ts";
import { captureShot } from "./capture.ts";
import { takeLock, tidy } from "./lock.ts";
import { pack } from "./pack.ts";
import { contactSheet, makeBundle, master, renderFilm } from "./render.ts";
import { effectsTrack, musicTrack, speechSpans } from "./sound.ts";
import { addStock, credits, findStock, lookInside, openStock, readRecords, resultSheet } from "./stock.ts";
import { addCaptions, cutScript, fitToSpeech, listenToLines, listenToMix, speak, voiceTrack } from "./voice.ts";

const USAGE = `npm run studio -- check|stills|preview|render <project> [--format 16x9|9x16] [--draft]
npm run studio -- pack <project>                   subtitles, manifests, script, clean voice and cover of a finished film
npm run studio -- find <project> "<what to look for>" [--images]
npm run studio -- look <project> <id from find>
npm run studio -- add <project> <id from find> --as <name> [--from <second>] [--seconds <length>] [--crop]
npm run studio -- capture <project> <shot name in capture.json>
npm run studio -- ai-job <project>                 notebook for Colab, from ai.json
npm run studio -- ai-add <project> <result.zip>    checks and imports what Colab made`;
const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { format: { type: "string" }, draft: { type: "boolean", default: false }, images: { type: "boolean", default: false }, crop: { type: "boolean", default: false }, as: { type: "string" }, from: { type: "string", default: "0" }, seconds: { type: "string", default: "8" } },
});
const [command, project, target] = positionals;
const [from, seconds] = [Number(values.from), Number(values.seconds)];
const wrong =
  !["check", "stills", "preview", "render", "pack", "find", "look", "add", "capture", "ai-job", "ai-add"].includes(command) || !/^[\w-]+$/.test(project ?? "") || (values.format && !(values.format in FORMATS)) ||
  (["find", "look", "add", "capture", "ai-add"].includes(command) && !target) || (command === "add" && !values.as) || !(from >= 0) || !(seconds >= 1 && seconds <= 60);
if (wrong) {
  console.error(USAGE);
  process.exit(2);
}

const root = path.join(DATA, "projects", project);
const assets = path.join(root, "assets");
const report = (checks: Check[]) => {
  for (const c of checks) console.log(`  ${c.ok ? "ok  " : "FAIL"} ${c.name}: ${c.detail}`);
  return checks.every((c) => c.ok);
};

/** Remotion's own tools can only write these two inside the repo, so each is a link to the data drive. */
const linkFolders = async () => {
  for (const [inRepo, inData] of [["node_modules/.cache", "cache/preview"], ["out", "studio-renders"]]) {
    const link = path.resolve(import.meta.dirname, "..", inRepo);
    const target = path.join(DATA, inData);
    await mkdir(target, { recursive: true });
    if (!existsSync(link)) await symlink(target, link, "junction");
  }
};

const validate = (data: unknown) => {
  const parsed = Storyboard.safeParse(data);
  if (!parsed.success) throw new Error(`storyboard.json is not valid\n${z.prettifyError(parsed.error)}`);
  return parsed.data;
};

const readBoard = async () => {
  const raw = JSON.parse(await readFile(path.join(root, "storyboard.json"), "utf8"));
  for (const s of raw.scenes ?? []) {
    if (!s.narration) continue;
    if (s.durationInFrames || s.words) throw new Error(`scene ${s.id}: remove durationInFrames and words, the narration decides both`);
    s.durationInFrames = 60; // Replaced by the real length once the line has been spoken.
  }
  // Clips brought in with "add" have their records in a file of their own, so the storyboard is never rewritten.
  if (Array.isArray(raw.assets)) raw.assets.push(...(await readRecords(root)));
  return validate(raw);
};

/** Speaks the script, checks it was all said, and returns the board with real lengths and captions. */
const narrate = async (script: Storyboard) => {
  const lines = await speak(script, path.join(root, "audio"));
  const long = lines.filter((l) => !script.script && l.seconds > 5).map((l) => `${l.id} (${l.seconds.toFixed(1)}s)`);
  if (long.length) throw new Error(`narration over the 5s limit in ${long.join(", ")}. Shorten it, take out a pause, or split the scene in two`);
  const heard = await listenToLines(lines);
  const cut = script.script ? cutScript(script, lines, heard) : addCaptions(fitToSpeech(script, lines), lines, heard);
  const held = cut.scenes.filter((s) => s.durationInFrames > 180 || s.durationInFrames < 30).map((s) => `${s.id} (${(s.durationInFrames / FPS).toFixed(1)}s)`);
  if (held.length) throw new Error(`shots outside 1 to 6 s: ${held.join(", ")}. Move words between scenes, or change a lead`);
  const board = validate(cut);
  if (!report([...checkNarration(lines, heard), checkCaptions(board)])) throw new Error("the narration does not match the script");
  const track = path.join(root, "audio", "voice.wav");
  await mkdir(path.dirname(track), { recursive: true });
  await voiceTrack(board, lines, track);
  if (!report([await checkClipping(track)])) throw new Error("the narration is clipped");
  return { board, track, lines };
};

const main = async () => {
  if (command === "find") return find();
  if (command === "look") return look();
  if (command === "add") {
    const { record, width, height, seconds: length } = await addStock(root, target, values.as!, from, seconds, values.crop);
    console.log(`${path.join(assets, record.file)}\n  ${width}x${height}${length ? `, ${length.toFixed(1)}s` : ""}${Math.min(width, height) < 700 ? "  (low resolution: it will look soft)" : ""}\n  ${record.title} | ${record.author} | ${record.licence}`);
    return;
  }
  if (command === "ai-job") {
    const { file, items, gigabytes } = await makeJob(root, project);
    console.log(`${file}\n  makes ${items.map((r) => `${r.name} (${r.kind})`).join(", ")}; Colab downloads ${gigabytes.toFixed(1)} GB of models, nothing comes to this PC but the result.\n  Open colab.research.google.com > File > Upload notebook, then follow the steps at its top.`);
    return;
  }
  if (command === "ai-add") {
    const { added, problems } = await addGenerated(root, path.resolve(target));
    for (const a of added) console.log(`  ok   ${a}`);
    for (const p of problems) console.log(`  FAIL ${p}`);
    if (problems.length) throw new Error(`${problems.length} of ${added.length + problems.length} not imported`);
    return;
  }

  // Everything below is heavy: one run at a time, and a run that was stopped is tidied up after.
  const stopped = takeLock(path.join(DATA, "studio.lock"), `${command} ${project}`);
  if (stopped) console.log(`the last run (${stopped.what}, started ${stopped.since}) stopped before it finished. Its finished scenes are kept`);
  await tidy(path.join(DATA, "tmp"), CACHE);
  if (command === "capture") {
    const { output, frames, seconds } = await captureShot(root, target);
    console.log(`${output}\n  ${seconds.toFixed(1)}s from ${frames} pictures. Add a licence record for it before using it in a scene.`);
    return;
  }
  await linkFolders();
  if (command === "pack") return console.log((await pack(root)).map((f) => path.join(root, f)).join("\n"));
  const script = await readBoard();

  const found = await checkAssets(script, assets);
  if (!report(found)) throw new Error("fix the assets above, then run again");
  if (script.music && !report([await checkClipping(path.join(assets, script.music))])) throw new Error("the music is clipped; use a clean copy");
  const { board, track, lines } = script.scenes.some((s) => s.narration) ? await narrate(script) : { board: script, track: undefined, lines: [] };
  const frames = totalFrames(board.scenes);
  console.log(`${board.title}: ${board.scenes.length} scenes, ${(frames / FPS).toFixed(1)}s`);
  if (!report([await checkFootage(board, assets)])) throw new Error("bring those clips in again with more --seconds");

  await mkdir(path.join(root, "output"), { recursive: true });
  await writeFile(path.join(root, "output", "board.json"), JSON.stringify(board));
  const mastered = path.join(assets, "_master.wav");
  const audio = path.join(root, "audio");
  await mkdir(audio, { recursive: true });
  const spans = speechSpans(board);
  const music = board.music ? path.join(audio, "music.wav") : undefined;
  if (music) await musicTrack(path.join(assets, board.music!), music, frames / FPS, spans);
  if (music && spans.length && !report([await checkDucking(music, spans)])) throw new Error("the music would cover the voice");
  const effects = board.scenes.some((s) => s.effects?.length) ? path.join(audio, "effects.wav") : undefined;
  if (effects && !report([await checkEffects(effects, await effectsTrack(board, assets, effects), frames)])) throw new Error("fix the sound effects above, then run again");
  await master(music, mastered, frames, track, effects);
  if (track && !report([checkSync(board, await listenToMix(board, lines, mastered, audio))])) throw new Error("the captions do not match the finished soundtrack");
  if (command === "check") return;

  if (command === "preview") {
    const props = path.join(root, "output", "preview.json");
    await writeFile(props, JSON.stringify(board));
    spawnSync("npx", ["remotion", "studio", `--props="${props}"`, `--public-dir="${assets}"`], { stdio: "inherit", shell: true });
    return;
  }

  const begun = performance.now();
  const serveUrl = await makeBundle(assets);
  console.log(`bundled in ${((performance.now() - begun) / 1000).toFixed(1)}s`);
  const out = path.join(root, "output");
  try {
    if (command === "stills") await contactSheet(board, serveUrl, out, values.format ? [values.format as Format] : undefined);
    else await renderAll(board, serveUrl, out);
  } finally {
    // The bundle holds a copy of every asset.
    await rm(serveUrl, { recursive: true, force: true, maxRetries: 5 });
  }
};

const find = async () => {
  const kind = values.images ? "image" : "video";
  const { found, refused, down } = await findStock(target, kind);
  for (const d of down) console.log(`not searched, ${d}`);
  found.forEach((f, i) => console.log(`${String(i + 1).padStart(2)}  ${f.id}\n      ${f.title.slice(0, 90)}\n      ${[f.size, f.seconds && `${Math.round(f.seconds)}s`, f.licence, f.author.slice(0, 60)].filter(Boolean).join(" | ")}`));
  if (refused.length) console.log(`${refused.length} left out because of their licence`);
  if (!found.length) throw new Error(down.length ? "no results, and not every source answered. Try again in a minute" : "nothing free to use was found. Try other words");
  const sheet = path.join(root, "output", "found.jpg");
  await mkdir(path.dirname(sheet), { recursive: true });
  await resultSheet(found, sheet);
  console.log(`pictures, left to right in the same order: ${sheet}`);
};

const look = async () => {
  const { item, link } = await openStock(target);
  if (item.kind === "image") throw new Error("this is a picture. Its search result already shows all of it");
  const sheet = path.join(root, "output", "look.jpg");
  await mkdir(path.dirname(sheet), { recursive: true });
  const { width, height, seconds: length, times } = await lookInside(link, sheet);
  console.log(`${item.title}\n  ${width}x${height}, ${length.toFixed(0)}s, ${item.licence}\n  pictures at seconds ${times.join(", ")}: ${sheet}`);
};

const renderAll = async (board: Storyboard, serveUrl: string, out: string) => {
  let passed = true;
  for (const format of (values.format ? [values.format] : Object.keys(FORMATS)) as Format[]) {
    const begun = performance.now();
    const result = await renderFilm({ board, format, assets, out, serveUrl, scale: values.draft ? 0.5 : 1, log: console.log });
    const seconds = Math.round((performance.now() - begun) / 1000);
    passed = report(result.checks) && passed;
    console.log(`${result.file} (${seconds}s)`);
    await writeFile(path.join(out, `report-${format}${values.draft ? "-draft" : ""}.json`), JSON.stringify({ finished: new Date().toISOString(), seconds, ...result }, null, 2));
  }
  if (credits(board)) await writeFile(path.join(out, "credits.txt"), `${credits(board)}\n`);
  if (!passed) throw new Error("quality checks failed; see REJECTED file and report");
};

main().then(
  () => process.exit(0),
  (e: Error) => {
    console.error(`\nstopped: ${e.message}`);
    process.exit(1);
  },
);
