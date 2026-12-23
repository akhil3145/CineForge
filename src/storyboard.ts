import { z } from "zod";

// Shared by Remotion and the pipeline: the only place that decides timing.
export const FPS = 30;
export const FORMATS = {
  "16x9": { width: 1920, height: 1080 },
  "9x16": { width: 1080, height: 1920 },
} as const;
export type Format = keyof typeof FORMATS;
/** Longest caption line that fits inside each format's side margins. */
export const CAPTION_CHARS: Record<Format, number> = { "16x9": 46, "9x16": 22 };

const range = z.tuple([z.number(), z.number()]);
const fileName = z.string().regex(/^[\w-]+\.\w+$/, "plain file name only");
const colour = z.string().regex(/^#[0-9a-fA-F]{6}$/);

/** Made on this PC by pipeline/sound.ts. The first group plays once, the second group lasts a whole scene. */
export const ONCE = ["whoosh", "impact", "riser", "tick", "pop", "chime", "shutter"] as const;
export const AMBIENT = ["wind", "waves", "rumble"] as const;

const Effect = z
  .strictObject({
    sound: z.union([z.enum([...ONCE, ...AMBIENT]), fileName]),
    // Seconds from the start of the scene, or a word from its narration. Left out: the middle of the transition in.
    at: z.union([z.number().min(0).max(6), z.string().min(1)]).optional(),
    // Lasts the whole scene instead of playing once. Always on for the ambient sounds.
    fill: z.boolean().optional(),
    gain: z.number().min(-24).max(9).default(0), // dB, on top of the automatic level
  })
  .transform((e) => ({ ...e, fill: e.fill ?? (AMBIENT as readonly string[]).includes(e.sound) }))
  .refine((e) => !(e.fill && e.at !== undefined), "a sound that fills the scene cannot also have a moment");
export type Effect = z.infer<typeof Effect>;

/** Letters and digits only, for comparing words. */
export const plain = (word: string) => word.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, "");

/**
 * The words of a narration as they are read, without the marks for stress (*word*) and pauses (|).
 * Lone punctuation such as a dash stays with the word before it.
 */
export const spokenWords = (narration: string) =>
  narration.replaceAll("*", "").replaceAll("|", " ").split(/\s+/).reduce<string[]>((words, w) => {
    if (plain(w)) words.push(w);
    else if (w && words.length) words[words.length - 1] += ` ${w}`;
    return words;
  }, []);

// The fields Remotion's own Caption type uses, so its caption tools can read them.
const Word = z.strictObject({ text: z.string(), startMs: z.number().min(0), endMs: z.number() });
export type Word = z.infer<typeof Word>;

const base = {
  id: z.string().regex(/^[a-z0-9-]+$/),
  purpose: z.string().min(10),
  // 6 s at most, so no shot sits on screen like a slide.
  durationInFrames: z.number().int().min(30).max(180),
  headline: z.string().min(1).max(60),
  // *word* is stressed, | is a pause and || a longer one.
  narration: z.string().max(120).refine((n) => spokenWords(n).length > 0, "nothing to say").refine((n) => n.split("*").length % 2 === 1, "a * is missing its partner").optional(),
  pace: z.enum(["slow", "normal", "quick"]).optional(), // Left out: chosen from the context.
  // Only with a script: seconds this shot is on screen before its first word. A longer lead shows it during the pause before.
  lead: z.number().min(0).max(4).optional(), // 0.13 when left out
  // Written by the pipeline, counted from the start of the scene.
  words: z.array(Word).optional(),
  effects: z.array(Effect).max(5).optional(),
  transition: z
    .strictObject({
      type: z.enum(["fade", "slide", "wipe"]),
      frames: z.number().int().min(2).max(30),
    })
    .optional(),
};

/** A word from the narration. Whatever carries it appears when that word is spoken. */
const spokenWord = z.string().min(1).optional();
/** These scenes need the height that a third or fourth line of headline would take. */
const shortHeadline = z.string().min(1).max(36);
const Side = z.strictObject({ asset: fileName, label: z.string().min(1).max(22), focus: range.default([0.5, 0.5]) });

const Scene = z.discriminatedUnion("type", [
  z.strictObject({
    ...base,
    type: z.literal("parallax"),
    light: range, // 0 day, 1 dusk, 2 night
    // Height above the horizon, as a share of the frame.
    sun: range.refine((s) => Math.max(...s) <= 0.26, "a sun above 0.26 runs into the headline"),
  }),
  z.strictObject({
    ...base,
    type: z.literal("sunpath"),
    noon: z.string(),
    sunset: z.string(),
  }),
  z.strictObject({
    ...base,
    type: z.literal("chart"),
    note: z.string(),
    unit: z.string().max(4).default("×"),
    bars: z
      .array(
        z.strictObject({ label: z.string(), value: z.number().positive(), colour, at: spokenWord }),
      )
      .min(2)
      .max(5),
  }),
  z.strictObject({
    ...base,
    type: z.literal("map"),
    headline: shortHeadline,
    points: z.array(z.strictObject({ label: z.string().min(1).max(22), lat: z.number().min(-60).max(78), lon: z.number().min(-180).max(180), at: spokenWord })).min(1).max(5),
    route: z.boolean().default(false), // a line through the points, in order
  }),
  z.strictObject({
    ...base,
    type: z.literal("timeline"),
    headline: shortHeadline,
    events: z.array(z.strictObject({ date: z.string().min(1).max(12), label: z.string().min(1).max(26), at: spokenWord })).min(2).max(5),
  }),
  z.strictObject({
    ...base,
    type: z.literal("stat"),
    headline: shortHeadline,
    value: z.number(),
    before: z.string().max(3).default(""), // such as $
    after: z.string().max(8).default(""), // such as % or " km"
    note: z.string().min(1).max(70),
    asset: fileName.optional(),
    // A journey drawn to scale above the number, such as Earth to the Moon: distance centre to centre, diameters, travel time.
    trip: z
      .strictObject({ from: z.string().min(1).max(12), to: z.string().min(1).max(12), km: z.number().positive(), sizes: z.tuple([z.number().positive(), z.number().positive()]), minutes: z.number().positive() })
      .optional(),
  }),
  // When the narration is the quote itself, its words light up as they are spoken and replace the captions.
  z.strictObject({
    ...base,
    type: z.literal("quote"),
    quote: z.string().min(1).max(110),
    by: z.string().min(1).max(40),
    asset: fileName.optional(),
  }),
  z.strictObject({
    ...base,
    type: z.literal("compare"),
    headline: shortHeadline,
    first: Side,
    second: Side,
    at: spokenWord, // when the second picture comes in
  }),
  // A recording or screenshot of a real app, in a window. The headline is the window's title.
  z.strictObject({
    ...base,
    type: z.literal("screen"),
    headline: shortHeadline.optional(),
    asset: fileName,
    focus: range.default([0.5, 0.5]), // the part that matters: kept in view in 9:16, and the camera moves toward it
    zoom: range.default([1, 1.08]),
  }),
  // Logo, name, tagline and fine print. Its words are on screen, so it shows no captions.
  z.strictObject({
    ...base,
    type: z.literal("brand"),
    headline: z.string().min(1).max(24), // the name
    logo: fileName.optional(),
    tagline: z.string().min(1).max(60).optional(),
    url: z.string().min(1).max(50).optional(),
    note: z.string().min(1).max(110).optional(), // fine print
  }),
  // A solar system as a diagram. "still": planets round a Sun that stays put. "wave": Earth's orbit, tilted to
  // the galaxy's disc, stretched into a long wave once the Sun moves on.
  z.strictObject({
    ...base,
    type: z.literal("orbit"),
    headline: base.headline.optional(),
    view: z.enum(["still", "wave"]),
    note: z.string().min(1).max(32).optional(), // still: beside the Sun. wave: on the tilt angle
    at: spokenWord, // still: when the note appears. wave: when the Sun sets off
    tilt: z.number().min(0).max(90).default(60), // wave: degrees between the orbit and the galaxy's disc
    ratio: z.number().min(1).max(100).default(26.5), // wave: how far the Sun moves in one orbit, in orbit widths
    year: z.string().min(1).max(24).optional(), // wave: under the first full orbit
    stretch: z.number().min(1).max(20).default(1), // wave: the height is exaggerated this much once `then` is said
    stretchNote: z.string().min(1).max(20).optional(), // wave: says so
    then: spokenWord,
  }),
  // The Milky Way. "here" and "lap" draw on a top-down picture: where the Sun is, its orbit, one lap round.
  // "edge" draws the disc side-on, with the Sun's slow wave through it. Positions are pixels of the picture.
  z.strictObject({
    ...base,
    type: z.literal("galaxy"),
    headline: base.headline.optional(),
    view: z.enum(["here", "lap", "edge", "inside"]), // inside: what lies within the Sun's orbit lights up
    asset: fileName.optional(),
    size: z.tuple([z.number().positive(), z.number().positive()]).optional(), // the picture's width and height
    centre: range.optional(),
    sun: range.optional(),
    marker: z.string().min(1).max(20).optional(), // here: beside the Sun, such as "You are here"
    label: z.string().min(1).max(46).optional(), // here: the distance. lap: after the count. edge: the Sun's height
    count: z.number().positive().optional(), // lap: counts up to this as the Sun goes round
    note: z.string().min(1).max(30).optional(), // small print, such as "height not to scale"
    at: spokenWord, // here: the marker lands. lap: the lap begins. edge: the wave draws on
    then: spokenWord, // here: the orbit draws on. edge: the Sun arrives
  }),
  // Drawings for the journey through the galaxy, each explained where it is drawn. A view with several stages carries on
  // from one shot to the next.
  z.strictObject({
    ...base,
    type: z.literal("space"),
    headline: base.headline.optional(),
    view: z.enum(["garden", "page", "sun", "dots", "curve", "gaia", "shift", "laps", "clock", "return", "siblings", "adrift"]),
    stage: z.number().int().min(0).max(3).default(0),
    asset: fileName.optional(), // garden: the sky. adrift: the galaxy
    figure: z.boolean().default(true), // garden: someone stands there
    nights: z.number().int().min(1).max(12).default(1), // garden: the sky changes this many times
    note: z.string().min(1).max(44).optional(),
    at: spokenWord,
    then: spokenWord,
  }),
  // Science films in space, tall format first: computed stars and lenses, real pictures, and drawings that explain.
  // A view with several stages carries on from one shot to the next.
  z.strictObject({
    ...base,
    type: z.literal("cosmos"),
    headline: base.headline.optional(),
    view: z.enum(["ages", "archive", "bend", "blocks", "calendar", "cover", "delay", "door", "field", "five", "friends", "grow", "inside", "journal", "kal", "lock", "maker", "merge", "night", "outro", "paths", "photo", "primes", "road", "seven", "split", "stairs", "star", "title", "tower"]),
    stage: z.number().int().min(0).max(6).default(0),
    asset: fileName.optional(), // photo: the real picture
    note: z.string().min(1).max(44).optional(),
    at: spokenWord,
    then: spokenWord,
  }),
  // Stock clips today, AI-generated clips later: both arrive as an asset file.
  z.strictObject({
    ...base,
    type: z.literal("footage"),
    headline: base.headline.optional(),
    label: z.string().min(1).max(34).optional(), // place or date, in the corner
    asset: fileName,
    focus: range, // subject position, 0 to 1, kept in view when cropped to 9:16
    zoom: range.refine(([a, b]) => a !== b, "footage needs camera movement"),
  }),
]);

const Asset = z.strictObject({
  file: fileName,
  title: z.string().optional(),
  source: z.string().min(3),
  author: z.string().min(1),
  licence: z.string().min(2),
  url: z.url().optional(),
});

/** Every picture or clip a scene shows. */
export const sceneAssets = (s: z.infer<typeof Scene>): string[] =>
  s.type === "footage" || s.type === "screen" ? [s.asset] : s.type === "brand" ? (s.logo ? [s.logo] : []) : s.type === "compare" ? [s.first.asset, s.second.asset] : (s.type === "stat" || s.type === "quote" || s.type === "galaxy" || s.type === "space" || s.type === "cosmos") && s.asset ? [s.asset] : [];

/** True when a quote scene speaks its own quote, so the picture already shows every word. */
export const speaksQuote = (s: z.infer<typeof Scene>) => s.type === "quote" && !!s.narration && spokenWords(s.quote).map(plain).join(" ") === spokenWords(s.narration).map(plain).join(" ");

/** A project's look. Left out, a film keeps the studio's own dusk colours. */
const Theme = z.strictObject({ background: colour, glow: colour, text: colour, accent: colour, second: colour, font: z.enum(["Bricolage Grotesque", "Inter"]) });
export const THEME: z.infer<typeof Theme> = { background: "#1b1030", glow: "#6b2c63", text: "#fff1dc", accent: "#ffb347", second: "#ff5a36", font: "Bricolage Grotesque" };

/** Scenes that show their own words, so captions would only repeat them. */
export const hidesCaptions = (s: z.infer<typeof Scene>) => speaksQuote(s) || s.type === "brand";

export const Storyboard = z
  .strictObject({
    title: z.string(),
    theme: Theme.optional(),
    music: fileName.optional(), // Left out: the voice stands alone.
    // Whole paragraphs, each spoken in one go. The scenes then cut across them like shots: each scene's narration is
    // its own run of the words, and together they must be the script. Marks for stress and pauses belong here.
    // `recording`: a finished take of the paragraph in the project's audio folder, used as it is; the voice only finds its word times.
    // `say` is what a Hindi voice reads: the same words in Devanagari, one for one ("दो-हज़ार-पंद्रह" for "2015"), with the marks.
    script: z.array(z.strictObject({ text: z.string().min(1), say: z.string().min(1).optional(), speed: z.number().min(0.7).max(1.3).default(1), recording: fileName.optional(), gap: z.number().min(0).max(4).default(1) })).min(1).optional(),
    // A running total in the corner, such as how far the viewer has travelled since the film began.
    // With `during`, it counts from the first of those scenes, and is only shown (large) in them. `closing` joins it at the very end.
    counter: z.strictObject({ speed: z.number().positive(), unit: z.string().min(1).max(4), label: z.string().min(1).max(44), during: z.array(z.string()).min(1).optional(), closing: z.string().max(60).optional() }).optional(),
    // American voices start with "a", British with "b" and Hindi with "h". A blend gives shares: "hm_omega:0.7+am_fenrir:0.3".
    // "hi_F1" to "hi_F5" and "hi_M1" to "hi_M5" are Supertonic's voices: Hindi that sounds more like talking.
    voice: z
      .strictObject({ name: z.string().regex(/^([abh][fm]_[a-z]+(:0?\.\d+)?)(\+[abh][fm]_[a-z]+:0?\.\d+)*$|^hi_[FM][1-5]$/), speed: z.number().min(0.7).max(1.3), pacing: z.enum(["natural", "even"]).default("natural") })
      .default({ name: "af_heart", speed: 1, pacing: "natural" }),
    assets: z.array(Asset),
    scenes: z.array(Scene).min(1),
  })
  .superRefine(({ scenes, assets, music, script, counter, voice }, ctx) => {
    const fail = (path: (string | number)[], message: string) =>
      ctx.addIssue({ code: "custom", path, message });
    const listed = new Set(assets.map((a) => a.file));
    if (music && !listed.has(music)) fail(["music"], `no licence record for ${music}`);
    for (const id of counter?.during ?? []) if (!scenes.some((s) => s.id === id)) fail(["counter", "during"], `no scene ${id}`);
    if (script) {
      const said = scenes.flatMap((s) => spokenWords(s.narration ?? ""));
      const written = script.flatMap((p) => spokenWords(p.text));
      const at = written.findIndex((w, i) => w !== said[i]);
      if (at >= 0 || said.length !== written.length) fail(["script"], `the scenes leave the script at word ${at < 0 ? written.length : at}: "${written.slice(Math.max(0, at), at + 6).join(" ")}"`);
      for (const [i, { text, say }] of script.entries()) {
        const [shown, spoken] = [spokenWords(text).length, say && spokenWords(say).length];
        if (say && spoken !== shown) fail(["script", i, "say"], `${spoken} words to speak for ${shown} on screen: join words with a hyphen where one stands for several`);
      }
      for (const [i, s] of scenes.entries()) if (!s.narration) fail(["scenes", i], "with a script, every scene needs its share of the words");
    }
    if (voice.name.startsWith("h") && !script?.every((p) => p.say)) fail(["script"], "a Hindi voice needs a script with `say` in Devanagari for every paragraph");
    if (scenes[0].transition) fail(["scenes", 0], "first scene cannot have a transition");
    scenes.forEach((s, i) => {
      const prev = scenes[i - 1];
      if (scenes.findIndex((o) => o.id === s.id) !== i) fail(["scenes", i, "id"], `duplicate id ${s.id}`);
      for (const a of sceneAssets(s)) if (!listed.has(a)) fail(["scenes", i, "asset"], `no licence record for ${a}`);
      // Two different clips, or two different screens, in a row are ordinary editing.
      const clip = (x: typeof s) => (x.type === "footage" || x.type === "screen" ? x.asset : undefined);
      // A drawing that changes its view or moves on a stage is a new shot too.
      const drawing = (x: typeof s) => (x.type === "space" || x.type === "cosmos" ? `${x.view}${x.stage}` : x.type === "galaxy" || x.type === "orbit" ? x.view : undefined);
      if (prev && prev.type === s.type && !(clip(s) && clip(s) !== clip(prev)) && !(drawing(s) && drawing(s) !== drawing(prev))) fail(["scenes", i, "type"], `two ${s.type} scenes in a row`);
      s.effects?.forEach(({ sound }, e) => {
        if (sound.includes(".") && !listed.has(sound)) fail(["scenes", i, "effects", e], `no licence record for ${sound}`);
      });
      const cues = [...(s.effects ?? []).map((e) => e.at), ...(s.type === "map" ? s.points : s.type === "timeline" ? s.events : s.type === "chart" ? s.bars : s.type === "compare" ? [s] : s.type === "orbit" || s.type === "galaxy" || s.type === "space" || s.type === "cosmos" ? [s, { at: s.then }] : []).map((p) => p.at)];
      for (const at of cues) if (typeof at === "string" && !spokenWords(s.narration ?? "").some((w) => plain(w) === plain(at))) fail(["scenes", i], `"${at}" is not a word in the narration`);
      if (s.type === "galaxy" && s.view !== "edge" && !(s.asset && s.size && s.centre && s.sun)) fail(["scenes", i], "a top-down galaxy needs a picture, its size, its centre and the Sun");
      if (s.type === "cosmos" && (s.view === "photo" || s.view === "archive") && !s.asset) fail(["scenes", i], "a real picture needs its asset");
      // Each scene must keep some time to itself between its two transitions.
      const overlap = (s.transition?.frames ?? 0) + (scenes[i + 1]?.transition?.frames ?? 0);
      if (overlap >= s.durationInFrames) fail(["scenes", i], "transitions are longer than the scene");
    });
  });

export type Storyboard = z.infer<typeof Storyboard>;
export type Scene = Storyboard["scenes"][number];
export type SceneOf<T extends Scene["type"]> = Extract<Scene, { type: T }>;

/** Start and end frame of each scene. A transition overlaps the previous scene. */
export const timeline = (scenes: Scene[]) => {
  let cursor = 0;
  return scenes.map((scene) => {
    const start = cursor - (scene.transition?.frames ?? 0);
    cursor = start + scene.durationInFrames;
    return { scene, start, end: cursor };
  });
};

export const totalFrames = (scenes: Scene[]) => timeline(scenes)[scenes.length - 1].end;

export type CaptionPage = { words: Word[]; startMs: number; endMs: number };

/** Splits a scene's words into one-line captions. A sentence never shares a line with the next one. */
export const captionPages = (words: Word[], maxChars: number, sceneMs = Infinity): CaptionPage[] => {
  const sentences: Word[][] = [[]];
  for (const w of words) {
    sentences.at(-1)!.push(w);
    if (/[.?!]$/.test(w.text)) sentences.push([]);
  }
  const lines = sentences.flatMap((sentence) => {
    const length = (ws: Word[]) => ws.map((w) => w.text).join(" ").length;
    // Aim for lines of similar length, so the last one is not a single stray word.
    const target = length(sentence) / Math.ceil(length(sentence) / maxChars);
    const out: Word[][] = [];
    for (const w of sentence) {
      const line = out.at(-1);
      if (!line || length(line) >= target || length([...line, w]) > maxChars) out.push([w]);
      else line.push(w);
    }
    // One short word left over is on screen too briefly to read: it takes the word before it along.
    const [before, last] = out.slice(-2);
    if (last?.length === 1 && before.length > 2 && length([before.at(-1)!, ...last]) <= maxChars) last.unshift(before.pop()!);
    return out;
  });
  return lines.map((line, i) => {
    const next = lines[i + 1]?.[0].startMs;
    const end = line.at(-1)!.endMs;
    // Hold through short gaps so the captions do not flicker, but never past the end of the scene.
    return { words: line, startMs: line[0].startMs, endMs: next !== undefined && next - end < 600 ? next : Math.max(end, Math.min(end + 250, sceneMs)) };
  });
};
