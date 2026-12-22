import { DATA } from "./paths.ts";
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { z } from "zod";
import { run } from "./ffmpeg.ts";
import { importMedia, saveRecord } from "./stock.ts";

/**
 * AI pictures and clips are made by ComfyUI on a free Colab GPU, never on this PC:
 * `ai-job` writes a notebook holding the job, you run it in Colab, and `ai-add` checks and imports the zip it returns.
 * Models and settings follow ComfyUI's own templates (Comfy-Org/workflow_templates).
 */
const COMFY = "v0.49.3";
const HF = "https://huggingface.co/Comfy-Org";
type Model = { name: string; page: string; files: [folder: string, url: string, gigabytes: number][] };
const MODELS: Record<"image" | "video", Model> = {
  image: {
    name: "Z-Image-Turbo",
    page: "https://huggingface.co/Tongyi-MAI/Z-Image-Turbo",
    files: [
      ["diffusion_models", `${HF}/z_image_turbo/resolve/main/split_files/diffusion_models/z_image_turbo_bf16.safetensors`, 12.31],
      ["text_encoders", `${HF}/z_image_turbo/resolve/main/split_files/text_encoders/qwen_3_4b.safetensors`, 8.04],
      ["vae", `${HF}/z_image_turbo/resolve/main/split_files/vae/ae.safetensors`, 0.34],
    ],
  },
  video: {
    name: "Wan 2.2 TI2V 5B",
    page: "https://huggingface.co/Wan-AI/Wan2.2-TI2V-5B",
    files: [
      ["diffusion_models", `${HF}/Wan_2.2_ComfyUI_Repackaged/resolve/main/split_files/diffusion_models/wan2.2_ti2v_5B_fp16.safetensors`, 10.0],
      ["text_encoders", `${HF}/Wan_2.1_ComfyUI_repackaged/resolve/main/split_files/text_encoders/umt5_xxl_fp8_e4m3fn_scaled.safetensors`, 6.74],
      ["vae", `${HF}/Wan_2.2_ComfyUI_Repackaged/resolve/main/split_files/vae/wan2.2_vae.safetensors`, 1.41],
    ],
  },
};
const file = (url: string) => url.slice(url.lastIndexOf("/") + 1);
// Wan's own negative prompt, as in ComfyUI's template: garish colour, overexposure, stillness, blur, captions, deformed hands and faces, crowds, walking backwards.
const AVOID =
  "\u8272\u8c03\u8273\u4e3d\uff0c\u8fc7\u66dd\uff0c\u9759\u6001\uff0c\u7ec6\u8282\u6a21\u7cca\u4e0d\u6e05\uff0c\u5b57\u5e55\uff0c\u98ce\u683c\uff0c\u4f5c\u54c1\uff0c\u753b\u4f5c\uff0c\u753b\u9762\uff0c\u9759\u6b62\uff0c\u6574\u4f53\u53d1\u7070\uff0c\u6700\u5dee\u8d28\u91cf\uff0c\u4f4e\u8d28\u91cf\uff0cJPEG\u538b\u7f29\u6b8b\u7559\uff0c\u4e11\u964b\u7684\uff0c\u6b8b\u7f3a\u7684\uff0c\u591a\u4f59\u7684\u624b\u6307\uff0c\u753b\u5f97\u4e0d\u597d\u7684\u624b\u90e8\uff0c\u753b\u5f97\u4e0d\u597d\u7684\u8138\u90e8\uff0c\u7578\u5f62\u7684\uff0c\u6bc1\u5bb9\u7684\uff0c\u5f62\u6001\u7578\u5f62\u7684\u80a2\u4f53\uff0c\u624b\u6307\u878d\u5408\uff0c\u9759\u6b62\u4e0d\u52a8\u7684\u753b\u9762\uff0c\u6742\u4e71\u7684\u80cc\u666f\uff0c\u4e09\u6761\u817f\uff0c\u80cc\u666f\u4eba\u5f88\u591a\uff0c\u5012\u7740\u8d70";

const side = z.number().int().min(256).max(2048).multipleOf(32);
const Request = z.strictObject({
  name: z.string().regex(/^[\w-]+$/, "a plain name, such as dawn"),
  kind: z.enum(["image", "video"]),
  prompt: z.string().min(10).max(1500),
  seed: z.number().int().min(0).default(1),
  size: z.tuple([side, side]).optional(), // width, height; defaults below follow the templates
  seconds: z.number().min(1).max(5).default(5), // clips only: the model is made for 5 s at most
});
export type Request = z.infer<typeof Request>;
export const Requests = z.array(Request).min(1).refine((r) => new Set(r.map((x) => x.name)).size === r.length, "every name must be different");

const sizeOf = (r: Request) => r.size ?? (r.kind === "image" ? [1344, 768] : [1280, 704]);
// Wan makes 24 frames a second, in steps of 4 plus 1: 5 s is 121 frames.
export const framesOf = (r: Request) => (r.kind === "image" ? 1 : Math.round((r.seconds * 24) / 4) * 4 + 1);
const target = (root: string, r: Request) => path.join(root, "assets", `${r.name}.${r.kind === "image" ? "jpg" : "mp4"}`);

/** One request as a ComfyUI API workflow. Every frame is saved as PNG, so nothing is compressed twice. */
export const workflow = (r: Request) => {
  const [width, height] = sizeOf(r);
  const [model, encoder, vae] = MODELS[r.kind].files.map(([, url]) => file(url));
  const load = { 1: { class_type: "UNETLoader", inputs: { unet_name: model, weight_dtype: "default" } }, 2: { class_type: "CLIPLoader", inputs: { clip_name: encoder, type: r.kind === "image" ? "lumina2" : "wan", device: "default" } }, 3: { class_type: "VAELoader", inputs: { vae_name: vae } }, 5: { class_type: "CLIPTextEncode", inputs: { text: r.prompt, clip: ["2", 0] } } };
  const finish = (sampler: object) => ({ 8: { class_type: "KSampler", inputs: { seed: r.seed, denoise: 1, scheduler: "simple", model: ["4", 0], positive: ["5", 0], negative: ["6", 0], latent_image: ["7", 0], ...sampler } }, 9: { class_type: "VAEDecode", inputs: { samples: ["8", 0], vae: ["3", 0] } }, 10: { class_type: "SaveImage", inputs: { filename_prefix: `${r.name}/${r.name}`, images: ["9", 0] } } });
  return r.kind === "image"
    ? { ...load, 4: { class_type: "ModelSamplingAuraFlow", inputs: { shift: 3, model: ["1", 0] } }, 6: { class_type: "ConditioningZeroOut", inputs: { conditioning: ["5", 0] } }, 7: { class_type: "EmptySD3LatentImage", inputs: { width, height, batch_size: 1 } }, ...finish({ steps: 8, cfg: 1, sampler_name: "res_multistep" }) }
    : { ...load, 4: { class_type: "ModelSamplingSD3", inputs: { shift: 8, model: ["1", 0] } }, 6: { class_type: "CLIPTextEncode", inputs: { text: AVOID, clip: ["2", 0] } }, 7: { class_type: "Wan22ImageToVideoLatent", inputs: { width, height, length: framesOf(r), batch_size: 1, vae: ["3", 0] } }, ...finish({ steps: 20, cfg: 5, sampler_name: "uni_pc" }) };
};

const readRequests = async (root: string) => {
  const at = path.join(root, "ai.json");
  if (!existsSync(at)) throw new Error(`write ${at} first: a list of {name, kind: "image" or "video", prompt, seed}`);
  const parsed = Requests.safeParse(JSON.parse(await readFile(at, "utf8")));
  if (!parsed.success) throw new Error(`ai.json is not valid\n${z.prettifyError(parsed.error)}`);
  return parsed.data;
};

const cell = (kind: "markdown" | "code", text: string) => ({ cell_type: kind, metadata: {}, source: text.split(/(?<=\n)/), ...(kind === "code" ? { execution_count: null, outputs: [] } : {}) });

/** Writes a Colab notebook that makes every request not yet in the project's assets. */
export const makeJob = async (root: string, project: string) => {
  const todo = (await readRequests(root)).filter((r) => !existsSync(target(root, r)));
  if (!todo.length) throw new Error("everything in ai.json is already in assets. Add a request, or delete a file to make it again");
  const items = todo.map((r) => ({ name: r.name, kind: r.kind, prompt: r.prompt, seed: r.seed, workflow: workflow(r) }));
  const id = createHash("sha256").update(JSON.stringify(items)).digest("hex").slice(0, 12);
  const models = [...new Set(todo.map((r) => r.kind))].flatMap((k) => MODELS[k].files);
  const gigabytes = models.reduce((sum, [, , gb]) => sum + gb, 0);
  const notebook = {
    nbformat: 4, nbformat_minor: 5,
    metadata: { accelerator: "GPU", colab: { gpuType: "T4", name: `${project}-ai` }, kernelspec: { name: "python3", display_name: "Python 3" } },
    cells: [
      cell("markdown", `# ${project}: ${todo.length} AI ${todo.length === 1 ? "item" : "items"}\n\nMade by the video studio (job ${id}). It installs ComfyUI ${COMFY}, downloads ${gigabytes.toFixed(1)} GB of models into this Colab machine, makes ${todo.map((r) => r.name).join(", ")}, and downloads \`result.zip\`.\n\n1. **Runtime > Change runtime type > T4 GPU**, then Save.\n2. **Runtime > Run all.** Leave the tab open until \`result.zip\` downloads.\n3. On your PC: \`npm run studio -- ai-add ${project} <path to result.zip>\`\n\nIf the download does not start, open the folder icon on the left, then right-click \`result.zip\` > Download.`),
      cell("code", `import shutil\nassert shutil.which("nvidia-smi"), "No GPU here: choose Runtime > Change runtime type > T4 GPU, then Run all again"\n!nvidia-smi --query-gpu=name,memory.total --format=csv,noheader`),
      cell("code", `%cd /content\n!test -d ComfyUI || git clone --quiet --depth 1 --branch ${COMFY} https://github.com/comfyanonymous/ComfyUI.git\n!pip install --quiet -r ComfyUI/requirements.txt`),
      cell("code", models.map(([dir, url]) => `!wget --no-verbose --continue -O ComfyUI/models/${dir}/${file(url)} ${url}`).join("\n")),
      cell("code", `%%writefile job.json\n${JSON.stringify({ id, items }, null, 1)}\n`),
      cell("code", `%%writefile run_job.py\n${await readFile(path.join(import.meta.dirname, "..", "comfy", "run_job.py"), "utf8")}`),
      cell("code", `!python run_job.py job.json result.zip --comfy /content/ComfyUI\nfrom google.colab import files\nfiles.download("result.zip")`),
    ],
  };
  const out = path.join(root, "ai", `${project}-ai.ipynb`);
  await mkdir(path.dirname(out), { recursive: true });
  await writeFile(out, JSON.stringify(notebook, null, 1));
  return { file: out, items: todo, gigabytes };
};

const Manifest = z.object({
  job: z.string(),
  items: z.array(z.object({ name: z.string().regex(/^[\w-]+$/), kind: z.enum(["image", "video"]), prompt: z.string(), seed: z.number(), files: z.array(z.string().regex(/^[\w-]+\/\d{5}\.png$/)).optional(), error: z.string().optional() })),
});

/** Black frames, or a clip that never moves: both are what a failed generation looks like. Same limits as the film's own check. */
const looksWrong = async (at: string, kind: Request["kind"]) => {
  const out = await run("ffmpeg", ["-hide_banner", ...(kind === "image" ? ["-loop", "1", "-t", "0.5"] : []), "-i", at, "-vf", "blackdetect=d=0:pic_th=0.98:pix_th=0.10,freezedetect=n=-60dB:d=0.5", "-f", "null", "-"]);
  if (/black_start/.test(out)) return "it is black, which usually means the GPU ran out of precision";
  const frozen = [...out.matchAll(/freeze_duration: ([\d.]+)/g)].reduce((sum, m) => sum + Number(m[1]), 0);
  const length = Number(await run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", at]));
  return kind === "video" && frozen > length * 0.8 ? `it barely moves (still for ${frozen.toFixed(1)} of ${length.toFixed(1)}s)` : undefined;
};

/** Checks what came back from Colab against ai.json and brings each good item into the project with its record. */
export const addGenerated = async (root: string, zip: string) => {
  const wanted = new Map((await readRequests(root)).map((r) => [r.name, r]));
  const dir = await mkdtemp(path.join(DATA, "tmp", "ai-"));
  const added: string[] = [];
  const problems: string[] = [];
  try {
    // Windows' own tar reads zip files, and refuses paths that would leave the folder.
    await promisify(execFile)(path.join(process.env.SystemRoot ?? "C:\\Windows", "System32", "tar.exe"), ["-xf", zip, "-C", dir], { windowsHide: true });
    const manifest = Manifest.parse(JSON.parse(await readFile(path.join(dir, "manifest.json"), "utf8")));
    for (const item of manifest.items) {
      const want = wanted.get(item.name);
      const fail = (why: string) => problems.push(`${item.name}: ${why}`);
      if (item.error) { fail(`Colab could not make it: ${item.error}`); continue; }
      if (!want || want.kind !== item.kind || want.prompt !== item.prompt || want.seed !== item.seed) { fail("ai.json now asks for something else. Run ai-job again"); continue; }
      const out = target(root, want);
      if (existsSync(out)) { fail(`${path.basename(out)} is already in assets. Delete it first to replace it`); continue; }
      const frames = item.files ?? [];
      if (frames.length !== framesOf(want)) { fail(`${frames.length} frames came back, ${framesOf(want)} were asked for`); continue; }
      const first = path.join(dir, frames[0]);
      const [width, height] = (await run("ffprobe", ["-v", "error", "-show_entries", "stream=width,height", "-of", "csv=p=0", first])).trim().split(",").map(Number);
      if (width !== sizeOf(want)[0] || height !== sizeOf(want)[1]) { fail(`it is ${width}x${height}, not ${sizeOf(want).join("x")}`); continue; }
      let source = first;
      if (want.kind === "video") {
        source = path.join(dir, `${want.name}.mp4`);
        await run("ffmpeg", ["-v", "error", "-y", "-framerate", "24", "-i", path.join(dir, want.name, "%05d.png"), "-c:v", "libx264", "-crf", "10", "-pix_fmt", "yuv420p", source]);
      }
      const wrong = await looksWrong(source, want.kind);
      if (wrong) { fail(wrong); continue; }
      await importMedia(source, out, want.kind, 0, 60);
      await saveRecord(root, { file: path.basename(out), title: want.prompt.slice(0, 120), source: `Generated with ComfyUI ${COMFY} on Google Colab, seed ${want.seed}`, author: MODELS[want.kind].name, licence: "AI-generated; model licensed Apache-2.0", url: MODELS[want.kind].page });
      added.push(out);
    }
  } finally {
    await rm(dir, { recursive: true, force: true, maxRetries: 3 });
  }
  return { added, problems };
};
