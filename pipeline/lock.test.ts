import "./paths.ts";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import { takeLock, tidy } from "./lock.ts";
import { DATA } from "./paths.ts";

const scratch = () => mkdtemp(path.join(DATA, "tmp", "test-lock-"));

test("one run at a time, and a run that died is noticed and replaced", async () => {
  const dir = await scratch();
  try {
    const lock = path.join(dir, "studio.lock");
    assert.equal(takeLock(lock, "render a"), undefined);
    assert.equal(JSON.parse(readFileSync(lock, "utf8")).pid, process.pid);
    assert.throws(() => takeLock(lock, "render b"), /another studio run is going: render a/);

    const dead = spawnSync(process.execPath, ["-e", ""]).pid!; // a process that has already ended
    await writeFile(lock, JSON.stringify({ pid: dead, what: "render crashed", since: "earlier" }));
    assert.equal(takeLock(lock, "render c")?.what, "render crashed");
    await writeFile(lock, ""); // stopped while writing the lock itself
    assert.equal(takeLock(lock, "render d")?.what, "an unknown run");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("tidying removes only what earlier runs left behind", async () => {
  const dir = await scratch();
  try {
    const temp = path.join(dir, "tmp");
    const segments = path.join(dir, "segments");
    const left = ["remotion-webpack-bundle-ab12", "remotion-v4.0.551-assetsxy", "react-motion-renderQ1", "puppeteer_dev_chrome_profile-Z9", "capture-k3"];
    const kept = ["node-compile-cache", "uv-04bf.lock", "notes.txt", "test-capture-x"];
    for (const name of [...left, ...kept]) await mkdir(path.join(temp, name), { recursive: true });
    await mkdir(path.join(segments, "stills"), { recursive: true });
    for (const name of ["abc.ts", "abc.partial.ts", "16x9-123.txt", "9x16-77.txt"]) await writeFile(path.join(segments, name), "x");

    const gone = await tidy(temp, segments);
    assert.deepEqual((await readdir(temp)).sort(), [...kept].sort());
    assert.deepEqual((await readdir(segments)).sort(), ["abc.ts", "stills"]);
    assert.equal(gone.length, left.length + 3);
    assert.ok(existsSync(path.join(segments, "abc.ts")), "finished segments stay for the next run");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
