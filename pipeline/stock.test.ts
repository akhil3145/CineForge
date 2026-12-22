import "./paths.ts";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { after, before, beforeEach, mock, test } from "node:test";
import { Storyboard } from "../src/storyboard.ts";
import { checkFootage } from "./checks.ts";
import { run } from "./ffmpeg.ts";
import { addStock, credits, findStock, freeToUse, importMedia, lookInside, openStock, readRecords, resultSheet } from "./stock.ts";

// Shaped like the real replies, cut down to the fields that are read.
const nasa = (over = {}) => ({ data: [{ nasa_id: "KSC_69 A", title: "Apollo 11 launch", description: "70mm transfer", photographer: "James Bilbrey", media_type: "video", ...over }], links: [{ href: "https://images-assets.nasa.gov/video/a/a~small.jpg" }] });
const page = (pageid: number, licence: string, over = {}) => ({
  pageid, index: pageid, title: `File:Clip ${pageid}.webm`,
  videoinfo: [{ url: "https://upload.wikimedia.org/orig.webm", descriptionurl: `https://commons.wikimedia.org/wiki/${pageid}`, thumburl: "https://thumb.wikimedia.org/t.jpg", width: 1920, height: 1080, duration: 20, derivatives: [], extmetadata: { LicenseShortName: { value: licence }, Artist: { value: '<a href="x">Ann &amp; Bo</a>' } }, ...over }],
});
let replies: Record<string, unknown>;
let asked: string[];
const answer = (data: unknown, status = 200) => ({ ok: status < 400, status, json: async () => data, arrayBuffer: async () => new ArrayBuffer(0) });
let dir: string;
const at = (name: string) => path.join(dir, name);

before(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), "studio-stock-"));
  mock.timers.enable({ apis: ["setTimeout"] }); // Waiting for a busy service takes no real time here.
  mock.method(globalThis, "fetch", async (link: string) => {
    asked.push(link);
    const host = new URL(link).hostname;
    const reply = Array.isArray(replies[host]) ? (replies[host] as unknown[]).shift() : replies[host];
    queueMicrotask(() => setImmediate(() => mock.timers.tick(60_000)));
    return reply === undefined ? answer({}, 404) : reply;
  });
});
beforeEach(() => { asked = []; replies = {}; });
after(() => rm(dir, { recursive: true, force: true }));

test("only licences that leave the film free are accepted", () => {
  for (const ok of ["Public domain", "pd", "CC0", "CC0 1.0", "CC BY 4.0", "CC BY 2.0 de", "cc-by-3.0"]) assert.equal(freeToUse(ok), true, ok);
  for (const no of ["", "CC BY-SA 4.0", "cc-by-sa-3.0", "CC BY-NC 2.0", "CC BY-ND 4.0", "GFDL", "No restrictions", "Fair use", "names another owner"]) assert.equal(freeToUse(no), false, no);
});

test("a search reads both sources, cleans their text and leaves out bad licences", async () => {
  replies = {
    "images-api.nasa.gov": answer({ collection: { items: [nasa(), nasa({ nasa_id: "b", description: "Image courtesy of SpaceX" }), nasa({ nasa_id: "c", title: "Film © J. Doe" })] } }),
    "commons.wikimedia.org": answer({ query: { pages: [page(2, "CC BY-SA 4.0"), page(1, "CC BY 4.0")] } }),
  };
  const { found, refused, down } = await findStock("saturn v & moon", "video");
  assert.deepEqual(found.map((f) => [f.id, f.author, f.licence]), [["nasa:KSC_69 A", "NASA / James Bilbrey", "Public domain (NASA media)"], ["commons:1", "Ann & Bo", "CC BY 4.0"]]);
  assert.deepEqual([refused.length, down], [3, []]);
  assert.ok(asked.every((a) => !a.includes("v & moon") && /saturn%20v%20%26%20moon/.test(a)), "the words are encoded");
});

test("a busy source is tried again, and one that stays down does not stop the other", async () => {
  const busy = answer({ error: { info: "too busy" } });
  replies = { "images-api.nasa.gov": answer({}, 503), "commons.wikimedia.org": [busy, busy, answer({ query: { pages: [page(1, "CC0")] } })] };
  const { found, down } = await findStock("moon", "video");
  assert.deepEqual(found.map((f) => f.id), ["commons:1"]);
  assert.deepEqual(down, ["nasa: answered 503"]);
});

test("Wikimedia files come in its ready-made sizes, never as the original", async () => {
  const derivatives = [{ src: "https://upload.wikimedia.org/480.webm", height: 480, type: "video/webm" }, { src: "https://upload.wikimedia.org/1080.webm", height: 1080, type: "video/webm" }, { src: "https://upload.wikimedia.org/2160.webm", height: 2160, type: "video/webm" }];
  replies = { "commons.wikimedia.org": answer({ query: { pages: [page(8, "CC0", { derivatives })] } }) };
  assert.equal((await openStock("commons:8")).link, "https://upload.wikimedia.org/1080.webm");
  const picture = (thumburl: string) => { const { videoinfo, ...rest } = page(9, "CC0", { duration: undefined, thumburl }); return answer({ query: { pages: [{ ...rest, imageinfo: videoinfo }] } }); };
  replies = { "commons.wikimedia.org": [answer({ query: { pages: [{ pageid: 9, title: "File:p.jpg" }] } }), picture("https://thumb.wikimedia.org/500px.jpg"), picture("https://thumb.wikimedia.org/3840px.jpg")] };
  assert.equal((await openStock("commons:9")).link, "https://thumb.wikimedia.org/3840px.jpg");
  assert.match(asked.at(-1)!, /iiurlwidth=3840/);
});

test("nothing is stored when the licence, the name or the address is wrong", async () => {
  const add = (id: string, name = "clip") => addStock(at("project"), id, name, 0, 2);
  replies = { "commons.wikimedia.org": answer({ query: { pages: [page(5, "CC BY-SA 4.0")] } }) };
  await assert.rejects(add("commons:5"), /cannot be used: CC BY-SA/);
  replies = { "commons.wikimedia.org": answer({ query: { pages: [page(6, "CC0", { url: "https://evil.example/x.webm" })] } }) };
  await assert.rejects(add("commons:6"), /refused to load from evil.example/);
  await assert.rejects(add("commons:6", "../up"), /plain name/);
  replies = { "images-api.nasa.gov": answer({ collection: { items: [nasa({ nasa_id: "KSC-as11-40-5877" })] } }) };
  await assert.rejects(add("nasa:as11-40-5877"), /was not found/, "a similar id is not the same picture");
  await assert.rejects(add("ftp:6"), /not an id/);
  await assert.rejects(add("constructor:6"), /not an id/);
  await mkdir(at("project/assets"), { recursive: true });
  await writeFile(at("project/assets/clip.mp4"), "yours");
  replies = { "commons.wikimedia.org": answer({ query: { pages: [page(7, "CC0")] } }) };
  await assert.rejects(add("commons:7"), /already exists/);
  assert.deepEqual([await readdir(at("project/assets")), await readRecords(at("project"))], [["clip.mp4"], []]);
});

test("clips become silent 30 fps H.264 of the wanted part, pictures keep their detail", async () => {
  // 50 fps, with sound, larger than needed. Red for 3 s, then blue.
  await run("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "color=red:s=2560x1440:r=50:d=3", "-f", "lavfi", "-i", "color=blue:s=2560x1440:r=50:d=3", "-f", "lavfi", "-i", "sine=d=6", "-filter_complex", "[0][1]concat", "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", at("big.mp4")]);
  assert.deepEqual(await importMedia(at("big.mp4"), at("cut.mp4"), "video", 3.5, 2), { width: 1920, height: 1080, seconds: 2 });
  const info = await run("ffprobe", ["-v", "error", "-show_entries", "stream=codec_name,r_frame_rate,pix_fmt", "-of", "csv=p=0", at("cut.mp4")]);
  assert.equal(info.trim(), "h264,yuv420p,30/1", "one video stream and no sound");
  const colour = await run("ffmpeg", ["-hide_banner", "-i", at("cut.mp4"), "-vf", "signalstats,metadata=print:key=lavfi.signalstats.UAVG:file=-", "-frames:v", "1", "-f", "null", "-"]);
  assert.ok(Number(colour.match(/UAVG=(\S+)/)?.[1]) > 200, "the part after 3.5 s is blue");
  await run("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "testsrc2=s=3000x4000", "-frames:v", "1", at("tall.png")]);
  assert.deepEqual(await importMedia(at("tall.png"), at("tall.jpg"), "image", 0, 1), { width: 2880, height: 3840, seconds: undefined });
});

test("black borders are cut off on request, and only then", async () => {
  // A 4:3 picture inside a wide frame, as old film often comes.
  await run("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "testsrc2=s=960x720:r=30:d=2", "-vf", "pad=1280:720:160:0:black", "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", at("bordered.mp4")]);
  const { width, height } = await importMedia(at("bordered.mp4"), at("borders-gone.mp4"), "video", 0, 2, true);
  assert.ok(width >= 930 && width <= 960 && height >= 700 && height <= 720, `${width}x${height}`);
  assert.equal((await importMedia(at("bordered.mp4"), at("borders-kept.mp4"), "video", 0, 2)).width, 1280);
  assert.deepEqual((await readdir(dir)).filter((f) => /part|whole/.test(f)), []);
});

test("looking inside a long clip shows moments from all of it", async () => {
  const { seconds, times } = await lookInside(at("big.mp4"), at("look.jpg"));
  assert.deepEqual([Math.round(seconds), times.length, times[0], times.at(-1)], [6, 12, 0, 5]);
  assert.equal((await run("ffprobe", ["-v", "error", "-show_entries", "stream=width,height", "-of", "csv=p=0", at("look.jpg")])).trim(), "1624,694");
});

test("a part past the end is refused and leaves no half file", async () => {
  await assert.rejects(importMedia(at("big.mp4"), at("late.mp4"), "video", 30, 2), /past the end|failed/);
  assert.equal(existsSync(at("late.mp4")) || existsSync(at("late.part.mp4")), false);
});

test("the result sheet shows every picture, whatever its form, and survives missing ones", async () => {
  const picture = async (name: string, colour: string, format: string, size: string) => {
    await run("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", `color=${colour}:s=${size}`, "-frames:v", "1", "-vf", `format=${format}`, at(name)]);
    return { ...answer({}), arrayBuffer: async () => readFile(at(name)) };
  };
  replies = { "thumb.wikimedia.org": [await picture("1.jpg", "white", "yuvj444p", "300x300"), await picture("2.jpg", "white", "yuvj420p", "640x360"), answer({}, 404), await picture("3.png", "white", "gray", "200x400"), await picture("4.jpg", "white", "yuvj422p", "500x200")] };
  await resultSheet(["a", "b", "c", "d", "e"].map((id) => ({ id, kind: "video", title: "", author: "", licence: "", url: "", media: "", thumb: `https://thumb.wikimedia.org/${id}.jpg` })), at("sheet.jpg"));
  assert.equal((await run("ffprobe", ["-v", "error", "-show_entries", "stream=width,height", "-of", "csv=p=0", at("sheet.jpg")])).trim(), "1624,460");
  // The middle of each tile: white where there is a picture, gray where it is missing.
  const { stdout } = spawnSync("ffmpeg", ["-v", "error", "-i", at("sheet.jpg"), "-vf", "format=gray", "-f", "rawvideo", "-"], { maxBuffer: 2 ** 24 });
  assert.deepEqual([[0, 0], [1, 0], [2, 0], [3, 0], [0, 1]].map(([x, y]) => stdout[(113 + y * 234) * 1624 + 200 + x * 408] > 200), [true, true, false, true, true]);
});

test("a clip shorter than its scene is caught, and only used work is credited", async () => {
  const scene = (id: string, extra: object) => ({ id, purpose: "a purpose for the test", headline: "Test", durationInFrames: 60, ...extra });
  const film = (durationInFrames: number) => Storyboard.parse({
    title: "t", music: "a.wav",
    assets: [{ file: "a.wav", source: "test", author: "me", licence: "own work" }, { file: "cut.mp4", title: "Launch", source: "Wikimedia Commons", author: "Ann", licence: "CC BY 4.0", url: "https://commons.wikimedia.org/wiki/1" }, { file: "spare.mp4", source: "test", author: "Bo", licence: "CC0" }],
    scenes: [scene("clip", { type: "footage", asset: "cut.mp4", focus: [0.5, 0.5], zoom: [1, 1.1], durationInFrames })],
  });
  assert.equal((await checkFootage(film(60), dir)).ok, true);
  assert.match((await checkFootage(film(75), dir)).detail, /clip: cut.mp4 lasts 2.0s, the scene 2.5s/);
  assert.equal(credits(film(60)), "Launch | Ann | Wikimedia Commons | CC BY 4.0 | https://commons.wikimedia.org/wiki/1");
});
