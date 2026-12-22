import { mkdirSync } from "node:fs";
import path from "node:path";

/** Everything the project generates or downloads goes here. Only source and node_modules stay in the repo. */
export const DATA = process.env.STUDIO_DATA ?? "D:\\video-studio-data";
export const CACHE = path.join(DATA, "cache", "segments");

const temp = path.join(DATA, "tmp");
mkdirSync(temp, { recursive: true });
// Import this file before any library: Remotion, Chrome, FFmpeg and Python all follow these,
// and only for programs started by this project.
Object.assign(process.env, {
  TEMP: temp,
  TMP: temp,
  HF_HOME: path.join(DATA, "models", "huggingface"),
  UV_CACHE_DIR: path.join(DATA, "cache", "uv"),
});
