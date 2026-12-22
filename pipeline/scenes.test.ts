import "./paths.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { decimals, placeLabels } from "../src/labels.ts";
import { arc, docked, earth, fitGalaxy, tripScale } from "../src/sky.ts";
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
  const bars = (at: string) => [{ label: "x", value: 1, colour: "#ffffff", at }, { label: "y", value: 2, colour: "#ffffff" }];
  assert.equal(says([{ ...base, type: "chart", note: "n", bars: bars("rome"), ...spoken }]), "accepted");
  assert.match(says([{ ...base, type: "chart", note: "n", bars: bars("Oslo"), ...spoken }]), /not a word in the narration/);
});

test("a chart keeps the first digit of a small value", () => {
  assert.deepEqual([100, 12.5, 1.5, 0.05, 0.0043].map(decimals), [0, 1, 1, 2, 3]);
  assert.equal((0.0043).toFixed(decimals(0.0043)), "0.004");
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

test("with the distance counter on, a scene renders again when it moves in time", () => {
  const second = (counter: object | undefined, first: number) => segments(Storyboard.parse({ ...film([one("stat", { durationInFrames: first }), { ...one("footage"), id: "b" }]), counter }), "s")[1].key;
  assert.equal(second(undefined, 90), second(undefined, 100));
  const counter = { speed: 250, unit: "km", label: "since you pressed play" };
  assert.notEqual(second(counter, 90), second(counter, 100));
  // Large through the first scene, in the corner after it, large again for the last 1.5 s.
  assert.deepEqual([0, 108, 114, 120, 500, 955, 970, 1000].map((f) => docked(f, 120, 1000)), [0, 0, 0.5, 1, 1, 1, 0, 0]);
});

test("the orbit and galaxy scenes check their words and their picture", () => {
  const spoken = { narration: "From Rome", words };
  assert.equal(says([one("stat", { ...spoken, id: "x" }), { ...base, type: "orbit", view: "wave", ...spoken, at: "from", then: "rome" }]), "accepted");
  assert.match(says([{ ...base, type: "orbit", view: "still", ...spoken, at: "Oslo" }]), /not a word in the narration/);
  const top = { ...base, type: "galaxy", view: "here", asset: "pic.jpg", size: [2400, 3000], centre: [1199, 1319], sun: [1195, 1809] };
  assert.equal(says([top]), "accepted");
  assert.match(says([{ ...top, sun: undefined }]), /needs a picture, its size, its centre and the Sun/);
  assert.equal(says([{ ...base, type: "galaxy", view: "edge" }]), "accepted");
  assert.match(says([top], ["a.wav"]), /no licence record for pic.jpg/);
});

test("Earth's path only goes backwards when the Sun is slow", () => {
  const forward = (ratio: number) => Array.from({ length: 400 }, (_, i) => earth(i / 200, ratio, 60).x).every((x, i, all) => !i || x > all[i - 1]);
  assert.equal(forward(26.5), true); // 53 AU a year against an orbit 2 AU across
  assert.equal(forward(0.5), false);
});

test("the galaxy picture keeps the Sun and the centre in the safe area, and laps go clockwise", () => {
  for (const [width, height, top, bottom] of [[1080, 1920, 210, 590], [1920, 1080, 104, 180]]) {
    const fit = fitGalaxy([2400, 3000], [1199, 1319], [1195, 1809], { width, height }, { top, bottom });
    for (const [x, y] of [[1199, 1319], [1195, 1809]]) {
      const [sx, sy] = [fit.x + x * fit.k, fit.y + y * fit.k];
      assert.ok(sx > 0 && sx < width && sy > top && sy < height - bottom, `${width}x${height}: ${sx}, ${sy}`);
    }
  }
  // A quarter turn from the bottom of a circle, clockwise on screen, ends on its left.
  const [x, y] = arc([0, 0], 10, Math.PI / 2, 0.25).at(-1)!;
  assert.ok(Math.abs(x + 10) < 1e-9 && Math.abs(y) < 1e-9);
});

test("the Earth-Moon trip keeps the true distance and sizes", () => {
  const s = tripScale(948, 62, 384400, [12742, 3474]);
  assert.ok(Math.abs((948 - 2 * 62) / (2 * s.from) - 384400 / 12742) < 1e-9); // about 30 Earths apart
  assert.ok(Math.abs(s.to / s.from - 3474 / 12742) < 1e-12);
});
