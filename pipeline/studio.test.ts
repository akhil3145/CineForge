import { CACHE, DATA } from "./paths.ts";
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";
import { FPS, Storyboard, timeline, totalFrames } from "../src/storyboard.ts";
import { checkAssets, checkClipping, checkVideo, type Check } from "./checks.ts";
import { run } from "./ffmpeg.ts";
import { master, segments } from "./render.ts";

const FRAMES = 150; // Shorter clips are mostly fade, so they cannot reach the loudness target.
const SIZE = { width: 320, height: 180, frames: FRAMES };
let dir: string;
const at = (name: string) => path.join(dir, name);
const failed = (checks: Check[]) => checks.filter((c) => !c.ok).map((c) => c.name);

const scene = (id: string, type: "parallax" | "chart", extra = {}) => ({
  id, type, purpose: "a purpose for the test", headline: "Test", durationInFrames: 60,
  ...(type === "parallax" ? { light: [0, 1], sun: [0.2, 0.1] } : { note: "n", bars: [{ label: "a", value: 1, colour: "#ffffff" }, { label: "b", value: 2, colour: "#ffffff" }] }),
  ...extra,
});
const fade = { transition: { type: "fade", frames: 10 } };
const board = (scenes: object[]) => ({ title: "t", music: "a.wav", assets: [{ file: "a.wav", source: "test", author: "me", licence: "own work" }], scenes });
const four = () => [scene("a", "parallax"), scene("b", "chart", fade), scene("c", "parallax", fade), scene("d", "chart")];

/** A 5 s video that passes every check, unless a filter breaks it. */
const video = async (name: string, filter = "null", audioFilter = "anull") => {
  await run("ffmpeg", [
    "-v", "error", "-y", "-f", "lavfi", "-i", `testsrc2=s=320x180:r=${FPS}:d=${FRAMES / FPS}`, "-i", at("master.wav"),
    "-vf", filter, "-af", audioFilter, "-fps_mode", "passthrough", "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", at(name),
  ]);
  return checkVideo(at(name), SIZE);
};

before(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), "studio-test-"));
  await run("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "anoisesrc=c=pink:r=48000:d=6:a=0.2", at("clean.wav")]);
  await master(at("clean.wav"), at("master.wav"), FRAMES);
});
after(() => rm(dir, { recursive: true, force: true }));

test("temp files, caches and models all go to the data drive", () => {
  for (const dir of [os.tmpdir(), CACHE, process.env.HF_HOME!, process.env.UV_CACHE_DIR!]) assert.ok(dir.startsWith(DATA + path.sep), dir);
});

test("timeline overlaps scenes by their transition", () => {
  const { scenes } = Storyboard.parse(board(four()));
  assert.deepEqual(timeline(scenes).map((s) => [s.start, s.end]), [[0, 60], [50, 110], [100, 160], [160, 220]]);
  assert.equal(totalFrames(scenes), 220);
});

test("segments cover every frame once, and an edit touches only its neighbours", () => {
  const parse = (scenes: object[]) => segments(Storyboard.parse(board(scenes)), "salt");
  const old = parse(four());
  assert.equal(old[0].from, 0);
  assert.equal(old.at(-1)!.to, 220);
  old.slice(1).forEach((s, i) => assert.equal(s.from, old[i].to));

  const changed = (scenes: object[]) => parse(scenes).filter((s, i) => s.key !== old[i].key).map((s) => s.id);
  const edit = four();
  edit[1] = scene("b", "chart", { ...fade, headline: "New" });
  assert.deepEqual(changed(edit), ["b", "c"], "c holds the transition out of b");
  const longer = four();
  longer[2] = scene("c", "parallax", { ...fade, durationInFrames: 80 });
  assert.deepEqual(changed(longer), ["c"], "d moves in time but looks the same");
  assert.notEqual(segments(Storyboard.parse(board(four())), "other")[0].key, old[0].key);
});

test("storyboard rules reject bad plans", () => {
  const rejects = (scenes: object[], pattern: RegExp) => {
    const r = Storyboard.safeParse(board(scenes));
    assert.match(r.success ? "accepted" : JSON.stringify(r.error.issues), pattern);
  };
  rejects([scene("a", "chart"), scene("b", "chart")], /in a row/);
  rejects([scene("a", "chart"), scene("a", "parallax")], /duplicate id/);
  rejects([scene("a", "chart", fade)], /first scene/);
  rejects([scene("a", "chart", { durationInFrames: 400 })], /too_big/);
  rejects([scene("a", "chart", { headlne: "typo" })], /unrecognized_keys/);
  rejects([scene("a", "parallax", { sun: [0.34, 0.1] })], /runs into the headline/);
  const plain = { id: "f", purpose: "a purpose for the test", headline: "Test", durationInFrames: 60 };
  rejects([{ ...plain, type: "footage", asset: "clip.mp4", focus: [0.5, 0.5], zoom: [1, 1.1] }], /no licence record for clip.mp4/);
  rejects([{ ...plain, type: "footage", asset: "a.wav", focus: [0.5, 0.5], zoom: [1, 1] }], /camera movement/);
  rejects([{ ...plain, type: "footage", asset: "../secret.mp4", focus: [0.5, 0.5], zoom: [1, 1.1] }], /plain file name/);
});

test("missing, empty and unreadable assets are caught", async () => {
  await writeFile(at("empty.wav"), "");
  await writeFile(at("broken.mp4"), "not a video");
  const files = ["clean.wav", "empty.wav", "broken.mp4", "gone.mp4"];
  const checks = await checkAssets({ ...Storyboard.parse(board(four())), assets: files.map((file) => ({ file, source: "test", author: "me", licence: "own" })) }, dir);
  assert.deepEqual(checks.map((c) => c.detail), ["readable", "file is empty", "not readable as media", "file is missing"]);
});

test("clipped audio is caught, clean audio is not", async () => {
  const clip = (name: string, filter: string) => run("ffmpeg", ["-v", "error", "-y", "-i", at("clean.wav"), "-af", filter, at(name)]);
  const hum = run("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "sine=f=60:r=48000:d=3,volume=12dB", at("hum.wav")]);
  await Promise.all([clip("clipped.wav", "volume=24dB"), clip("hidden.wav", "volume=36dB,aformat=sample_fmts=s16,volume=-6dB"), hum]);
  const ok = async (name: string) => (await checkClipping(at(name))).ok;
  assert.deepEqual(await Promise.all(["clean.wav", "hum.wav", "clipped.wav", "hidden.wav"].map(ok)), [true, true, false, false]);
});

test("a good video passes every check", async () => assert.deepEqual(failed(await video("good.mp4")), []));

const faults: [string, string, string, string][] = [
  ["one black frame", "drawbox=enable='eq(n,30)':color=black:t=fill", "anull", "black frames"],
  ["a frozen second", "loop=loop=30:size=1:start=20,trim=end_frame=150,setpts=N/30/TB", "anull", "frozen picture"],
  ["one dropped frame", "select='not(eq(n,30))'", "anull", "frames and joins"],
  ["the wrong size", "scale=300:180", "anull", "format"],
  ["short audio", "null", "atrim=0:1.5", "audio length"],
  ["quiet audio", "null", "volume=-6dB", "loudness"],
  ["peaks that are too high", "null", "volume=6dB", "true peak"],
];
for (const [name, vf, af, expected] of faults) {
  test(`${name} is caught`, async () => assert.ok(failed(await video(`${expected.replaceAll(" ", "-")}.mp4`, vf, af)).includes(expected)));
}
