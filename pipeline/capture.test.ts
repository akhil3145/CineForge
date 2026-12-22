import "./paths.ts";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import { DATA } from "./paths.ts";
import { capture, Shot } from "./capture.ts";


// A stand-in app: a button that fills a bar, and a file picker that writes the chosen name.
const PAGE = `<body style="margin:0;background:#081321;color:#fff;font:24px sans-serif">
<button id=go style="margin:40px">Analyze leaf</button><button id=browse onclick="pick.click()">Browse</button><input type=file id=pick hidden>
<div id=bar style="height:60px;width:0;background:#20c9b0;transition:width .6s"></div>
<script>go.onclick=()=>{bar.style.width="600px";setTimeout(()=>{const d=document.createElement("p");d.id="done";d.textContent="Done";document.body.append(d)},700)};
pick.onchange=()=>{const p=document.createElement("p");p.id="file";p.textContent=pick.files[0].name;document.body.append(p)}</script></body>`;

test("a shot follows its steps on a page and becomes a steady 30 fps clip", async () => {
  const dir = await mkdtemp(path.join(DATA, "tmp", "test-capture-"));
  try {
    await writeFile(path.join(dir, "leaf.png"), "not really a picture");
    const shot = Shot.parse({ url: `data:text/html,${encodeURIComponent(PAGE)}`, width: 800, height: 400, scale: 1, steps: [{ wait: 200 }, { click: "text=Analyze leaf" }, { until: "#done" }, { click: "#browse", files: ["leaf.png"] }, { until: "text=leaf.png" }, { wait: 300 }] });
    const out = path.join(dir, "shot.mp4");
    const { seconds } = await capture(shot, dir, out);
    // The bar's row, one brightness value per frame: dark before the click, teal after it.
    const rows = [...execFileSync("ffmpeg", ["-v", "error", "-i", out, "-vf", "crop=280:40:10:120,scale=1:1,format=gray", "-f", "rawvideo", "-"], { windowsHide: true })];
    assert.ok(Math.abs(rows.length / 30 - seconds) < 0.25, `${rows.length} frames for ${seconds.toFixed(2)}s`);
    assert.ok(rows[0] < 40 && rows.at(-1)! > 90, `bar brightness ${rows[0]} then ${rows.at(-1)}`);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("a shot only opens pages on this computer, and only known steps", () => {
  const steps = [{ wait: 100 }];
  assert.equal(Shot.safeParse({ url: "http://localhost:5173/scanner", steps }).success, true);
  assert.equal(Shot.safeParse({ url: "https://example.com", steps }).success, false);
  assert.equal(Shot.safeParse({ url: "http://localhost:5173", steps: [{ type: "hello" }] }).success, false);
  assert.equal(Shot.safeParse({ url: "http://localhost:5173", steps: [{ click: "#a", files: ["../secret.txt"] }] }).success, false);
});
