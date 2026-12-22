import "./paths.ts";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";
import { AMBIENT, FPS, ONCE, Storyboard, totalFrames } from "../src/storyboard.ts";
import { checkDucking, checkEffects, checkVideo } from "./checks.ts";
import { run } from "./ffmpeg.ts";
import { master, segments } from "./render.ts";
import { effectsTrack, makeSound, musicTrack, placeEffects, speechSpans } from "./sound.ts";

let dir: string;
const at = (name: string) => path.join(dir, name);
const chart = { type: "chart", note: "n", bars: [{ label: "a", value: 1, colour: "#ffffff" }, { label: "b", value: 2, colour: "#ffffff" }] };
const hills = { type: "parallax", light: [0, 1], sun: [0.2, 0.1] };
const base = { purpose: "a purpose for the test", headline: "Test", durationInFrames: 90 };
const word = (text: string, startMs: number) => ({ text, startMs, endMs: startMs + 200 });
const plan = (one: object, two: object = {}) => ({
  title: "t", music: "a.wav", assets: ["a.wav", "door.wav"].map((file) => ({ file, source: "test", author: "me", licence: "own" })),
  scenes: [
    { ...base, ...hills, id: "one", ...one },
    { ...base, ...chart, id: "two", narration: "Then the door slams.", words: [word("Then", 500), word("the", 700), word("door", 1000), word("slams.", 1500)], transition: { type: "fade", frames: 12 }, ...two },
  ],
});
const board = (one: object, two?: object) => Storyboard.parse(plan(one, two));
/** Loudest sample between two moments, 0 to 1. */
const level = async (file: string, from: number, to: number) => {
  const data = (await readFile(file)).subarray(-Math.round((totalFrames(board({}).scenes) / FPS) * 48000) * 4);
  let top = 0;
  for (let i = Math.round(from * 48000) * 4; i < Math.round(to * 48000) * 4; i += 2) top = Math.max(top, Math.abs(data.readInt16LE(i)));
  return top / 32768;
};

before(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), "studio-sound-"));
  // Very quiet on purpose: the mix has to bring it up by itself.
  await Promise.all([
    run("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "sine=f=500:r=44100:d=0.5,volume=-30dB", at("door.wav")]),
    run("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "anoisesrc=c=pink:r=48000:d=6:a=0.2:seed=7", at("a.wav")]),
    run("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo,atrim=0:5.6", "-c:a", "pcm_s16le", at("silent.wav")]),
  ]);
});
after(() => rm(dir, { recursive: true, force: true }));

test("every built-in sound is audible, clean and peaks where it says", async () => {
  for (const name of [...ONCE, ...AMBIENT]) {
    const data = (await readFile(await makeSound(name))).subarray(44);
    const samples = new Int16Array(Uint8Array.from(data).buffer);
    const top = samples.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    assert.ok(top > 28000 && top < 30000, `${name} peaks at ${top}`);
    assert.ok(Math.abs(samples[0]) < 700 && samples.slice(-200).every((v) => Math.abs(v) < (name === "wind" || name === "waves" || name === "rumble" ? 32768 : 700)), `${name} would click at its edges`);
  }
});

test("effects land on the transition, a second, or a spoken word", () => {
  const placed = placeEffects(board({ effects: [{ sound: "wind" }, { sound: "tick", at: 1.5 }] }, { effects: [{ sound: "whoosh" }, { sound: "impact", at: "slams" }] }));
  // Scene two starts at frame 78 = 2.6 s. Its transition is 12 frames, so the middle is 0.2 s in.
  assert.deepEqual(placed.map((p) => [p.sound, Number(p.moment.toFixed(3))]), [["wind", 0], ["tick", 1.5], ["whoosh", 2.8], ["impact", 4.1]]);
  assert.ok(Math.abs(placed[2].start - 2.3) < 1e-9, "a whoosh starts early so that its middle lands on the cut");
  assert.equal(placed[0].seconds, 3, "wind lasts the whole scene");
});

test("the effects track holds each sound at its place and nothing in between", async () => {
  const film = board({ effects: [{ sound: "tick", at: 1.5 }] }, { effects: [{ sound: "door.wav", at: "slams" }] });
  const placed = await effectsTrack(film, dir, at("effects.wav"));
  const [before, tick, between, door, end] = await Promise.all([[0, 1.45], [1.49, 1.6], [1.7, 4.09], [4.1, 4.6], [4.65, 5.6]].map(([a, b]) => level(at("effects.wav"), a, b)));
  assert.ok(before < 0.001 && between < 0.001 && end < 0.001, `sound where there should be none: ${[before, between, end]}`);
  for (const l of [tick, door]) assert.ok(Math.abs(20 * Math.log10(l) + 14) < 1, `expected a peak near -14 dB, got ${20 * Math.log10(l)}`);
  assert.equal((await checkEffects(at("effects.wav"), placed, 168)).ok, true);
  assert.equal((await checkEffects(at("silent.wav"), placed, 168)).ok, false, "a silent effect is caught");
});

test("a sound that begins before the film is cut, not shifted", async () => {
  await effectsTrack(board({ effects: [{ sound: "riser", at: 0.5 }] }), dir, at("early.wav"));
  assert.ok((await level(at("early.wav"), 0.4, 0.5)) > 0.1, "still ends on its moment");
  assert.ok((await level(at("early.wav"), 0.7, 5)) < 0.001);
});

test("mistakes in the plan are refused", () => {
  const says = (one: object, two?: object) => { const r = Storyboard.safeParse(plan(one, two)); return r.success ? "accepted" : JSON.stringify(r.error.issues); };
  assert.match(says({}, { effects: [{ sound: "impact", at: "window" }] }), /not a word in the narration/);
  assert.match(says({ effects: [{ sound: "impact", at: "door" }] }), /not a word in the narration/);
  assert.match(says({ effects: [{ sound: "bang.wav" }] }), /no licence record for bang.wav/);
  assert.match(says({ effects: [{ sound: "wind", at: 1 }] }), /cannot also have a moment/);
  assert.match(says({ effects: [{ sound: "boing" }] }), /invalid/i);
  assert.equal(says({ effects: [{ sound: "door.wav", fill: true }] }), "accepted");
});

test("changing a sound does not render any picture again", () => {
  const keys = (one: object) => segments(board(one), "salt").map((s) => s.key);
  assert.deepEqual(keys({ effects: [{ sound: "impact" }] }), keys({}));
});

test("the finished mix keeps one steady gain and stays inside the limits", async () => {
  // Quiet, then loud. A moving gain would lift the quiet half; a fixed one keeps the 12 dB step.
  await run("ffmpeg", ["-v", "error", "-y", "-i", at("a.wav"), "-af", "volume='if(lt(t,3),0.25,1)':eval=frame", at("step.wav")]);
  await master(at("step.wav"), at("mixed.wav"), 180);
  const rms = async (from: number) => Number((await run("ffmpeg", ["-hide_banner", "-ss", `${from}`, "-t", "1.5", "-i", at("mixed.wav"), "-af", "astats=measure_perchannel=none", "-f", "null", "-"])).match(/RMS level dB: (\S+)/)?.[1]);
  const step = (await rms(3.2)) - (await rms(1));
  assert.ok(Math.abs(step - 12) < 1.5, `the 12 dB step became ${step.toFixed(1)} dB`);
  await run("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "testsrc2=s=320x180:r=30:d=6", "-i", at("mixed.wav"), "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", at("v.mp4")]);
  const bad = (await checkVideo(at("v.mp4"), { width: 320, height: 180, frames: 180 })).filter((c) => !c.ok);
  assert.deepEqual(bad, []);
});

test("music stays down through short gaps between lines and is free in long ones", () => {
  const say = (...ms: number[]) => ({ narration: ms.map(() => "word").join(" "), words: ms.map((m) => word("word", m)) });
  // Scene two starts at 2.6 s.
  assert.deepEqual(speechSpans(board(say(500, 800, 2000), say(100, 400))), [[0.5, 3.2]]);
  assert.deepEqual(speechSpans(board(say(100, 300), say(500, 900))), [[0.1, 0.5], [3.1, 3.7]]);
  assert.deepEqual(speechSpans(board({}, { narration: undefined, words: undefined })), []);
});

test("music goes down before the first word, 12 dB under speech, and comes back after", async () => {
  await run("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "sine=f=1000:r=48000:d=3", at("tone.wav")]);
  await musicTrack(at("tone.wav"), at("ducked.wav"), 12, [[4, 7]]); // The 3 s tone also has to repeat.
  const db = async (from: number) => Number((await run("ffmpeg", ["-hide_banner", "-ss", `${from}`, "-t", "0.1", "-i", at("ducked.wav"), "-af", "astats=measure_perchannel=none", "-f", "null", "-"])).match(/RMS level dB: (\S+)/)?.[1]);
  const [open, slope, first, middle, last, back] = await Promise.all([3, 3.75, 3.96, 5.5, 7.03, 8.1].map(db));
  for (const [name, level] of Object.entries({ first, middle, last })) assert.ok(Math.abs(open - level - 12) < 0.3, `${name} word: ${(open - level).toFixed(1)} dB down`);
  assert.ok(slope < open - 2 && slope > middle + 2, "a slope, not a jump");
  assert.ok(Math.abs(back - open) < 0.3, "back to full level");
});

test("music that covers the voice is caught, wherever it happens", async () => {
  await musicTrack(at("a.wav"), at("bed.wav"), 12, [[1, 4], [8, 10]]);
  const under = (spans: [number, number][]) => checkDucking(at("bed.wav"), spans);
  assert.equal((await under([[1, 4], [8, 10]])).ok, true);
  const late = await under([[1, 4], [5.2, 6.8]]);
  assert.equal(late.ok, false, "someone speaks while the music is up");
  assert.match(late.detail, /loudest at (5|6)\.\d/);
  // Ducked correctly, but one second is 15 dB louder than the rest of the music.
  await run("ffmpeg", ["-v", "error", "-y", "-stream_loop", "-1", "-t", "12", "-i", at("a.wav"), "-af", "volume='if(between(t,5,6),1,0.18)':eval=frame", at("jump.wav")]);
  await musicTrack(at("jump.wav"), at("levelled.wav"), 12, [[1, 9]]);
  const loud = await checkDucking(at("levelled.wav"), [[1, 9]]);
  assert.equal(loud.ok, false, loud.detail);
  assert.match(loud.detail, /loudest at 5\.\d/);
});
