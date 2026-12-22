import { closeSync, openSync, readFileSync, rmSync, writeSync } from "node:fs";
import { readdir, rm } from "node:fs/promises";
import path from "node:path";

type Holder = { pid: number; what: string; since: string };

const alive = (pid: number) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === "EPERM";
  }
};

/**
 * One heavy run at a time: this PC has memory for one render, not two.
 * Returns the run that held the lock and stopped without letting go of it (a crash, a closed window), if there was one.
 * shortcut: a dead run's process id could in theory be reused by another program; the refusal then names the lock file to delete.
 */
export const takeLock = (file: string, what: string): Holder | undefined => {
  let stale: Holder | undefined;
  for (;;) {
    try {
      const fd = openSync(file, "wx");
      writeSync(fd, JSON.stringify({ pid: process.pid, what, since: new Date().toISOString() } satisfies Holder));
      closeSync(fd);
      break;
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
      let holder: Holder;
      try {
        holder = JSON.parse(readFileSync(file, "utf8"));
      } catch {
        holder = { pid: 0, what: "an unknown run", since: "" }; // stopped while it was writing the lock itself
      }
      if (holder.pid && alive(holder.pid)) throw new Error(`another studio run is going: ${holder.what} (process ${holder.pid}, since ${holder.since}). Wait for it, or if nothing is running, delete ${file}`);
      stale = holder;
      rmSync(file, { force: true });
    }
  }
  const release = () => {
    try {
      if (JSON.parse(readFileSync(file, "utf8")).pid === process.pid) rmSync(file, { force: true });
    } catch {
      // already gone
    }
  };
  process.on("exit", release);
  // Ctrl+C would otherwise end the process without the exit handlers.
  for (const signal of ["SIGINT", "SIGTERM", "SIGBREAK"] as const) process.once(signal, () => process.exit(130));
  return stale;
};

// Made by Remotion, its browser and the capture tool, and never needed once their run is over.
const LEFTOVERS = /^(remotion-webpack-bundle-|remotion-v[\d.]+-assets|react-motion-render|puppeteer_dev_chrome_profile-|capture-)/;

/** Removes what earlier runs left in the studio's own temp and segment folders. Only safe while holding the lock. */
export const tidy = async (temp: string, segments: string) => {
  const gone: string[] = [];
  const clear = async (dir: string, match: RegExp) => {
    for (const name of await readdir(dir).catch(() => [] as string[])) {
      if (!match.test(name)) continue;
      await rm(path.join(dir, name), { recursive: true, force: true, maxRetries: 3 });
      gone.push(name);
    }
  };
  await clear(temp, LEFTOVERS);
  // Half-written segments, and the lists used to join them.
  await clear(segments, /\.partial\.ts$|^(16x9|9x16)-\d+\.txt$/);
  return gone;
};
