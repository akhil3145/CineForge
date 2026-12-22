import "./paths.ts";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const exec = promisify(execFile);

/** Runs a tool and returns everything it printed. FFmpeg reports its measurements on stderr. */
export const run = async (tool: "ffmpeg" | "ffprobe", args: string[]) => {
  try {
    const { stdout, stderr } = await exec(tool, args, { maxBuffer: 64 * 2 ** 20, windowsHide: true });
    return stdout + stderr;
  } catch (e) {
    const { stderr, message } = e as { stderr?: string; message: string };
    throw new Error(`${tool} failed: ${(stderr || message).trim().slice(-600)}`);
  }
};
