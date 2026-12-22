import { CACHE } from "./paths.ts";
import { existsSync } from "node:fs";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { sceneAssets, type Storyboard } from "../src/storyboard.ts";
import { run } from "./ffmpeg.ts";

export type Kind = "video" | "image";
export type Found = { id: string; kind: Kind; title: string; author: string; licence: string; url: string; thumb: string; media: string; size?: string; seconds?: number };
type Asset = Storyboard["assets"][number];
type Source = { search: (words: string, kind: Kind) => Promise<unknown>; get: (id: string) => Promise<unknown>; read: (reply: never) => Found[]; media: (f: Found) => Promise<string> };

/** Replies come from the internet, so only these hosts are ever read. */
const HOSTS = ["images-api.nasa.gov", "images-assets.nasa.gov", "commons.wikimedia.org", "upload.wikimedia.org", "thumb.wikimedia.org"];
const allowed = (link: string) => {
  const url = new URL(link.replace(/^http:/, "https:"));
  if (url.protocol !== "https:" || !HOSTS.includes(url.hostname)) throw new Error(`refused to load from ${url.hostname}`);
  return url.href;
};

const load = (link: string) => fetch(allowed(link), { headers: { "User-Agent": "video-studio/1.0 (personal video tool)" }, signal: AbortSignal.timeout(30_000) });

/** Free services are often busy for a few seconds, so a refusal is tried again before giving up. */
const json = async (link: string, wait = 6000) => {
  for (let tries = 6; ; tries--) {
    const reply = await load(link);
    const data = reply.ok ? await reply.json() : { error: { info: `answered ${reply.status}` } };
    if (!data.error) return data;
    if (tries === 1 || (reply.status >= 400 && reply.status < 500 && reply.status !== 429)) throw new Error(data.error.info);
    await new Promise((done) => setTimeout(done, wait));
  }
};

const text = (html = "") => html.replace(/<[^>]*>/g, " ").replace(/&(amp|quot|#0?39|lt|gt|nbsp);/g, (_, e) => ({ amp: "&", quot: '"', lt: "<", gt: ">", nbsp: " " })[e as string] ?? "'").replace(/\s+/g, " ").trim();

/**
 * Public domain, CC0 and CC BY only. Share-alike could put the whole film under the same licence,
 * NC and ND limit its use, and "no known restrictions" is not a licence.
 */
export const freeToUse = (licence: string) => /^(public domain|pd\b|cc0|cc[ -]by[ -]\d)/i.test(licence);
/** NASA marks other people's work with the owner's name. */
const notNasa = /©|\(c\)|copyright|courtesy|\b(ESA|JAXA|CSA|SpaceX|Boeing|Getty|Reuters|AFP|Associated Press)\b/i;

type NasaReply = { collection: { items: { data: { nasa_id: string; title: string; description?: string; photographer?: string; secondary_creator?: string; media_type: string; center?: string }[]; links?: { href: string; width?: number; height?: number }[] }[] } };
type CommonsFile = { url: string; descriptionurl: string; thumburl?: string; width: number; height: number; duration?: number; extmetadata: Record<string, { value: string } | undefined>; derivatives?: { src: string; height: number; type: string }[] };
type CommonsReply = { query?: { pages: { pageid: number; title: string; index?: number; videoinfo?: CommonsFile[]; imageinfo?: CommonsFile[] }[] } };

const commons = (query: string, kind: Kind, width = 500) =>
  json(`https://commons.wikimedia.org/w/api.php?action=query&format=json&formatversion=2&${query}&` + (kind === "video" ? "prop=videoinfo&viprop=url%7Csize%7Cextmetadata%7Cderivatives&viurlwidth=500" : `prop=imageinfo&iiprop=url%7Csize%7Cextmetadata&iiurlwidth=${width}`));

/** To add a source: say how to search it, how to fetch one item, and how to read its reply. */
const SOURCES: Record<string, Source> = {
  nasa: {
    search: (words, kind) => json(`https://images-api.nasa.gov/search?media_type=${kind}&page_size=12&q=${encodeURIComponent(words)}`),
    get: (id) => json(`https://images-api.nasa.gov/search?nasa_id=${encodeURIComponent(id)}`),
    read: ({ collection }: NasaReply) =>
      collection.items.filter((i) => i.links?.length && /^(video|image)$/.test(i.data[0].media_type)).map(({ data: [d], links }) => ({
        id: `nasa:${d.nasa_id}`,
        kind: d.media_type as Kind,
        title: text(d.title),
        author: [...new Set(["NASA", d.photographer, d.secondary_creator].map((a) => text(a)).filter(Boolean))].join(" / "),
        licence: notNasa.test([d.title, d.description, d.photographer, d.secondary_creator].join(" ")) ? "names another owner" : "Public domain (NASA media)",
        url: `https://images.nasa.gov/details/${encodeURIComponent(d.nasa_id)}`,
        thumb: links!.find((l) => /~(small|medium|thumb)\.jpg$/.test(l.href))?.href ?? links![0].href,
        media: d.nasa_id,
      })),
    // Search replies hold no video links. The biggest ready-made size comes first: originals can be many gigabytes.
    media: async (f) => {
      const files = ((await json(`https://images-api.nasa.gov/asset/${encodeURIComponent(f.media)}`)) as { collection: { items: { href: string }[] } }).collection.items.map((i) => i.href);
      const sizes = f.kind === "video" ? ["~large.mp4", "~orig.mp4", "~medium.mp4"] : ["~orig.jpg", "~large.jpg", "~orig.png", "~medium.jpg"];
      const best = sizes.flatMap((s) => files.filter((h) => h.endsWith(s)))[0];
      if (!best) throw new Error(`${f.id} has no usable file`);
      return encodeURI(decodeURI(best));
    },
  },
  commons: {
    search: (words, kind) => commons(`generator=search&gsrnamespace=6&gsrlimit=12&gsrsearch=${encodeURIComponent(`filetype:${kind === "video" ? "video" : "bitmap"} ${words}`)}`, kind),
    // The page itself says whether it is a video, so ask for that first.
    get: async (id) => { const video = (await commons(`pageids=${Number(id)}`, "video")) as CommonsReply; return video.query?.pages[0]?.videoinfo?.[0]?.duration ? video : commons(`pageids=${Number(id)}`, "image"); },
    read: ({ query }: CommonsReply) =>
      (query?.pages ?? []).sort((a, b) => (a.index ?? 0) - (b.index ?? 0)).flatMap(({ pageid, title, videoinfo, imageinfo }) => {
        const v = (videoinfo ?? imageinfo)?.[0];
        if (!v) return [];
        const field = (name: string) => text(v.extmetadata[name]?.value);
        const best = (v.derivatives ?? []).filter((d) => /webm/.test(d.type) && d.height <= 1080).sort((a, b) => b.height - a.height)[0];
        return {
          id: `commons:${pageid}`, kind: videoinfo ? "video" : "image", title: title.replace(/^File:|\.\w+$/g, ""),
          author: field("Artist") || "unknown author", licence: field("LicenseShortName"), url: v.descriptionurl, thumb: v.thumburl ?? "",
          media: best?.src ?? v.url, size: `${v.width}x${v.height}`, seconds: v.duration,
        };
      }),
    // Wikimedia asks programs to use its ready-made sizes and refuses downloads of originals.
    media: async (f) => (f.kind === "video" ? f.media : (((await commons(`pageids=${Number(f.id.split(":")[1])}`, "image", 3840)) as CommonsReply).query!.pages[0].imageinfo![0].thumburl ?? f.media)),
  },
};

/** Searches every source at once. One that is down is reported, and the others still count. */
export const findStock = async (words: string, kind: Kind) => {
  const names = Object.keys(SOURCES);
  const replies = await Promise.allSettled(names.map(async (n) => SOURCES[n].read((await SOURCES[n].search(words, kind)) as never)));
  const all = replies.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
  return {
    found: all.filter((f) => freeToUse(f.licence)),
    refused: all.filter((f) => !freeToUse(f.licence)),
    down: replies.flatMap((r, i) => (r.status === "rejected" ? [`${names[i]}: ${(r.reason as Error).message}`] : [])),
  };
};

// One size and one colour format for all: FFmpeg silently drops the earlier pictures of a sheet when either changes.
const TILE = "scale=400:226:force_original_aspect_ratio=decrease,pad=400:226:-1:-1:gray,setsar=1,format=yuvj420p";

/** A picture of all the results, in the order they are listed. */
export const resultSheet = async (found: Found[], output: string) => {
  const dir = path.join(CACHE, "..", "found");
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  await Promise.all(found.map(async (f, i) => {
    const reply = await load(f.thumb).catch(() => null);
    const raw = path.join(dir, `${i}.raw`);
    if (reply?.ok) await writeFile(raw, Buffer.from(await reply.arrayBuffer()));
    const fit = ["-frames:v", "1", "-vf", TILE, path.join(dir, `${String(i).padStart(2, "0")}.jpg`)];
    const grey = ["-v", "error", "-y", "-f", "lavfi", "-i", "color=gray:s=400x226", ...fit];
    await run("ffmpeg", reply?.ok ? ["-v", "error", "-y", "-i", raw, ...fit] : grey).catch(() => run("ffmpeg", grey));
  }));
  await run("ffmpeg", ["-v", "error", "-y", "-i", path.join(dir, "%02d.jpg"), "-frames:v", "1", "-vf", `tile=4x${Math.ceil(found.length / 4)}:padding=8`, output]);
};

/** For a web address: only https, so a hostile file cannot point FFmpeg at files on this PC. */
const web = (input: string) => (input.startsWith("https:") ? ["-protocol_whitelist", "https,tls,tcp", "-user_agent", "video-studio/1.0 (personal video tool)", "-rw_timeout", "30000000"] : []);

/** Twelve moments spread over a video, to find the right part of a long reel without downloading it. */
export const lookInside = async (input: string, output: string) => {
  const info = JSON.parse(await run("ffprobe", ["-v", "error", ...web(input), "-select_streams", "v:0", "-show_entries", "stream=width,height:format=duration", "-of", "json", input]));
  const seconds = Number(info.format.duration);
  const times = Array.from({ length: 12 }, (_, i) => Math.floor((seconds * (i + 0.5)) / 12));
  const dir = path.join(CACHE, "..", "found");
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  const shoot = async (i: number) => {
    const file = path.join(dir, `${String(i).padStart(2, "0")}.jpg`);
    const fit = ["-frames:v", "1", "-vf", TILE, file];
    await run("ffmpeg", ["-v", "error", "-y", ...web(input), "-ss", `${times[i]}`, "-i", input, ...fit]).catch(() => {});
    if (!existsSync(file)) await run("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "color=gray:s=400x226", ...fit]);
  };
  // Four at a time: quick enough, and still polite to a free service.
  for (let i = 0; i < 12; i += 4) await Promise.all([i, i + 1, i + 2, i + 3].map(shoot));
  await run("ffmpeg", ["-v", "error", "-y", "-i", path.join(dir, "%02d.jpg"), "-frames:v", "1", "-vf", "tile=4x3:padding=8", output]);
  return { seconds, times, width: info.streams[0].width as number, height: info.streams[0].height as number };
};

/**
 * Cuts out the wanted part and stores it in the one form the scenes use. Only that part of a web video is downloaded.
 * `crop` removes black borders. It is a choice, because a night sky can look like a border too.
 */
export const importMedia = async (input: string, output: string, kind: Kind, from: number, seconds: number, crop = false) => {
  const part = output.replace(/(\.\w+)$/, ".part$1");
  const ENCODE = ["-c:v", "libx264", "-preset", "veryfast", "-crf", "17", "-g", "30", "-pix_fmt", "yuv420p", "-movflags", "+faststart"];
  // Enough for a full screen in both formats, also after some zoom for pictures.
  const long = kind === "video" ? 1920 : 3840;
  const size = `scale='if(gt(iw,ih),min(iw,${long}),-2)':'if(gt(iw,ih),-2,min(ih,${long}))'`;
  try {
    await run("ffmpeg", kind === "video"
      ? ["-v", "error", "-y", ...web(input), "-ss", `${from}`, "-t", `${seconds}`, "-i", input, "-map", "0:v:0", "-vf", `bwdif=deint=interlaced,${size}:out_range=tv,setsar=1,fps=30`, ...ENCODE, part]
      : ["-v", "error", "-y", ...web(input), "-i", input, "-frames:v", "1", "-vf", size, "-q:v", "2", part]);
    if (crop) {
      // The last line covers the picture area of the whole clip. One percent more goes, because old film has soft edges.
      const seen = (await run("ffmpeg", ["-hide_banner", ...(kind === "image" ? ["-loop", "1", "-t", "0.2"] : []), "-i", part, "-vf", "cropdetect=limit=24:round=2:reset=0:skip=0", "-f", "null", "-"])).match(/crop=\d+:\d+:\d+:\d+/g)?.at(-1);
      const [w, h, x, y] = (seen ?? "").replace("crop=", "").split(":").map(Number);
      if (!(w >= 200 && h >= 200)) throw new Error("no picture area was found. Try without --crop");
      const even = (n: number) => 2 * Math.round(n / 2);
      const whole = `${part}.whole${path.extname(part)}`;
      await rename(part, whole);
      try {
        await run("ffmpeg", ["-v", "error", "-y", "-i", whole, "-vf", `crop=${even(w * 0.98)}:${even(h * 0.98)}:${even(x + w * 0.01)}:${even(y + h * 0.01)}`, ...(kind === "video" ? ENCODE : ["-q:v", "2"]), part]);
      } finally {
        await rm(whole, { force: true });
      }
    }
    const info = await run("ffprobe", ["-v", "error", "-select_streams", "v:0", "-count_packets", "-show_entries", "stream=width,height,nb_read_packets", "-of", "csv=p=0", part]);
    const [width, height, frames] = info.trim().split(",").map(Number);
    if (kind === "video" && !(frames >= 30)) throw new Error(`only ${frames || 0} frames there. Is ${from}s past the end?`);
    await rename(part, output);
    return { width, height, seconds: kind === "video" ? frames / 30 : undefined };
  } catch (e) {
    throw /returned 429/.test((e as Error).message) ? new Error("the source refuses more downloads for now. Try again in ten minutes") : e;
  } finally {
    await rm(part, { force: true });
  }
};

export const readRecords = async (root: string): Promise<Asset[]> => (existsSync(path.join(root, "stock.json")) ? JSON.parse(await readFile(path.join(root, "stock.json"), "utf8")) : []);

/** The current details of one result, with its licence checked again, and the address of its file. */
export const openStock = async (id: string) => {
  const [source, ...rest] = id.split(":");
  if (!Object.hasOwn(SOURCES, source) || !rest.length) throw new Error(`"${id}" is not an id from a search`);
  // NASA also answers with ids that only resemble the one asked for.
  const item = SOURCES[source].read((await SOURCES[source].get(rest.join(":"))) as never).find((f) => f.id === id);
  if (!item) throw new Error(`${id} was not found`);
  if (!freeToUse(item.licence)) throw new Error(`${id} cannot be used: ${item.licence || "no licence given"}`);
  return { item, source, link: allowed(await SOURCES[source].media(item)) };
};

/** Brings one result into the project and records who made it and under which licence. */
export const addStock = async (root: string, id: string, name: string, from: number, seconds: number, crop = false) => {
  if (!/^[\w-]+$/.test(name)) throw new Error("--as needs a plain name, such as launch");
  const { item, source, link } = await openStock(id);
  const file = `${name}.${item.kind === "video" ? "mp4" : "jpg"}`;
  const target = path.join(root, "assets", file);
  if (existsSync(target)) throw new Error(`${file} already exists in this project. Choose another name`);
  await mkdir(path.dirname(target), { recursive: true });
  const made = await importMedia(link, target, item.kind, from, seconds, crop);
  const record: Asset = { file, title: item.title, source: source === "nasa" ? "NASA Image and Video Library" : "Wikimedia Commons", author: item.author, licence: item.licence, url: item.url };
  await saveRecord(root, record);
  return { ...made, record };
};

/** Adds or replaces one file's record in stock.json. */
export const saveRecord = async (root: string, record: Asset) => {
  const records = [...(await readRecords(root)).filter((r) => r.file !== record.file), record];
  await writeFile(path.join(root, "stock.json.part"), JSON.stringify(records, null, 2));
  await rename(path.join(root, "stock.json.part"), path.join(root, "stock.json"));
};

/** The files the film really uses, credited. Own work needs no credit. */
export const credits = (board: Storyboard) => {
  const used = new Set([board.music, ...board.scenes.flatMap((s) => [...sceneAssets(s), ...(s.effects ?? []).map((e) => e.sound)])]);
  return board.assets.filter((a) => used.has(a.file) && a.licence !== "own work").map((a) => [a.title ?? a.file, a.author, a.source, a.licence, a.url].filter(Boolean).join(" | ")).join("\n");
};
