import "./paths.ts";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { test } from "node:test";
import { promisify } from "node:util";
import { addGenerated, makeJob } from "./ai.ts";
import { run } from "./ffmpeg.ts";
import { DATA } from "./paths.ts";

const REQUESTS = [
  { name: "dawn", kind: "image", prompt: "a calm harbour at dawn, mist on the water", seed: 7, size: [320, 256] },
  { name: "waves", kind: "video", prompt: "slow waves rolling onto a pebble beach", seed: 3, size: [320, 256], seconds: 1 },
  { name: "dark", kind: "image", prompt: "this one comes back black, as a broken GPU run would", size: [320, 256] },
];

const project = async () => {
  const root = await mkdtemp(path.join(DATA, "tmp", "test-ai-"));
  await mkdir(path.join(root, "assets"));
  await writeFile(path.join(root, "ai.json"), JSON.stringify(REQUESTS));
  return root;
};
const jobOf = async (notebook: string) => {
  const cells: { source: string[] }[] = JSON.parse(await readFile(notebook, "utf8")).cells;
  const text = cells.map((c) => c.source.join("")).find((s) => s.startsWith("%%writefile job.json\n"))!;
  return JSON.parse(text.slice(text.indexOf("\n")));
};

test("the notebook holds a ComfyUI workflow for each request not yet made, and only the models they need", async () => {
  const root = await project();
  try {
    await writeFile(path.join(root, "assets", "dark.jpg"), "made already");
    const { file, items } = await makeJob(root, "harbour");
    assert.deepEqual(items.map((i) => i.name), ["dawn", "waves"]);
    const job = await jobOf(file);
    const [image, video] = job.items.map((i: { workflow: Record<string, { class_type: string; inputs: Record<string, unknown> }> }) => i.workflow);
    assert.deepEqual([image[7].inputs.width, image[7].inputs.height, image[8].inputs.seed, image[8].inputs.steps], [320, 256, 7, 8]);
    assert.equal(video[7].class_type, "Wan22ImageToVideoLatent");
    assert.equal(video[7].inputs.length, 25, "1 s at 24 fps, in Wan's steps of 4 plus 1");
    assert.equal(video[5].inputs.text, REQUESTS[1].prompt);
    const notebook = await readFile(file, "utf8");
    assert.match(notebook, /z_image_turbo_bf16/);
    assert.match(notebook, /wan2\.2_ti2v_5B/);
    assert.match(notebook, /--disable-partner-nodes/, "the runner keeps paid nodes off");

    await writeFile(path.join(root, "assets", "waves.mp4"), "made already");
    assert.doesNotMatch(await readFile((await makeJob(root, "harbour")).file, "utf8"), /wan2\.2_ti2v_5B/, "no video model when no clip is asked for");
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("a job runs through ComfyUI's API and comes back checked: good items imported with a record, a black one refused", async () => {
  const root = await project();
  const outputs = path.join(root, "comfy-output");
  const done = new Map<string, unknown>();
  // Stands in for ComfyUI: makes the frames each workflow asks for, the way ComfyUI names them.
  const server = createServer(async (req, res) => {
    const reply = (data: unknown) => res.end(JSON.stringify(data));
    if (req.url === "/system_stats") return reply({ system: {} });
    if (req.url === "/prompt") {
      let body = "";
      for await (const chunk of req) body += chunk;
      const flow = JSON.parse(body).prompt;
      const prefix: string = flow[10].inputs.filename_prefix;
      const { width, height, length = 1 } = flow[7].inputs;
      const picture = prefix.startsWith("dark") ? "color=c=black:" : "testsrc2=";
      await mkdir(path.join(outputs, path.dirname(prefix)), { recursive: true });
      await run("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", `${picture}s=${width}x${height}:r=24`, "-frames:v", `${length}`, path.join(outputs, `${prefix}_%05d_.png`)]);
      const id = `p${done.size}`;
      done.set(id, { status: { status_str: "success" }, outputs: { 10: { images: Array.from({ length }, (_, i) => ({ filename: `${path.basename(prefix)}_${String(i + 1).padStart(5, "0")}_.png`, subfolder: path.dirname(prefix), type: "output" })) } } });
      return reply({ prompt_id: id, node_errors: {} });
    }
    const id = req.url!.split("/").pop()!;
    reply(done.has(id) ? { [id]: done.get(id) } : {});
  });
  await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
  try {
    const { file } = await makeJob(root, "harbour");
    const job = path.join(root, "job.json");
    await writeFile(job, JSON.stringify(await jobOf(file)));
    const zip = path.join(root, "result.zip");
    const runner = path.join(import.meta.dirname, "..", "comfy", "run_job.py");
    const { stdout } = await promisify(execFile)("python", ["-I", runner, job, zip, "--url", `http://127.0.0.1:${(server.address() as AddressInfo).port}`, "--outputs", outputs], { windowsHide: true });
    assert.match(stdout, /3 made, 0 failed/);

    const { added, problems } = await addGenerated(root, zip);
    assert.deepEqual(added.map((a) => path.basename(a)), ["dawn.jpg", "waves.mp4"]);
    assert.equal(problems.length, 1);
    assert.match(problems[0], /^dark: it is black/);
    assert.ok(!existsSync(path.join(root, "assets", "dark.jpg")));
    const frames = await run("ffprobe", ["-v", "error", "-count_frames", "-show_entries", "stream=nb_read_frames,r_frame_rate", "-of", "csv=p=0", path.join(root, "assets", "waves.mp4")]);
    assert.equal(frames.trim(), "30/1,31", "25 frames at 24 fps become 30 fps for the studio");
    const records = JSON.parse(await readFile(path.join(root, "stock.json"), "utf8"));
    assert.deepEqual(records.map((r: { file: string; author: string }) => [r.file, r.author]), [["dawn.jpg", "Z-Image-Turbo"], ["waves.mp4", "Wan 2.2 TI2V 5B"]]);
    assert.match(records[0].source, /seed 7/);

    await writeFile(path.join(root, "ai.json"), JSON.stringify([{ ...REQUESTS[0], prompt: "a different picture now" }]));
    await rm(path.join(root, "assets", "dawn.jpg"));
    assert.match((await addGenerated(root, zip)).problems.join(), /dawn: ai.json now asks for something else/);
  } finally {
    server.close();
    await rm(root, { recursive: true, force: true });
  }
});
