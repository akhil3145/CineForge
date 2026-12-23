# Video studio

Local, free video production on a small Windows 11 PC (2 cores, 8 GB RAM, no NVIDIA GPU).
Only source code and `node_modules` live here. Everything generated or downloaded goes to `D:\video-studio-data`:

- `projects\<name>\`: storyboard, assets and finished videos
- `cache\`: rendered segments, npm and uv downloads. Safe to delete
- `tmp\`: temporary render files. Safe to delete when nothing is rendering
- `models\`: downloaded AI models
- `studio-renders\`: anything rendered with the preview's Render button. These skip the quality checks

`out` and `node_modules\.cache` look like folders in this repo but are links to D:. `npm run studio` recreates them if they are missing.

`pipeline/paths.ts` sets these locations and must be the first import of anything that starts a tool. When running uv or a model download by hand, set `UV_CACHE_DIR` and `HF_HOME` to the same folders first.

## Commands

- `npm run studio -- check <project>`: everything that can be checked before rendering. Speaks the script, listens back to it and builds the captions
- `npm run studio -- stills <project>`: one frame per scene in both formats. Get these approved before a full render
- `npm run studio -- preview <project>`: Remotion Studio in the browser
- `npm run studio -- render <project> [--format 16x9|9x16] [--draft]`: also writes `output\credits.txt` and the three sound stems to `audio\`
- `npm run studio -- find <project> "<words>" [--images]`: searches NASA and Wikimedia Commons, shows the results in `output\found.jpg`
- `npm run studio -- look <project> <id>`: frames through a whole clip in `output\look.jpg`, to choose `--from`
- `npm run studio -- add <project> <id> --as <name> [--from s] [--seconds n] [--crop]`: downloads only the part needed and records its licence in the project's `stock.json`
- `npm run studio -- capture <project> <shot>`: films a web app running on this PC from the steps in the project's `capture.json`, into `assets\<shot>.mp4`
- `npm run studio -- ai-job <project>`: writes `ai\<project>-ai.ipynb` from the project's `ai.json`, for the user to run on a free Colab T4 (Runtime > Run all). Only requests not yet in `assets` are included
- `npm run studio -- ai-add <project> <result.zip>`: checks what Colab returned against `ai.json` (frame count, size, black or still) and imports each good item with its record
- `npm run studio -- pack <project>`: after a render, writes the subtitles (`.srt`), manifests, script, storyboard, clean voice and, from `cover.json`, the cover picture
- `uv run --script pipeline/score.py <out.wav> <seconds> <second of the reveal> [seed]`: composes original music for a film
- `npm test`, `npm run lint`

## How it fits together

- `src/storyboard.ts` holds the storyboard schema and all timing, in whole frames at 30 fps. Remotion and the pipeline both use it. Do not compute timing anywhere else.
- `src/scenes/` has one component per scene type. Every scene uses `useLayout()` and is laid out for both formats, never cropped from one to the other.
- `pipeline/voice.ts` turns each scene's `narration` into speech, scene length and captions. `speak.py` (Kokoro) and `listen.py` (Faster Whisper) each run in their own locked environment through `uv run --script`. To swap either one, keep its input and output the same.
- `pipeline/sound.ts` makes the built-in effects, places them and ducks the music. `pipeline/stock.ts` searches and imports stock.
- `pipeline/render.ts` renders one cached segment per scene, then joins them without re-encoding.
- `pipeline/ai.ts` and `comfy/run_job.py`: AI pictures (Z-Image-Turbo) and clips (Wan 2.2 TI2V 5B, up to 5 s), both Apache-2.0, made by ComfyUI inside Colab with partner (paid) nodes off. Workflows copy ComfyUI's own templates; models never come to this PC. `ai.json` is a list of `{name, kind: "image"|"video", prompt, seed, size?: [w, h] in steps of 32, seconds?}`. Never present AI pictures as real footage of a real event, place or person; credits name the model.
- `pipeline/capture.ts` films an app with the Chrome that Remotion installed, through the DevTools protocol. No extra package.
- `pipeline/lock.ts`: `check`, `stills`, `preview`, `render` and `capture` hold `D:\video-studio-data\studio.lock`, so only one heavy run goes at a time. A run that was stopped (crash, closed window, Ctrl+C) leaves the lock behind; the next run says so, removes what it left in `tmp` and the segment cache, and keeps its finished scenes. To resume a stopped render, run the same command again.
- `pipeline/checks.ts` measures the finished file. A video that fails is saved as `REJECTED-*`. Fix the cause, do not loosen the check.
- The parts connect through files only. External AI video plugs in as an asset file plus its record in `storyboard.json`, shown by the `footage` scene.

## Narration

- Give a scene `narration` and leave out `durationInFrames`. The voice decides the length. One line lasts at most 5 seconds, about 13 words.
- The script supplies the caption spelling and Whisper supplies only the times. Never give Whisper the script: it must hear the audio on its own, or the check proves nothing.
- Numbers, years, decimals and clock times ("384,400", "1969", "21.5", "9:32") can be written in digits. Write other symbols as words.
- `*word*` stresses a word (said about 40% longer). `|` is a pause of 0.35 s, `||` a longer one. Sentence ends, questions and `...` already get their own pause. The marks never reach captions.
- Pace comes from the context: the opening, closing, quote, number and short lines are slower, long lines a little quicker. A scene's `pace` (slow, normal, quick) overrules it; `"pacing": "even"` in `voice` turns it off.
- A line ending in a question or `...` gets a longer breath before the next scene; a line ending without a full stop runs straight on.
- Voices: Kokoro names starting with `a` (American), `b` (British) or `h` (Hindi). Blends work too: `hm_psi:0.7+am_puck:0.3`.
- Hindi that sounds like talking: `hi_F1` to `hi_F5` and `hi_M1` to `hi_M5` (Supertonic 3, `pipeline/talk.py`). It has no word times and no `*stress*`, so Kokoro says the same words first and the two are lined up. Its model lives in `models\supertonic`, from `Supertone/supertonic-3` on Hugging Face (0.4 GB: `onnx`, `voice_styles`). A finished recording can be used instead: put the WAV (24 kHz, mono, 16 bit) in the project's `audio` folder and name it in the paragraph's `recording`; it is not changed, only its word times are found.
- Hinglish: a Hindi voice needs a `script` where every paragraph has `text` in Roman letters for the captions and `say` in Devanagari for the voice, one word for one word. A hyphen joins several spoken words into one (`दो-हज़ार-पंद्रह` for `2015`). Word times come from Kokoro itself, not from listening. The listening model still checks what was said, but it is weaker in Hindi, so words are compared by their consonants and one in five may differ.
- `speak.py` opens the model so it takes one speed per sound, which is how stress works. Kokoro itself has no stress control.
- After changing dependencies in a `.py` helper, run `uv lock --script` on it. That header must be plain TOML, with no comments added.
- Models, if they ever need downloading again: Kokoro's two files from the `model-files-v1.0` release of `thewh1teagle/kokoro-onnx` into `models\kokoro`, and `small.en` through `faster_whisper.download_model` into `models\whisper-small.en` (English) and `small` into `models\whisper-small` (Hindi).

## Scenes, sound and stock

- Documentary scenes: `map` (places and a route), `timeline`, `stat` (a counting number), `quote` (lights up word by word when the narration is the quote), `compare` (two pictures side by side or stacked). `footage` takes an optional `label` for a place or date. An `at` word makes a point, event or picture arrive as that word is spoken.
- Product scenes: `screen` (a recording or screenshot of a real app in a floating window; `focus` is the part that matters, kept in view in 9:16) and `brand` (logo, name, tagline, link and fine print; it shows no captions). Screens in a row share one window and change what is inside it.
- Science films in space: `cosmos`, with one drawing per `view` in `src/scenes/cosmos`. Some are WebGL shaders (`Shader` in `parts.tsx`), computed for each pixel; a new one that is slow to start gets a `Shader` of its own. How to make a whole film of this kind: the `cosmos-film` skill.
- A storyboard's `theme` sets the background, glow, text and two accent colours, and the font (Bricolage Grotesque or Inter). Left out, a film keeps the studio's dusk colours. Scenes take colours from `kit.tsx` (`INK`, `CREAM`, `AMBER`, `EMBER`, `GLOW`, `tint()`), never as hex values.
- `capture.json` maps shot names to `{ url, width, height, scale, steps }`. Steps: `wait` (ms of the clip), `until` (a selector appears), `click` (with `files` to answer the file picker it opens), `hover`, `key`, `scroll`. Targets are CSS selectors or `text=...`. Only pages on this PC. The page plays 4 times slower while it is filmed, for smooth 30 fps, so waits on its server look 4 times shorter. A drawn pointer shows the clicks: headless Chrome has none.
- Never show made-up UI, results or numbers for a real product. Use its own recordings and screenshots, and give a benchmark figure its source in fine print.
- `effects` on a scene: built-in sounds made on this PC (one-off: whoosh, impact, riser, tick, pop, chime, shutter; scene-long with `fill`: wind, waves, rumble), or a licensed file. `at` is seconds or a word.
- Levels before the final gain: voice -23 LUFS; music -41 under speech, -29 in the open, -20 with no narration at all; one-off effects peak at -14 dB; scene-long effects -38 LUFS. The mix then gets one fixed gain to -14 LUFS and a -2 dB true-peak limiter. Never use `loudnorm` here: its dynamic mode undoes the ducking.
- Stock comes only from keyless sources (NASA, Wikimedia Commons), and only Public domain, CC0 or CC BY. Share-alike, non-commercial, no-derivatives and NASA items marked as someone else's are refused. Credit NASA as the source; NASA logos are not public domain and must not suggest endorsement.
- To add a source, add one entry to `SOURCES` in `pipeline/stock.ts` with `search`, `get` and `media`. Pexels and Pixabay need a free account key, so they are not included.

## Rules

- Not a slideshow: every scene has a purpose, continuous movement, at most 6 seconds, and a different type from the scene before it (two different clips, or two different screens, in a row are fine).
- Every asset needs its source, author and licence recorded. Unknown licence means it is not used.
- Free and local tools only. Ask before using a paid API or downloading a large model.
- Do not install ComfyUI or DaVinci Resolve on this PC.
- Render one format at a time. There is not enough memory for two.

## Where the Remotion skills do not apply here

- Captions: the skill suggests `@remotion/whisper-webgpu`, which needs a strong GPU. Use Faster Whisper on the CPU and write the same `Caption` JSON.
- Sound effects: the skill lists brand and meme sounds. Use the built-in sounds or files with a recorded licence.
- Licensing: this is personal use under Remotion's free individual licence. Never start a purchase.
- The skills can describe newer features than the installed Remotion version. The installed version wins.
