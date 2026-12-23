import "./paths.ts";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { captionPages, FPS, Storyboard, totalFrames, type Word } from "../src/storyboard.ts";
import { checkCaptions, checkNarration, checkSync } from "./checks.ts";
import { run } from "./ffmpeg.ts";
import { addCaptions, align, captionWords, cutScript, fitToSpeech, inWords, snapToSound, voiceTrack, type Heard } from "./voice.ts";

/** What Whisper would return for a line spoken at a steady 0.3 s a word. */
const say = (text: string, at = 0): Heard[] => text.split(" ").map((w, i) => ({ text: w, start: at + i * 0.3, end: at + i * 0.3 + 0.25 }));
const scene = (id: string, type: string, narration: string, extra = {}) => ({
  id, narration, type, purpose: "a purpose for the test", headline: "Test", durationInFrames: 60,
  ...(type === "parallax" ? { light: [0, 1], sun: [0.2, 0.1] } : { note: "n", bars: [{ label: "a", value: 1, colour: "#ffffff" }, { label: "b", value: 2, colour: "#ffffff" }] }),
  ...extra,
});
const script = Storyboard.parse({
  title: "t", music: "a.wav", assets: [{ file: "a.wav", source: "test", author: "me", licence: "own" }],
  scenes: [scene("one", "parallax", "The sky is red tonight."), scene("two", "chart", "Blue light went somewhere else.", { transition: { type: "fade", frames: 12 } })],
});
const lines = script.scenes.map((s) => ({ id: s.id, text: s.narration!, file: "", seconds: 1.5 }));
const board = addCaptions(fitToSpeech(script, lines), lines, lines.map((l) => say(l.text)));

test("the voice sets the length of each scene, with room for the transitions", () => {
  // Lead, 45 frames of speech, then the breath and the transition out (or the closing fade).
  assert.deepEqual(board.scenes.map((s) => s.durationInFrames), [12 + 45 + 16, 14 + 45 + 45]);
  assert.equal(board.scenes[1].words![0].startMs, Math.round((14 / FPS) * 1000));
});

test("captions use the script's spelling and Whisper's times", () => {
  const a = align("About thirty-eight times.", [{ text: "about", start: 0, end: 0.3 }, { text: "38", start: 0.4, end: 0.9 }, { text: "times.", start: 1, end: 1.3 }]);
  assert.deepEqual([a.missing, a.changed, a.extra], [[], [], []]);
  assert.deepEqual(captionWords(a, 1.4, 0), [
    { text: "About", startMs: 0, endMs: 300 }, { text: "thirty-eight", startMs: 400, endMs: 900 }, { text: "times.", startMs: 1000, endMs: 1300 },
  ]);
});

test("a word Whisper missed shares the gap, and times never run backwards", () => {
  const heard = say("the sky is red tonight").filter((h) => h.text !== "is" && h.text !== "red");
  heard[1].end = 5; // Whisper sometimes stretches a word over a pause.
  const words = captionWords(align("the sky is red tonight", heard), 1.5, 0);
  assert.equal(words.length, 5);
  words.forEach((w, i) => assert.ok(w.endMs >= w.startMs && w.startMs >= (words[i - 1]?.endMs ?? 0) && w.endMs <= 1500, JSON.stringify(w)));
});

test("a word after a pause starts when the sound does", () => {
  // Sound, a pause from 0.5 to 1 s, then sound again.
  const samples = Int16Array.from({ length: 24000 * 1.6 }, (_, i) => (i < 12000 || i >= 24000 ? 9000 : 0));
  const starts = (heard: Heard[]) => snapToSound(heard, samples).map((h) => h.start);
  const w = (start: number, end: number) => ({ text: "w", start, end });
  assert.deepEqual(starts([w(0.1, 0.3), w(0.3, 0.5), w(1.3, 1.3), w(1.3, 1.6)]), [0, 0.3, 1, 1.3], "placed too late");
  assert.deepEqual(starts([w(0, 0.5), w(0.7, 1.4)]), [0, 1], "placed too early");
});

test("caption lines fit, stay balanced and never join two sentences", () => {
  const words: Word[] = say("Noon light takes a short path. Sunset light crosses far more air.").map((h) => ({ text: h.text, startMs: h.start * 1000, endMs: h.end * 1000 }));
  const lines = (max: number) => captionPages(words, max).map((p) => p.words.map((w) => w.text).join(" "));
  assert.deepEqual(lines(46), ["Noon light takes a short path.", "Sunset light crosses far more air."]);
  assert.deepEqual(lines(22), ["Noon light takes", "a short path.", "Sunset light crosses", "far more air."]);
  // The last line is held a little after its word, but not past the end of the scene.
  const end = words.at(-1)!.endMs;
  const stray = "jo aapka bank bachate hain,".split(" ").map((text, i) => ({ text, startMs: i * 200, endMs: i * 200 + 180 }));
  assert.deepEqual(captionPages(stray, 22).map((p) => p.words.length), [3, 2]);
  assert.equal(captionPages(words, 46).at(-1)!.endMs, end + 250);
  assert.equal(captionPages(words, 46, end + 100).at(-1)!.endMs, end + 100);
});

test("missing, wrong and extra narration are caught; small differences are not", () => {
  const text = "Fine smoke in the air can push those colors deeper still.";
  const ok = (heard: string) => checkNarration([{ id: "x", text }], [heard ? say(heard) : []])[0].ok;
  assert.equal(ok("Fine smoke in the air can push those colors deeper still."), true);
  assert.equal(ok("fine smoke in the air can push those colours deeper still"), true);
  assert.equal(ok(""), false, "silent line");
  assert.equal(ok("Fine smoke in the air can"), false, "cut off");
  assert.equal(ok("Fine smoke in the air push those colors deeper still"), false, "one word lost");
  assert.equal(ok("The sun itself never changed color at all"), false, "wrong line");
  assert.equal(ok(`${text} ${text}`), false, "said twice");
});

test("broken captions are caught", () => {
  assert.equal(checkCaptions(board).ok, true, checkCaptions(board).detail);
  const broken = (change: (w: Word[]) => Word[]) => checkCaptions({ ...board, scenes: [{ ...board.scenes[0], words: change(board.scenes[0].words!) }, board.scenes[1]] }).detail;
  assert.match(broken((w) => w.slice(1)), /text differs/);
  assert.match(broken(() => []), /text differs/);
  assert.match(broken((w) => w.map((x, i) => (i === 2 ? { ...x, startMs: 0 } : x))), /run backwards/);
  assert.match(broken((w) => w.map((x) => ({ ...x, startMs: x.startMs + 9000, endMs: x.endMs + 9000 }))), /outlasts/);
  assert.match(broken((w) => [{ ...w[0], text: "x".repeat(60) }, ...w.slice(1)]), /too wide/);
});

test("a voice mixed in at the wrong time is caught", () => {
  // The scenes start at 0 and (73 - 12) / 30 s. Their speech starts 12 and 14 frames later.
  const mix = (late: number) => [...say(lines[0].text, 12 / FPS + late), ...say(lines[1].text, (61 + 14) / FPS + late)];
  assert.equal(checkSync(board, mix(0)).ok, true);
  assert.equal(checkSync(board, mix(0.7)).ok, false);
  assert.equal(checkSync(board, mix(0).slice(0, 5)).ok, false, "second line missing from the mix");
  assert.equal(checkSync(board, []).ok, false);
});

test("each line lands on the exact sample of its scene", async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "studio-voice-"));
  try {
    const tone = path.join(dir, "tone.wav");
    await run("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "sine=f=200:r=24000:d=1.5", "-bitexact", "-c:a", "pcm_s16le", tone]);
    const out = path.join(dir, "voice.wav");
    await voiceTrack(board, lines.map((l) => ({ ...l, file: tone })), out);
    const pcm = (await readFile(out)).subarray(44);
    assert.equal(pcm.length, (totalFrames(board.scenes) / FPS) * 24000 * 2);
    const loud = (from: number, to: number) => pcm.subarray(from * 1600, to * 1600).some((b) => b !== 0);
    assert.deepEqual([loud(0, 12), loud(12, 13), loud(57, 75), loud(75, 76), loud(120, 165)], [false, true, false, true, false]);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("a script spoken in one go is cut into shots at its words", async () => {
  const raw = {
    title: "t", assets: [], script: [{ text: "One two three | four five.", gap: 1 }, { text: "Six seven." }],
    scenes: [scene("a", "parallax", "One two three"), scene("b", "chart", "four five.", { lead: 0.5 }), scene("c", "parallax", "Six seven.")],
  };
  const film = Storyboard.parse(raw);
  assert.equal(film.music, undefined, "a film needs no music");
  const spoken = [{ text: "One two three four five.", seconds: 3 }, { text: "Six seven.", seconds: 1 }];
  const heard = [[...say("One two three"), ...say("four five.", 2)], say("Six seven.")];
  const cut = cutScript(film, spoken, heard);
  // The first word is at 1 s. "four" is said at 3 s and its shot leads by 0.5 s; "Six" is at 1 + 3 + 1 s and leads by 0.13 s.
  const starts = [0, 75, Math.round((5 - 0.13) * FPS)];
  assert.deepEqual(cut.scenes.map((_, i) => totalFrames(cut.scenes.slice(0, i + 1)) - cut.scenes[i].durationInFrames), starts);
  cut.scenes.forEach((s, i) => assert.ok(Math.abs(s.words![0].startMs + (starts[i] / FPS) * 1000 - [1000, 3000, 5000][i]) < 2));
  assert.equal(Storyboard.safeParse({ ...raw, scenes: raw.scenes.slice(0, 2) }).success, false, "words left out of the picture");
  assert.equal(Storyboard.safeParse({ ...raw, scenes: [raw.scenes[0], scene("b", "chart", "four six."), raw.scenes[2]] }).success, false, "a changed word");
});

test("a number Whisper writes in digits is matched with the words in the script", () => {
  assert.deepEqual([0, 20, 115, 230, 600, 26_000].map(inWords), ["zero", "twenty", "one hundred and fifteen", "two hundred and thirty", "six hundred", "twenty-six thousand"]);
  const heard = [{ text: "about", start: 0, end: 0.3 }, { text: "115,", start: 0.4, end: 1.4 }, { text: "not", start: 1.5, end: 1.6 }, { text: "26,000", start: 1.7, end: 2.4 }, { text: "light", start: 2.5, end: 2.7 }, { text: "years", start: 2.7, end: 3 }];
  const a = align("about a hundred and fifteen, not twenty-six thousand light-years", heard);
  assert.deepEqual([a.missing, a.changed, a.extra], [[], [], []]);
  assert.ok(a.times[1]!.start === 0.4 && Math.abs(a.times[4]!.end - 1.4) < 1e-9);
  // A wrong number is still a wrong number.
  assert.equal(align("about a hundred and fifteen", [{ text: "about", start: 0, end: 1 }, { text: "150", start: 1, end: 2 }]).missing.length, 3);
});
