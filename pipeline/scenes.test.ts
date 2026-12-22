import "./paths.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { placeLabels } from "../src/labels.ts";
import { hidesCaptions, speaksQuote, Storyboard } from "../src/storyboard.ts";
import { segments } from "./render.ts";

const base = { id: "a", purpose: "a purpose for the test", headline: "Test", durationInFrames: 90 };
const words = [{ text: "From", startMs: 400, endMs: 600 }, { text: "Rome", startMs: 700, endMs: 900 }];
const SCENES = {
  map: { type: "map", points: [{ label: "Rome", lat: 41.9, lon: 12.5 }] },
  timeline: { type: "timeline", events: [{ date: "1969", label: "Landing" }, { date: "1972", label: "Last visit" }] },
  stat: { type: "stat", value: 384400, note: "Kilometers", asset: "pic.jpg" },
  quote: { type: "quote", quote: "From Rome.", by: "Someone", asset: "pic.jpg" },
  compare: { type: "compare", first: { asset: "pic.jpg", label: "Then" }, second: { asset: "clip.mp4", label: "Now" } },
  footage: { type: "footage", asset: "clip.mp4", focus: [0.5, 0.5], zoom: [1, 1.1] },
  screen: { type: "screen", asset: "clip.mp4" },
  brand: { type: "brand", logo: "pic.jpg", tagline: "See it.", url: "example.com", note: "Fine print." },
};
const film = (scenes: object[], files = ["a.wav", "pic.jpg", "clip.mp4"]) => ({ title: "t", music: "a.wav", assets: files.map((file) => ({ file, source: "test", author: "me", licence: "own" })), scenes });
const one = (type: keyof typeof SCENES, extra: object = {}) => ({ ...base, ...SCENES[type], ...extra });
const says = (scenes: object[], files?: string[]) => { const r = Storyboard.safeParse(film(scenes, files)); return r.success ? "accepted" : JSON.stringify(r.error.issues); };

test("every documentary scene is accepted, and its text has limits that fit the frame", () => {
  for (const type of Object.keys(SCENES) as (keyof typeof SCENES)[]) assert.equal(says([one(type)]), "accepted", type);
  const long = (n: number) => "x".repeat(n);
  const tooLong: [keyof typeof SCENES, object][] = [
    ["map", { points: [{ label: long(23), lat: 0, lon: 0 }] }], ["map", { headline: long(37) }], ["map", { points: [{ label: "x", lat: 85, lon: 0 }] }],
    ["timeline", { events: [{ date: long(13), label: "x" }, { date: "1", label: "x" }] }], ["timeline", { events: [{ date: "1", label: "x" }] }],
    ["stat", { note: long(71) }], ["quote", { quote: long(111) }], ["compare", { first: { asset: "pic.jpg", label: long(23) } }], ["footage", { label: long(35) }],
    ["screen", { headline: long(37) }], ["brand", { headline: long(25) }], ["brand", { tagline: long(61) }], ["brand", { url: long(51) }], ["brand", { note: long(111) }],
  ];
  for (const [type, extra] of tooLong) assert.match(says([one(type, extra)]), /too_big|too_small/, `${type} ${JSON.stringify(extra)}`);
});

test("pictures inside any scene need a licence record, and a new picture renders its scene again", () => {
  for (const type of ["stat", "quote", "compare", "footage", "screen", "brand"] as const) assert.match(says([one(type)], ["a.wav"]), /no licence record for (pic|clip)/, type);
  assert.match(says([one("compare")], ["a.wav", "pic.jpg"]), /no licence record for clip.mp4/);
  const key = (hash: string) => segments(Storyboard.parse(film([one("compare")])), "s", { "pic.jpg": "1", "clip.mp4": hash })[0].key;
  assert.notEqual(key("2"), key("3"));
});

test("a new theme, or a screen arriving after a different scene, renders the scene again", () => {
  const keys = (scenes: object[], theme?: object) => segments(Storyboard.parse({ ...film(scenes), theme }), "s").map((s) => s.key);
  const screen = { ...one("screen"), id: "b" };
  assert.notEqual(keys([one("stat")])[0], keys([one("stat")], { background: "#000000", glow: "#111111", text: "#ffffff", accent: "#20c9b0", second: "#38bdf8", font: "Inter" })[0]);
  assert.notEqual(keys([one("stat"), screen])[1], keys([one("screen", { asset: "pic.jpg" }), screen])[1]);
});

test("a word that starts something must be in the narration", () => {
  const spoken = { narration: "From Rome", words };
  assert.equal(says([one("map", { ...spoken, points: [{ label: "Rome", lat: 41.9, lon: 12.5, at: "rome" }] })]), "accepted");
  assert.match(says([one("map", { ...spoken, points: [{ label: "Oslo", lat: 59.9, lon: 10.7, at: "Oslo" }] })]), /not a word in the narration/);
  assert.match(says([one("timeline", { events: [{ date: "1", label: "x", at: "then" }, { date: "2", label: "y" }] })]), /not a word in the narration/);
  assert.match(says([one("compare", { ...spoken, at: "Paris" })]), /not a word in the narration/);
});

test("different clips may follow each other, the same scene type may not", () => {
  const two = (first: object, second: object) => says([first, { ...second, id: "b" }], ["a.wav", "pic.jpg", "clip.mp4", "clip2.mp4"]);
  assert.equal(two(one("footage"), one("footage", { asset: "clip2.mp4" })), "accepted");
  assert.match(two(one("footage"), one("footage")), /in a row/);
  assert.match(two(one("stat"), one("stat")), /in a row/);
  assert.equal(two(one("screen"), one("screen", { asset: "pic.jpg" })), "accepted");
  assert.match(two(one("screen"), one("screen")), /in a row/);
});

test("captions step aside only when the voice reads the quote itself", () => {
  const scene = (narration?: string) => Storyboard.parse(film([one("quote", { narration })])).scenes[0];
  assert.deepEqual([scene("from Rome"), scene("He wrote from Rome."), scene()].map(speaksQuote), [true, false, false]);
  // The brand scene shows its own words.
  assert.deepEqual([one("brand"), one("screen")].map((s) => hidesCaptions(Storyboard.parse(film([s])).scenes[0])), [true, false]);
});

test("map labels never cover each other, a point or the edge", () => {
  const area = { x: 84, y: 400, w: 912, h: 900 };
  const hit = (a: { x: number; y: number; w: number; h: number }, b: typeof a) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  const layouts = [[[150, 800], [520, 860], [560, 780], [820, 1100], [480, 560]], [[540, 800]], [[100, 450], [980, 1250]], [[500, 700], [560, 700]]];
  for (const spots of layouts) {
    const labels = placeLabels(spots.map(([x, y]) => ({ x, y, w: 440, h: 72 })), area);
    labels.forEach((l, i) => {
      assert.ok(l.x >= area.x && l.x + l.w <= area.x + area.w && l.y >= area.y && l.y + l.h <= area.y + area.h, `${i} leaves the frame`);
      labels.slice(i + 1).forEach((m) => assert.ok(!hit(l, m), `label ${i} covers another`));
      spots.forEach(([x, y], d) => assert.ok(d === i || !hit(l, { x: x - 16, y: y - 16, w: 32, h: 32 }), `label ${i} covers point ${d}`));
    });
  }
});
