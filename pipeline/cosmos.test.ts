import "./paths.ts";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import { promisify } from "node:util";
import { lensImages } from "../src/sky.ts";
import { FPS, Storyboard } from "../src/storyboard.ts";
import { checkNarration, checkSync } from "./checks.ts";
import { subtitles } from "./pack.ts";
import { concerns } from "./render.ts";
import { align, alike, breaks, speak } from "./voice.ts";

const base = { id: "a", purpose: "a purpose for the test", durationInFrames: 90, type: "cosmos", view: "field" };
const film = (scenes: object[], extra: object = {}) => ({ title: "t", music: "a.wav", assets: ["a.wav", "p.jpg"].map((file) => ({ file, source: "test", author: "me", licence: "own" })), scenes, ...extra });
const says = (scenes: object[], extra?: object) => { const r = Storyboard.safeParse(film(scenes, extra)); return r.success ? "accepted" : JSON.stringify(r.error.issues); };

test("the lens gives four bright images round the galaxy, and each one really leads back to the star", () => {
  const lens = { mass: 0.235, core: 0.02, oval: 0.2 };
  const star = [0.012, -0.021];
  const images = lensImages(lens, star as [number, number]);
  assert.equal(images.filter((i) => i.size > 1).length, 4);
  for (const { x, y } of images) {
    const [a, b] = [1 - lens.oval, 1 + lens.oval];
    const s = Math.sqrt(lens.core ** 2 + x * x * a + y * y * b);
    assert.ok(Math.hypot(x - (lens.mass * x * a) / s - star[0], y - (lens.mass * y * b) / s - star[1]) < 1e-4);
  }
  assert.deepEqual(images.map((i) => i.late), images.map((i) => i.late).sort((p, q) => p - q));
});

test("a cosmos scene checks its words, its picture and what follows it", () => {
  const spoken = { narration: "chaar baar", words: [{ text: "chaar", startMs: 0, endMs: 200 }, { text: "baar", startMs: 300, endMs: 500 }] };
  assert.equal(says([{ ...base, ...spoken, at: "chaar", then: "baar" }]), "accepted");
  assert.match(says([{ ...base, ...spoken, then: "ek" }]), /not a word in the narration/);
  assert.match(says([{ ...base, view: "photo" }]), /needs its asset/);
  assert.match(says([{ ...base, view: "photo", asset: "q.jpg" }]), /no licence record for q.jpg/);
  assert.equal(says([base, { ...base, id: "b", stage: 1 }]), "accepted");
  assert.match(says([base, { ...base, id: "b" }]), /in a row/);
});

test("a Hindi voice needs the words in Hindi letters, one for each caption word", () => {
  const scene = { ...base, narration: "2015 mein, ek taara." };
  const speak = (say?: string) => says([scene], { voice: { name: "hm_omega", speed: 1 }, script: [{ text: "2015 mein, ek taara.", say }] });
  assert.equal(speak("दो-हज़ार-पंद्रह में, एक तारा।"), "accepted");
  assert.notEqual(speak("दो हज़ार पंद्रह में, एक तारा।"), "accepted");
  assert.notEqual(speak(), "accepted");
});

test("a finished recording is refused by a voice that cannot find its word times", async () => {
  const board = Storyboard.parse(film([{ ...base, narration: "Hello there." }], { voice: { name: "af_heart", speed: 1 }, script: [{ text: "Hello there.", recording: "take1.wav" }] }));
  await assert.rejects(speak(board, "takes"), /needs one of the hi_ voices/);
});

test("Hindi heard with a soft mistake counts as the same word, a different word does not", () => {
  assert.ok(alike("फटने", "पटने") >= 0.5 && alike("खाली", "हाली") >= 0.5);
  assert.ok(alike("तारा", "मौत") < 0.5);
  const heard = ["एक", "तारा", "पटने", "वाला", "है"].map((text, i) => ({ text, start: i, end: i + 0.8 }));
  assert.deepEqual(align("एक तारा फटने वाला है", heard).times.map((t) => t?.start), [0, 1, 2, 3, 4]);
  const line = { id: "p", text: "ek taara phatne wala hai", say: "एक तारा फटने वाला है", file: "", seconds: 5 };
  assert.equal(checkNarration([line], [heard])[0].ok, true);
  assert.equal(checkNarration([line], [["वो", "कल", "घर", "गया", "था"].map((text, i) => ({ text, start: i, end: i + 0.8 }))])[0].ok, false);
});

test("subtitles run in order, never overlap and hold every word", () => {
  const say = (text: string) => ({ narration: text, words: text.split(" ").map((w, i) => ({ text: w, startMs: 200 + i * 300, endMs: 480 + i * 300 })) });
  const srt = subtitles(Storyboard.parse(film([{ ...base, ...say("Ek hi taara. Chaar baar.") }, { ...base, id: "b", stage: 1, ...say("Wahi dhamaka.") }])));
  const seconds = (s: string) => s.split(/[:,]/).reduce((sum, v, i) => sum + Number(v) * [3600, 60, 1, 0.001][i], 0);
  const spans = [...srt.matchAll(/(\S+) --> (\S+)/g)].map((m) => [seconds(m[1]), seconds(m[2])]);
  spans.forEach(([from, to], i) => assert.ok(from < to && (!i || from >= spans[i - 1][1]), `${i}: ${from} ${to}`));
  assert.equal(srt.split("\n").filter((l) => l && !/^\d+$|-->/.test(l)).join(" "), "Ek hi taara. Chaar baar. Wahi dhamaka.");
  assert.ok(spans.at(-1)![0] >= 90 / FPS);
});

test("a change to one drawing renders only its own shots again, and drawings use only shared files that are watched", async () => {
  const dir = path.join(import.meta.dirname, "../src/scenes/cosmos");
  const scene = Storyboard.parse(film([{ ...base, view: "star" }])).scenes[0];
  assert.ok(concerns("scenes/cosmos/Star.tsx", scene) && concerns("scenes/cosmos/parts.tsx", scene) && !concerns("scenes/cosmos/Field.tsx", scene));
  for (const file of await readdir(dir)) for (const [, from] of (await readFile(path.join(dir, file), "utf8")).matchAll(/from "(\.[^"]+)"/g)) assert.match(from, /^(\.\.\/\.\.\/(kit|sky|storyboard)|\.\/parts)$/, `${file} imports ${from}`);
});

test("a Hindi voice in the wrong place is caught, a word begun early after a pause is not", () => {
  const roman = "ek taara tha, wahan ek hi taara tha";
  const words = roman.split(" ").map((text, i) => ({ text, startMs: 200 + i * 300, endMs: 480 + i * 300 }));
  const say = "एक तारा था, वहाँ एक ही तारा था";
  const board = Storyboard.parse(film([{ ...base, narration: roman, words }], { voice: { name: "hm_omega", speed: 1 }, script: [{ text: roman, say }] }));
  const heard = (late: number, early = 0) => say.replace(",", "").split(" ").map((text, i) => ({ text, start: 0.2 + i * 0.3 + late - (i === 3 ? early : 0), end: 0.48 + i * 0.3 + late }));
  assert.equal(checkSync(board, heard(0, 0.9)).ok, true);
  assert.equal(checkSync(board, heard(0.6)).ok, false);
  assert.equal(checkSync(board, heard(0).slice(0, 5)).ok, false);
});

test("a paragraph is cut only at its silences, in the middle, and never into scraps", () => {
  const sound = (...seconds: number[]) => Int16Array.from(seconds.flatMap((s, i) => Array(s * 24000).fill(i % 2 ? 0 : 5000)));
  assert.deepEqual(breaks(sound(1.5, 0.5, 2, 0.1, 1)).map((s) => s.toFixed(2)), ["1.75"]);
  assert.deepEqual(breaks(sound(0.4, 0.5, 2)), [], "the first piece would be under a second");
});

test("the talking Hindi voices are accepted by name, unknown ones are not", () => {
  const named = (name: string) => Storyboard.safeParse(film([{ ...base, narration: "ek taara" }], { voice: { name, speed: 1.15 }, script: [{ text: "ek taara", say: "एक तारा" }] })).success;
  assert.deepEqual(["hi_F3", "hi_M5", "hi_F9", "hi_f3"].map(named), [true, true, false, false]);
});

test("the talking voice gets its word times from its own speech, and a longer pause moves only what follows it", async () => {
  await promisify(execFile)("uv", ["run", "-q", "--script", path.join(import.meta.dirname, "talk.py"), "--check"], { windowsHide: true });
});
