import { DATA } from "./paths.ts";
import { ensureBrowser } from "@remotion/renderer";
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { run } from "./ffmpeg.ts";

/** What to point at: a CSS selector, or "text=..." for the element whose own text is exactly that. */
const target = z.string().min(1);
const Step = z.union([
  z.strictObject({ wait: z.number().int().min(0).max(20000) }), // milliseconds of the finished clip
  z.strictObject({ until: target, timeout: z.number().int().min(100).max(120000).default(30000) }),
  z.strictObject({ click: target, files: z.array(z.string().regex(/^[\w-]+\.\w+$/)).min(1).max(24).optional() }), // files from assets/ for the file picker it opens
  z.strictObject({ hover: target }),
  z.strictObject({ key: z.enum(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Tab", "Enter", "Escape"]), times: z.number().int().min(1).max(50).default(1) }),
  z.strictObject({ scroll: z.number().int(), in: target.optional() }), // pixels down; the page itself unless "in" names a scrolling panel
]);
export const Shot = z.strictObject({
  url: z.string().regex(/^(https?:\/\/(localhost|127\.0\.0\.1)[:/]|data:)/, "only pages on this computer"),
  width: z.number().int().min(320).max(2560).default(1600),
  height: z.number().int().min(320).max(1600).default(900),
  scale: z.number().min(1).max(2).default(1.5), // pixels per CSS pixel: room for the camera to zoom in later
  steps: z.array(Step).min(1),
});
export const Shots = z.record(z.string().regex(/^[\w-]+$/), Shot);

// The page plays this many times slower while it is filmed, and the clip this many times faster:
// At 1600x900 x 1.5 this PC's Chrome sends 5 to 8 pictures a second of a busy page, which become 22 to 34.
const SLOW = 4;

// DevTools replies are plain JSON with no types here; each use reads only the fields it needs.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Reply = any;
type Message = { id?: number; method?: string; params?: Reply; result?: Reply; error?: { message: string }; sessionId?: string };

/** The smallest DevTools client: send a command, wait for an event. */
const connect = async (url: string) => {
  const ws = new WebSocket(url);
  await new Promise((ok, fail) => ((ws.onopen = ok), (ws.onerror = () => fail(new Error("could not reach Chrome")))));
  let next = 0;
  const pending = new Map<number, { ok: (r: Reply) => void; fail: (e: Error) => void }>();
  const listeners = new Set<(m: Message) => void>();
  ws.onmessage = (e) => {
    const m: Message = JSON.parse(String(e.data));
    if (m.id === undefined) return listeners.forEach((l) => l(m));
    const p = pending.get(m.id)!;
    pending.delete(m.id);
    if (m.error) p.fail(new Error(m.error.message));
    else p.ok(m.result);
  };
  const send = (method: string, params: object = {}, sessionId?: string): Promise<Reply> =>
    new Promise((ok, fail) => {
      const id = ++next;
      pending.set(id, { ok, fail });
      ws.send(JSON.stringify({ id, method, params, sessionId }));
    });
  const on = (method: string, then: (params: Reply) => void) => {
    const l = (m: Message) => m.method === method && then(m.params);
    listeners.add(l);
    return () => listeners.delete(l);
  };
  const once = (method: string, ms: number) =>
    new Promise<Reply>((ok, fail) => {
      const timer = setTimeout(() => (off(), fail(new Error(`${method} did not happen within ${ms / 1000}s`))), ms);
      const off = on(method, (p) => (clearTimeout(timer), off(), ok(p)));
    });
  return { send, on, once, close: () => ws.close() };
};

// Runs in the page. A pointer the viewer can follow: headless Chrome draws none of its own.
const POINTER = `(() => {
  const el = document.createElement("div");
  el.innerHTML = '<svg width="30" height="30" viewBox="0 0 24 24"><path d="M4 2l16 11-7 1.5L9.5 21z" fill="#fff" stroke="#111" stroke-width="1.4" stroke-linejoin="round"/></svg>';
  Object.assign(el.style, { position: "fixed", left: 0, top: 0, zIndex: 2147483647, pointerEvents: "none", translate: innerWidth * 0.7 + "px " + innerHeight * 0.8 + "px", filter: "drop-shadow(0 2px 4px rgba(0,0,0,.4))" });
  document.documentElement.append(el);
  let at = [innerWidth * 0.7, innerHeight * 0.8];
  window.__pointer = {
    find(t) {
      if (!t.startsWith("text=")) return document.querySelector(t);
      const want = t.slice(5).trim();
      return [...document.querySelectorAll("body *")].find((e) => e.innerText?.trim() === want && ![...e.children].some((c) => c.innerText?.trim() === want)) ?? null;
    },
    where(t) {
      const e = this.find(t);
      if (!e) return null;
      e.scrollIntoView({ block: "nearest" });
      const r = e.getBoundingClientRect();
      return [r.left + r.width / 2, r.top + r.height / 2];
    },
    move([x, y]) {
      const [x0, y0] = at, ms = (450 + Math.hypot(x - x0, y - y0) * 0.35) * ${SLOW}, t0 = performance.now();
      return new Promise((done) => {
        const tick = (t) => {
          const p = Math.min(1, (t - t0) / ms), e = p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2;
          at = [x0 + (x - x0) * e, y0 + (y - y0) * e];
          el.style.translate = at[0] + "px " + at[1] + "px";
          p < 1 ? requestAnimationFrame(tick) : done();
        };
        requestAnimationFrame(tick);
      });
    },
    scroll(panel, by) {
      const from = panel.scrollTop ?? scrollY, t0 = performance.now(), ms = 900 * ${SLOW};
      return new Promise((done) => {
        const tick = (t) => {
          const p = Math.min(1, (t - t0) / ms), e = 1 - (1 - p) ** 3;
          panel.scrollTo(0, from + by * e);
          p < 1 ? requestAnimationFrame(tick) : done();
        };
        requestAnimationFrame(tick);
      });
    },
    press() {
      el.animate([{ scale: 1 }, { scale: 0.82 }, { scale: 1 }], { duration: 260, easing: "ease-out" });
    },
  };
})()`;

/**
 * Opens a page on this computer in Chrome, follows the steps, and films it in slow motion: frames come as Chrome paints them,
 * and FFmpeg turns them into a steady 30 fps clip at width x height x scale.
 * shortcut: waits on the app's server and its JavaScript timers run at full speed, so they look SLOW times shorter in the clip;
 * fine for showing results, not for showing how long something takes.
 */
export const capture = async (shot: z.infer<typeof Shot>, assets: string, output: string) => {
  const temp = await mkdtemp(path.join(DATA, "tmp", "capture-"));
  const { path: exe } = (await ensureBrowser()) as { path: string };
  // The screencast films the window as Chrome itself draws it, so the pixel density is set here, not emulated.
  const window = [`--window-size=${shot.width},${shot.height}`, `--force-device-scale-factor=${shot.scale}`];
  const chrome = spawn(exe, ["--remote-debugging-port=0", `--user-data-dir=${path.join(temp, "profile")}`, ...window, "--hide-scrollbars", "--mute-audio", "--no-first-run", "about:blank"]);
  try {
    const url = await new Promise<string>((ok, fail) => {
      let said = "";
      chrome.stderr.on("data", (d) => {
        said += d;
        const m = said.match(/DevTools listening on (ws:\S+)/);
        if (m) ok(m[1]);
      });
      chrome.on("exit", () => fail(new Error(`Chrome stopped: ${said.slice(-300)}`)));
    });
    const cdp = await connect(url);
    await cdp.send("Browser.setDownloadBehavior", { behavior: "deny" }); // an export button must not write files anywhere
    const { targetId } = await cdp.send("Target.createTarget", { url: "about:blank" });
    const { sessionId } = await cdp.send("Target.attachToTarget", { targetId, flatten: true });
    const send = (method: string, params: object = {}) => cdp.send(method, params, sessionId);
    const page = async (js: string) => {
      const { result, exceptionDetails } = await send("Runtime.evaluate", { expression: js, awaitPromise: true, returnByValue: true });
      if (exceptionDetails) throw new Error(`in the page: ${exceptionDetails.exception?.description ?? exceptionDetails.text}`);
      return result.value;
    };
    await send("Page.enable");
    const loaded = cdp.once("Page.loadEventFired", 60000);
    await send("Page.navigate", { url: shot.url });
    await loaded;
    await page(POINTER);
    const size = await page("[innerWidth, innerHeight, devicePixelRatio]");
    if (`${size}` !== `${[shot.width, shot.height, shot.scale]}`) throw new Error(`Chrome opened the page at ${size}, not ${[shot.width, shot.height, shot.scale]}`);
    // CSS animations and transitions follow this clock; the pointer, scrolls and waits are slowed to match.
    await send("Animation.enable");
    await send("Animation.setPlaybackRate", { playbackRate: 1 / SLOW });

    const frames: { file: string; time: number }[] = [];
    cdp.on("Page.screencastFrame", ({ data, metadata, sessionId: frameId }) => {
      const file = `f${String(frames.length).padStart(5, "0")}.jpg`;
      frames.push({ file, time: metadata.timestamp });
      void writeFile(path.join(temp, file), Buffer.from(data, "base64"));
      void send("Page.screencastFrameAck", { sessionId: frameId });
    });
    await send("Page.startScreencast", { format: "jpeg", quality: 90, maxWidth: Math.round(shot.width * shot.scale), maxHeight: Math.round(shot.height * shot.scale) });

    const where = async (t: string) => {
      const at = await page(`__pointer.where(${JSON.stringify(t)})`);
      if (!at) throw new Error(`nothing on the page matches ${t}`);
      return at as [number, number];
    };
    for (const step of shot.steps) {
      if ("wait" in step) await new Promise((r) => setTimeout(r, step.wait * SLOW));
      else if ("until" in step) {
        const end = Date.now() + step.timeout;
        while (!(await page(`!!__pointer.find(${JSON.stringify(step.until)})`))) {
          if (Date.now() > end) throw new Error(`${step.until} did not appear within ${step.timeout / 1000}s`);
          await new Promise((r) => setTimeout(r, 100));
        }
      } else if ("hover" in step) await page(`__pointer.move(${JSON.stringify(await where(step.hover))})`);
      else if ("click" in step) {
        const [x, y] = await where(step.click);
        await page(`__pointer.move([${x}, ${y}])`);
        if (step.files) await send("Page.setInterceptFileChooserDialog", { enabled: true });
        const chooser = step.files ? cdp.once("Page.fileChooserOpened", 10000) : undefined;
        await send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
        await page("__pointer.press()");
        await send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", clickCount: 1 });
        await send("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", clickCount: 1 });
        if (chooser) await send("DOM.setFileInputFiles", { files: step.files!.map((f) => path.join(assets, f)), backendNodeId: (await chooser).backendNodeId });
      } else if ("key" in step) {
        for (let i = 0; i < step.times; i++) {
          await send("Input.dispatchKeyEvent", { type: "keyDown", key: step.key, code: step.key, windowsVirtualKeyCode: KEYS[step.key] });
          await send("Input.dispatchKeyEvent", { type: "keyUp", key: step.key, code: step.key, windowsVirtualKeyCode: KEYS[step.key] });
          await new Promise((r) => setTimeout(r, 120 * SLOW));
        }
      } else {
        await page(`__pointer.scroll(${step.in ? `__pointer.find(${JSON.stringify(step.in)})` : "window"}, ${step.scroll})`);
      }
    }
    await send("Page.stopScreencast");
    const end = Date.now() / 1000;
    await new Promise((r) => setTimeout(r, 300)); // the last frames are still being written
    if (frames.length < 2) throw new Error("Chrome sent no pictures of the page");

    // Each frame lasts until the next one arrives, the last until the steps ended, all played SLOW times faster.
    const list = frames.map((f, i) => `file '${f.file}'\nduration ${(((frames[i + 1]?.time ?? end) - f.time) / SLOW).toFixed(4)}`);
    await writeFile(path.join(temp, "list.txt"), `${list.join("\n")}\nfile '${frames.at(-1)!.file}'\n`);
    await run("ffmpeg", ["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", path.join(temp, "list.txt"), "-vf", "fps=30,scale=trunc(iw/2)*2:trunc(ih/2)*2,format=yuv420p", "-c:v", "libx264", "-crf", "15", "-preset", "medium", "-movflags", "+faststart", `${output}.part.mp4`]);
    await rm(output, { force: true });
    await rename(`${output}.part.mp4`, output);
    cdp.close();
    return { frames: frames.length, seconds: (end - frames[0].time) / SLOW };
  } finally {
    chrome.kill();
    await new Promise((r) => setTimeout(r, 500)); // Windows keeps the profile locked until Chrome has gone
    await rm(temp, { recursive: true, force: true, maxRetries: 5 });
  }
};

const KEYS: Record<string, number> = { ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, Tab: 9, Enter: 13, Escape: 27 };

/** studio capture <project> <name>: films one shot from the project's capture.json into assets/<name>.mp4. */
export const captureShot = async (root: string, name: string) => {
  const shots = Shots.parse(JSON.parse(await readFile(path.join(root, "capture.json"), "utf8")));
  if (!shots[name]) throw new Error(`capture.json has no shot called ${name}; it has ${Object.keys(shots).join(", ")}`);
  const output = path.join(root, "assets", `${name}.mp4`);
  return { output, ...(await capture(shots[name], path.join(root, "assets"), output)) };
};
