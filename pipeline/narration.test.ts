import { DATA } from "./paths.ts";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import { FPS, spokenWords, Storyboard, type Word } from "../src/storyboard.ts";
import { checkCaptions, checkNarration } from "./checks.ts";
import { addCaptions, align, fitToSpeech, listenToLines, pace, speak } from "./voice.ts";

const board = (narrations: string[], voice: object = {}, extra: object[] = []) => Storyboard.parse({
  title: "t", music: "a.wav", assets: [{ file: "a.wav", source: "test", author: "me", licence: "own" }],
  voice: { name: "af_heart", speed: 1, ...voice },
  scenes: narrations.map((narration, i) => ({
    id: `s${i}`, narration, purpose: "a purpose for the test", headline: "Test", durationInFrames: 60,
    ...(i % 2 ? { type: "chart", note: "n", bars: [{ label: "a", value: 1, colour: "#ffffff" }, { label: "b", value: 2, colour: "#ffffff" }] } : { type: "parallax", light: [0, 1], sun: [0.2, 0.1] }),
    ...extra[i],
  })),
});

test("the marks for stress and pauses are never read, shown or missed", () => {
  assert.deepEqual(spokenWords("It was *very* quiet — | then || it *moved*."), ["It", "was", "very", "quiet —", "then", "it", "moved."]);
  assert.throws(() => board(["It was *very quiet"]), /missing its partner/);
  assert.throws(() => board(["| ..."]), /nothing to say/);
  const text = "It was *very* quiet | then it moved.";
  const heard = "It was very quiet then it moved.".split(" ").map((w, i) => ({ text: w, start: i * 0.3, end: i * 0.3 + 0.25 }));
  const lines = [{ id: "s0", text, file: "", seconds: 2.2 }];
  assert.equal(checkNarration(lines, [heard])[0].ok, true);
  const captioned = addCaptions(fitToSpeech(board([text]), lines), lines, [heard]);
  assert.deepEqual(captioned.scenes[0].words!.map((w: Word) => w.text), "It was very quiet then it moved.".split(" "));
  assert.equal(checkCaptions(captioned).ok, true);
});

test("a number or hyphenated word that Whisper cuts in two is one word, and % is percent", () => {
  const heard = (...words: string[]) => words.map((text, i) => ({ text, start: i, end: i + 0.9 }));
  const a = align("Over 384,400 kilometers in 21.5 hours.", heard("Over", "384", ",400", "kilometers", "in", "21", ".5", "hours."));
  assert.deepEqual([a.missing, a.changed, a.extra], [[], [], []]);
  assert.deepEqual([a.times[1]!.start, a.times[1]!.end], [1, 2.9]);
  const b = align("98 percent accurate on its held-out benchmark.", heard("98", "%", "accurate", "on", "its", "held", "-out", "benchmark."));
  assert.deepEqual([b.missing, b.changed, b.extra], [[], [], []]);
  assert.deepEqual([b.times[5]!.start, b.times[5]!.end], [5, 6.9]);
});

test("the pace follows the context, and the storyboard can overrule it", () => {
  const lines = ["This story opens with a line.", "The rocket had to carry all of its own fuel into the sky that day.", "It weighed 2900 tons at liftoff.", "The crew trained for this moment.", "Nobody moved.", "And then they all came home."];
  const speeds = (b: ReturnType<typeof board>) => b.scenes.map((_, i) => pace(b, i));
  assert.deepEqual(speeds(board(lines)), [0.96, 1.03, 0.95, 1, 0.96, 0.92]);
  assert.deepEqual(speeds(board(lines, { pacing: "even" })), [1, 1, 1, 1, 1, 1]);
  assert.deepEqual(speeds(board(lines, {}, [{}, { pace: "slow" }, { pace: "quick" }])).slice(1, 3), [0.88, 1.1]);
});

test("a question hangs longer than a statement, and an unfinished line runs on", () => {
  const length = (narration: string, voice = {}) => fitToSpeech(board([narration, "Next."], voice), [{ id: "s0", seconds: 2 }]).scenes[0].durationInFrames! - 12 - 2 * FPS;
  assert.deepEqual(["It works.", "Did it *work?*", "And then...", "It works, |", "He said “go.”"].map((n) => length(n)), [4, 16, 16, 0, 4]);
  assert.equal(length("Did it work?", { pacing: "even" }), 4);
});

// Speaks for real. The lines are cached, so this is slow only after a change to the voice.
test("Kokoro holds the pauses, stresses the word, and stays understandable", { skip: !existsSync(path.join(DATA, "models", "kokoro")) && "Kokoro is not installed" }, async () => {
  const lines = await speak(board(["They had one chance to land.", "They had *one* chance to land.", "Nobody had tried it | until that night.", "Nobody had tried it || until that night.", "Did it work? It did.", "Mr. Collins waited for 21.5 hours.", "It came back at 10:05 sharp."], { pacing: "even" }));
  const pause = async (file: string) => {
    const pcm = new Int16Array(Uint8Array.from((await readFile(file)).subarray(44)).buffer);
    let longest = 0;
    for (let i = 0, quiet = 0; i < pcm.length; i++) longest = Math.max(longest, (quiet = Math.abs(pcm[i]) < 400 ? quiet + 1 : 0));
    return longest / 24000;
  };
  const [plainLine, , one, two, question, title, clock] = await Promise.all(lines.map((l) => pause(l.file)));
  const stressed = lines[1].seconds - lines[0].seconds;
  assert.ok(stressed > 0.05 && stressed < 0.4, `the stressed word is ${stressed.toFixed(2)}s longer`);
  assert.ok(plainLine < 0.2, `an even line has a hole of ${plainLine.toFixed(2)}s`);
  assert.ok(one > 0.35 && one < 0.9, `| gives ${one.toFixed(2)}s`);
  assert.ok(Math.abs(two - one - 0.35) < 0.05, `|| gives ${two.toFixed(2)}s after ${one.toFixed(2)}s`);
  assert.ok(question > 0.45, `a question is followed by ${question.toFixed(2)}s`);
  assert.ok(title < 0.4, `"Mr." is followed by ${title.toFixed(2)}s`);
  assert.ok(clock < 0.2, `a clock time has a hole of ${clock.toFixed(2)}s`);
  for (const c of checkNarration(lines, await listenToLines(lines))) assert.ok(c.ok, `${c.name}: ${c.detail}`);
});
