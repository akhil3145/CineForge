<p align="center">
  <img src="docs/brand/banner.svg" alt="CineForge: storyboard in, checked films out" width="100%">
</p>

<p align="center">
  <b>A modular, AI-assisted video-production pipeline.</b><br>
  Write a storyboard. Get narrated, captioned, sound-designed films in 16:9 and 9:16, measured before they are saved.
</p>

<p align="center">
  <a href="#installation-on-windows"><b>Install</b></a> &nbsp;·&nbsp;
  <a href="#commands"><b>Commands</b></a> &nbsp;·&nbsp;
  <a href="#scene-gallery"><b>Scenes</b></a> &nbsp;·&nbsp;
  <a href="#production-workflow"><b>Workflow</b></a> &nbsp;·&nbsp;
  <a href="#ai-generation-workflow"><b>AI on Colab</b></a> &nbsp;·&nbsp;
  <a href="#licensing-and-credits"><b>Licensing</b></a>
</p>

<table align="center">
  <tr>
    <td align="center" width="150"><h3>2</h3><sub>output formats,<br>each laid out natively</sub></td>
    <td align="center" width="150"><h3>11</h3><sub>scene types,<br>composed in code</sub></td>
    <td align="center" width="150"><h3>10</h3><sub>built-in sound effects,<br>made on the PC</sub></td>
    <td align="center" width="150"><h3>5</h3><sub>development phases<br>implemented</sub></td>
    <td align="center" width="150"><h3>0</h3><sub>paid APIs</sub></td>
  </tr>
</table>

```text
 storyboard.json ─▶ voice ─▶ captions ─▶ scenes ─▶ sound ─▶ join ─▶ checks ─▶ 16x9.mp4 · 9x16.mp4
                    Kokoro    Whisper    Remotion   ducking   FFmpeg   loudness,   + report
                                                    −14 LUFS           black, sync + credits
```

CineForge turns a written storyboard (scenes, narration, assets and a few settings) into finished 1920×1080 and 1080×1920 videos. It speaks the narration, aligns word-level captions to what was actually spoken, composes every scene in code with [Remotion](https://www.remotion.dev), mixes voice, music and sound effects, encodes with [FFmpeg](https://ffmpeg.org) and then measures the result. A video that fails a check is never saved under its final name.

It is built for repeatable educational, documentary and explainer videos, and for short product films built from real app recordings. It is **not** a drag-and-drop editor and does not replace one: there is no timeline to drag clips around on. You describe the film in a file, and the pipeline does the same work the same way every time.

## Scene gallery

Real frames from films rendered with CineForge. Every scene is a React component that lays itself out for both formats.

<table>
  <tr>
    <td width="25%"><img src="docs/images/scenes/liftoff.jpg" alt="Footage scene: Apollo 11 launch with a place label and a caption"><br><b><code>footage</code></b><br><sub>Clips and pictures with camera moves and labels</sub></td>
    <td width="25%"><img src="docs/images/scenes/stat.jpg" alt="Stat scene: How far is the Moon? 384,400 km"><br><b><code>stat</code></b><br><sub>A number that counts up to its value</sub></td>
    <td width="25%"><img src="docs/images/scenes/chart.jpg" alt="Chart scene: Statue of Liberty and Saturn V rocket heights as bars"><br><b><code>chart</code></b><br><sub>Animated bars, 2 to 5 of them</sub></td>
    <td width="25%"><img src="docs/images/scenes/timeline.jpg" alt="Timeline scene: July 16 liftoff, July 20 landing, July 24 splashdown"><br><b><code>timeline</code></b><br><sub>Dated events drawn along a line</sub></td>
  </tr>
  <tr>
    <td><img src="docs/images/scenes/map.jpg" alt="Map scene: a route from Cape Kennedy to the Pacific splashdown"><br><b><code>map</code></b><br><sub>Points and routes that arrive on a spoken word</sub></td>
    <td><img src="docs/images/scenes/quote.jpg" alt="Quote scene: That's one small step for man, one giant leap for mankind"><br><b><code>quote</code></b><br><sub>Lights up word by word when narrated</sub></td>
    <td><img src="docs/images/scenes/parallax.jpg" alt="Parallax scene: a drawn landscape at sunset"><br><b><code>parallax</code></b><br><sub>A drawn landscape whose light moves</sub></td>
    <td><img src="docs/images/scenes/sunpath.jpg" alt="Sunpath scene: sunlight's path through the atmosphere at noon and at sunset"><br><b><code>sunpath</code></b><br><sub>Sunlight's path at noon and at sunset</sub></td>
  </tr>
</table>

<sub>Also available: <code>compare</code>, <code>screen</code> and <code>brand</code>. Apollo frames use NASA and Wikimedia Commons public-domain footage; the sunset frames are drawn entirely by CineForge.</sub>

### A whole film at a glance

<p align="center">
  <img src="docs/images/moon-landing-16x9.jpg" alt="One frame from each of the twelve scenes of a narrated Apollo 11 film made with CineForge: footage with place labels and captions, a counting statistic, a bar chart, a timeline, a side-by-side comparison, a quote and a route map" width="900">
  <br>
  <sub>Contact sheet of a 57-second narrated film made with CineForge (one frame per scene). Footage: NASA and Wikimedia Commons, public domain.</sub>
</p>

---

## Contents

- [Scene gallery](#scene-gallery)
- [Why it exists](#why-it-exists)
- [What CineForge does](#what-cineforge-does)
- [What it creates, and who it is for](#what-it-creates-and-who-it-is-for)
- [Features](#features)
- [Development phases](#development-phases)
- [Architecture](#architecture)
- [Production workflow](#production-workflow)
- [AI generation workflow](#ai-generation-workflow)
- [Technology stack](#technology-stack)
- [Repository layout](#repository-layout)
- [Requirements](#requirements)
- [Installation on Windows](#installation-on-windows)
- [Configuration](#configuration)
- [Commands](#commands)
- [Testing and validation](#testing-and-validation)
- [Demonstration: AI footage in the sunset film](#demonstration-ai-footage-in-the-sunset-film)
- [Output formats](#output-formats)
- [Roadmap](#roadmap)
- [Known limitations](#known-limitations)
- [Licensing and credits](#licensing-and-credits)
- [Contributing](#contributing)

---

## Why it exists

Making a short explainer by hand means the same chores every time: recording or generating a voice, timing captions, finding footage with a usable licence, keeping music out of the way of speech, exporting twice for two aspect ratios, and checking nothing went black or silent. CineForge automates those chores and makes them checkable:

- **Programmatic scenes.** Every scene type is a React component laid out for both formats. A storyboard says what to show; the component decides how it moves.
- **Narration decides timing.** Each scene lasts as long as its spoken line plus a breath, so picture and sound cannot drift apart.
- **Everything is verified.** Speech is transcribed back and compared with the script; captions, loudness, frame count, black and frozen frames are measured on the finished file.
- **Repeatable and resumable.** Scenes render as cached segments. Changing one scene re-renders only that scene, and a crashed render resumes where it stopped.
- **Licences travel with assets.** Every file needs a recorded source, author and licence before it can be used, and the credits are written from those records.

The pipeline was developed and tested on a modest Windows 11 laptop (dual-core Intel i3, 8 GB RAM, integrated graphics). Heavy AI generation therefore runs on a free Google Colab GPU, never locally.

## What CineForge does

1. Reads a project's `storyboard.json` and validates it against a strict schema (`src/storyboard.ts`).
2. Speaks each scene's narration with Kokoro on the CPU, then transcribes it with Faster Whisper to get word timings and to prove every word was said.
3. Sets each scene's length from its speech, and builds captions from the script's spelling with Whisper's timing.
4. Builds the soundtrack: voice, built-in or licensed sound effects, and music ducked under speech, mastered to −14 LUFS.
5. Renders each scene as its own cached segment with Remotion, then joins the segments frame-exactly without re-encoding.
6. Checks the finished file and writes a report, the credits and the final MP4 for each format.

Around that core, it can search and import public-domain and CC BY stock from NASA and Wikimedia Commons, film a web app running on your PC, and generate AI pictures and clips on Google Colab through ComfyUI.

## What it creates, and who it is for

For each project, CineForge produces:

| Output | Where | Notes |
|---|---|---|
| Landscape film | `output/16x9.mp4` | 1920×1080, 30 fps, H.264, AAC |
| Portrait film | `output/9x16.mp4` | 1080×1920, laid out for portrait, not cropped from landscape |
| Draft renders | `output/16x9-draft.mp4`, `output/9x16-draft.mp4` | Half resolution, with `--draft` |
| Rejected renders | `output/REJECTED-16x9.mp4` and so on | Kept for inspection when a check fails |
| Quality report | `output/report-16x9.json`, `output/report-9x16.json` | Every check, plus render time per scene |
| Credits | `output/credits.txt` | Generated from the asset records |
| Contact sheets | `output/storyboard-16x9.jpg`, `output/storyboard-9x16.jpg` | One frame per scene, for approval before rendering |
| Sound stems | `audio/voice.wav`, `audio/music.wav`, `audio/effects.wav` | Narration, ducked music and effects |

It suits people who make many short, structured videos and want them consistent: educators and science communicators, documentary-style explainer channels, developers producing product walkthroughs from real app recordings, and anyone who prefers describing a film in text and reviewing the result over editing by hand.

## Features

| Area | What is implemented |
|---|---|
| Composition | Remotion 4 compositions `film-16x9` and `film-9x16`; 11 scene types; transitions (fade, slide, wipe); per-project colour and font theme |
| Narration | Kokoro (int8 ONNX) on CPU; American and British English voices; `*stress*`, `\|` and `\|\|` pause marks; pace chosen from context or set per scene |
| Captions | Faster Whisper `small.en` word timings; script spelling; one-line pages sized per format; hidden on scenes that already show their words |
| Sound | 10 built-in effects made on the PC (whoosh, impact, riser, tick, pop, chime, shutter; wind, waves, rumble); licensed effect files; music ducking; one fixed gain to −14 LUFS with a −2 dBTP limiter |
| Stock | Search, preview and import from NASA Image and Video Library and Wikimedia Commons; only public domain, CC0 and CC BY accepted; automatic credits |
| App capture | Films a local web app through the Chrome DevTools protocol in slow motion for smooth 30 fps, with a drawn pointer |
| AI assets | Colab notebook generation, ComfyUI v0.49.3, Z-Image-Turbo pictures and Wan 2.2 TI2V 5B clips, validated import |
| Reliability | Segment cache; resume after a crash; one heavy run at a time; cleanup of stopped runs; Ctrl+C handling |
| Validation | Schema validation, narration and caption checks, clipping, ducking, clip lengths, frames and joins, audio length, black and frozen frames, loudness, true peak |

### Scene types

| Type | Shows | Key fields |
|---|---|---|
| `parallax` | Drawn landscape whose light and sun move across the scene | `light`, `sun` |
| `sunpath` | Path of sunlight through the atmosphere at noon and at sunset | `noon`, `sunset` |
| `chart` | Animated bar chart | `bars`, `note`, `unit` |
| `footage` | A clip or picture with camera movement and an optional place or date label | `asset`, `focus`, `zoom`, `label` |
| `map` | World map with points and an optional route; points can arrive on a spoken word | `points`, `route` |
| `timeline` | Dated events on a line | `events` |
| `stat` | A counting number | `value`, `before`, `after`, `note` |
| `quote` | A quote that lights up word by word when the narration is the quote | `quote`, `by`, `asset` |
| `compare` | Two pictures side by side (landscape) or stacked (portrait) | `first`, `second`, `at` |
| `screen` | A recording or screenshot of a real app in a floating window | `asset`, `focus`, `zoom` |
| `brand` | Logo, name, tagline, link and fine print | `logo`, `tagline`, `url`, `note` |

Every scene also has `id`, `purpose`, `headline`, and optionally `narration`, `pace`, `effects` and `transition`. A scene lasts at most 6 seconds, and two scenes of the same type may not follow each other (two different clips or screens in a row are allowed).

## Development phases

Five phases are implemented and tested. Phase 6 is optional and not started.

| Phase | Status | Scope |
|---|---|---|
| 1. Core rendering | Done | Remotion composition, both formats, scene-level rendering, frame-accurate joins, per-scene cache |
| 2. Narration and captions | Done | Kokoro voice, Whisper alignment, narration-driven timing, narration and caption checks |
| 3. Visuals and sound | Done | Scene types, effects, ducking, mastering, stock import, credits, theme, app capture |
| 4. Reliability | Done | Run lock, crash resume, cleanup, Ctrl+C handling, stale lock recovery |
| 5. AI images and video | Done | Colab notebooks, ComfyUI, Z-Image-Turbo and Wan 2.2, validated import |
| 6. Resolve handoff | Not started (optional) | OpenTimelineIO timeline export for DaVinci Resolve |

<details>
<summary><b>Phase 1: Core rendering engine</b></summary>

- Remotion compositions for landscape (1920×1080) and portrait (1080×1920), sized from one table in `src/storyboard.ts`.
- All timing in whole frames at 30 fps, decided in one place and shared by Remotion and the pipeline.
- Each scene renders to its own MPEG-TS segment, named by a hash of everything that affects it (source code, format, scale, theme, the scene, its neighbour and the asset contents). Segments are joined with FFmpeg's concat demuxer without re-encoding, so the joins are frame-exact.
- Changing one scene re-renders only that scene; the others come from the cache.
- Contact sheets (`stills`) show one frame per scene in both formats for approval before a full render.
</details>

<details>
<summary><b>Phase 2: Narration and captions</b></summary>

- Kokoro (int8 ONNX) speaks each scene's line on the CPU through `pipeline/speak.py`. Any failure stops the run, and silence is treated as a failure.
- Faster Whisper `small.en` transcribes each line through `pipeline/listen.py` without seeing the script, so the comparison is a real check.
- Scene length = lead-in + speech + breath. One line may last at most 5 seconds.
- Captions use the script's spelling and Whisper's timing, split into one-line pages that fit each format.
- Checks: missing, extra or misheard words; narration clipping; caption timing against the final mix (at least 90% of words heard, and 95% of those within 0.35 s of their caption).
- A video that fails is saved as `REJECTED-<format>.mp4`, with the reasons in the report.
</details>

<details>
<summary><b>Phase 3: Visuals, scenes and sound design</b></summary>

- Ten built-in sound effects synthesised on the PC, placed in seconds or on a spoken word, plus licensed sound files.
- Music ducking: voice at −23 LUFS; music −41 LUFS under speech, −29 between lines, −20 in films without narration. The final mix gets one fixed gain to −14 LUFS and a −2 dBTP limiter (no dynamic loudness normalisation, which would undo the ducking).
- Stock search and import from NASA and Wikimedia Commons. Only public domain, CC0 and CC BY are accepted; share-alike, non-commercial and no-derivatives material is refused. Only the needed part of a clip is downloaded.
- Credits are generated from the asset records.
- Eleven scene types (see the table above).
- Project theme: background, glow, text and two accent colours, and the font (Bricolage Grotesque or Inter).
- App capture: films a local web app through the Chrome DevTools protocol, running the page four times slower so the screencast reaches a smooth 30 fps.
- Narration controls: stress (`*word*`), pauses (`|`, `||`), pace by context or per scene, British pronunciation for British voices, numbers and clock times written as digits.
</details>

<details>
<summary><b>Phase 4: Reliability and rendering hardening</b></summary>

- Heavy commands (`check`, `stills`, `preview`, `render`, `capture`) take a lock file, so only one runs at a time. A second run is refused with a clear message instead of exhausting memory.
- A lock left by a run that crashed or was killed is recognised as stale (its process is gone) and replaced. The next run reports it, removes the leftover temporary folders, half-written segments and join lists, and keeps every finished scene.
- Segments are written under a temporary name and renamed only when complete, so an interrupted segment is never mistaken for a finished one.
- Ctrl+C ends a run cleanly.
- Recovery test: a full-resolution render of a 12-scene test project was force-killed during its seventh scene. Running the same command again reported the stopped run, reused the six finished scenes, rendered the remaining six and produced the same 1,375 frames, passing every check.
</details>

<details>
<summary><b>Phase 5: AI image and video generation</b></summary>

- A project's `ai.json` lists the pictures and clips it needs.
- `ai-job` writes a self-contained Colab notebook: it installs ComfyUI (pinned to release v0.49.3), downloads the models inside Colab, runs one ComfyUI API workflow per request, and returns `result.zip` with a manifest.
- ComfyUI starts with `--disable-partner-nodes`, so paid API nodes cannot be called.
- Models: Z-Image-Turbo for pictures, Wan 2.2 TI2V 5B for clips of up to 5 seconds. Workflows follow ComfyUI's official templates. No model is downloaded to the local PC.
- `ai-add` checks the zip against `ai.json` before importing anything: the request must still match (name, kind, prompt, seed), the frame count and size must be right, and the result must not be black or nearly motionless.
- Clips are assembled from lossless PNG frames and converted from 24 to 30 fps.
- Each import is recorded with the model name, seed and licence, and appears in the credits.
- Verified on a real free Colab T4 GPU; see the [demonstration](#demonstration-ai-footage-in-the-sunset-film).
</details>

## Architecture

The parts connect through files only: a storyboard, asset files with licence records, audio stems and video segments. Each external tool sits behind one small adapter, so it can be swapped without touching the rest.

```mermaid
flowchart LR
    subgraph Project["Project folder (data drive)"]
        SB[storyboard.json]
        ST[stock.json<br/>asset records]
        AIJ[ai.json]
        CJ[capture.json]
        AS[(assets/)]
    end

    subgraph CLI["pipeline/studio.ts"]
        V[voice.ts]
        S[sound.ts]
        R[render.ts]
        C[checks.ts]
        K[stock.ts]
        CAP[capture.ts]
        AI[ai.ts]
        L[lock.ts]
    end

    subgraph Engines["Engines"]
        KO[Kokoro<br/>speak.py]
        WH[Faster Whisper<br/>listen.py]
        RM[Remotion<br/>src/]
        FF[FFmpeg]
        CH[Chrome<br/>DevTools protocol]
    end

    subgraph Remote["Remote"]
        NASA[NASA / Wikimedia<br/>Commons]
        COLAB[Google Colab GPU<br/>ComfyUI]
    end

    SB --> V --> KO
    V --> WH
    SB --> S --> FF
    SB --> R --> RM
    R --> FF
    R --> C --> FF
    K <--> NASA
    K --> AS
    K --> ST
    CJ --> CAP --> CH
    CAP --> AS
    AIJ --> AI -- notebook --> COLAB
    COLAB -- result.zip --> AI
    AI --> AS
    AI --> ST
    L -.guards.-> R
```

| Module | Responsibility |
|---|---|
| `src/storyboard.ts` | Storyboard schema, formats, all timing, caption paging |
| `src/Film.tsx`, `src/scenes/` | The film and one component per scene type |
| `pipeline/studio.ts` | Command-line entry point |
| `pipeline/voice.ts` | Narration, alignment, scene lengths, captions |
| `pipeline/speak.py`, `pipeline/listen.py` | Kokoro and Faster Whisper, each run by `uv` in its own locked environment |
| `pipeline/sound.ts` | Built-in effects, ducking, mastering |
| `pipeline/render.ts` | Segment rendering, cache, joining, contact sheets |
| `pipeline/checks.ts` | Measurements of audio and video |
| `pipeline/stock.ts` | Stock search, licence filtering, import, credits |
| `pipeline/capture.ts` | Local web-app capture |
| `pipeline/ai.ts`, `comfy/run_job.py` | Colab notebook, ComfyUI workflows, import and checks |
| `pipeline/lock.ts` | Run lock and cleanup |
| `pipeline/paths.ts` | Data, cache, temp and model locations |

## Production workflow

```mermaid
flowchart TD
    A[1. Define a project<br/>storyboard.json] --> B[2. Write narration and<br/>scene descriptions]
    B --> C{3. Visual assets}
    C -->|stock| C1[find / look / add<br/>NASA, Wikimedia Commons]
    C -->|app recording| C2[capture]
    C -->|AI| C3[4. ai-job → Colab → ai-add]
    C -->|own files| C4[assets/ + licence record]
    C1 --> D[5. Assets validated<br/>and recorded]
    C2 --> D
    C3 --> D
    C4 --> D
    D --> E[check<br/>speak, listen, captions,<br/>soundtrack, sync]
    E --> F[stills<br/>contact sheets for approval]
    F --> G[6. render<br/>Remotion segments per scene]
    G --> H[7. Narration, captions,<br/>music and effects joined]
    H --> I[8. FFmpeg: join without<br/>re-encoding, AAC audio]
    I --> J{9. Automated checks}
    J -->|pass| K[10. 16x9.mp4 and 9x16.mp4<br/>+ report + credits]
    J -->|fail| L[REJECTED-*.mp4<br/>+ report]
```

A narrated scene, taken from a real storyboard in which the narration sets the length:

```json
{
  "id": "how-far",
  "type": "stat",
  "purpose": "Make the distance feel real",
  "headline": "How far is the Moon?",
  "narration": "The Moon is about 384,400 kilometers away.",
  "value": 384400,
  "after": " km",
  "note": "Average distance from Earth to the Moon",
  "transition": { "type": "fade", "frames": 12 },
  "effects": [{ "sound": "impact", "at": "away" }]
}
```

The top level of a storyboard:

```json
{
  "title": "Eight days to the Moon and back",
  "music": "bed.wav",
  "voice": { "name": "af_heart", "speed": 1 },
  "assets": [
    { "file": "bed.wav", "source": "generated with FFmpeg", "author": "video-studio", "licence": "own work" }
  ],
  "scenes": []
}
```

`theme` is optional: `{ "background", "glow", "text", "accent", "second" }` as `#rrggbb`, and `"font"`: `"Bricolage Grotesque"` or `"Inter"`. Scenes without `narration` need a `durationInFrames` (30 to 180).

## AI generation workflow

```mermaid
sequenceDiagram
    participant U as You
    participant S as CineForge (local PC)
    participant C as Google Colab (T4 GPU)
    participant Q as ComfyUI v0.49.3

    U->>S: write ai.json
    U->>S: npm run studio -- ai-job <project>
    S-->>U: ai/<project>-ai.ipynb (job, workflows, runner)
    U->>C: upload notebook, choose T4 GPU, Run all
    C->>C: clone ComfyUI, install requirements
    C->>C: download only the needed models from Hugging Face
    C->>Q: start with --disable-partner-nodes
    loop each request
        C->>Q: POST /prompt (API workflow)
        Q-->>C: PNG frames
    end
    C-->>U: result.zip (frames + manifest.json)
    U->>S: npm run studio -- ai-add <project> result.zip
    S->>S: match manifest to ai.json, count frames, check size
    S->>S: reject black or nearly motionless results
    S->>S: encode clips at 30 fps, record model, seed, licence
    S-->>U: assets/<name>.jpg or .mp4 + stock.json record
```

`ai.json` is a list of requests. These are the two requests from the real test run:

```json
[
  {
    "name": "red-horizon",
    "kind": "image",
    "prompt": "Wide photograph of a deep red and orange sunset over a calm sea. ...",
    "seed": 11
  },
  {
    "name": "sun-sinking",
    "kind": "video",
    "prompt": "Static wide shot of the sun slowly sinking into a calm sea at sunset. ...",
    "seed": 5,
    "seconds": 5
  }
]
```

| Field | Meaning |
|---|---|
| `name` | Asset name: becomes `assets/<name>.jpg` (image) or `assets/<name>.mp4` (video) |
| `kind` | `"image"` or `"video"` |
| `prompt` | 10 to 1,500 characters |
| `seed` | Integer, default 1 |
| `size` | Optional `[width, height]`, each 256 to 2048 in steps of 32. Defaults: 1344×768 for images, 1280×704 for clips |
| `seconds` | Clips only, 1 to 5, default 5. Generated at 24 fps |

Only requests whose asset is not already in `assets/` go into a new notebook, so a job can be repeated after deleting a result you want to regenerate.

## Technology stack

| Layer | Tools |
|---|---|
| Language and runtime | TypeScript on Node.js 24 (run directly with Node's type stripping), Python 3.12 for the speech helpers |
| Composition and rendering | Remotion 4.0.551, React 19, Rspack bundler, Remotion's Chrome Headless Shell |
| Schema and validation | Zod 4 |
| Media processing | FFmpeg and FFprobe |
| Narration | Kokoro-82M (int8 ONNX) through `kokoro-onnx` and ONNX Runtime |
| Alignment | Faster Whisper (`small.en`, CTranslate2) |
| Python environments | `uv` with locked inline-script dependencies |
| AI generation | ComfyUI v0.49.3 on Google Colab; Z-Image-Turbo; Wan 2.2 TI2V 5B |
| Stock | NASA Image and Video Library API, Wikimedia Commons API |
| Testing and quality | Node's built-in test runner, TypeScript, ESLint (Remotion config) |

No paid API is used. Optional cloud work runs on the free tier of Google Colab.

## Repository layout

```text
CineForge/
├── comfy/
│   └── run_job.py           ComfyUI job runner, used inside the Colab notebook
├── docs/images/             Contact sheets from real renders, for this README
├── pipeline/
│   ├── studio.ts            Command-line entry point
│   ├── ai.ts                Colab notebooks, ComfyUI workflows, AI import
│   ├── capture.ts           Local web-app capture
│   ├── checks.ts            Audio and video measurements
│   ├── ffmpeg.ts            FFmpeg and FFprobe runner
│   ├── lock.ts              Run lock and cleanup
│   ├── paths.ts             Data, cache, temp and model locations
│   ├── render.ts            Segments, cache, joining, contact sheets
│   ├── sound.ts             Effects, ducking, mastering
│   ├── stock.ts             Stock search, licences, import, credits
│   ├── voice.ts             Narration, alignment, captions
│   ├── speak.py (+ .lock)   Kokoro text-to-speech
│   ├── listen.py (+ .lock)  Faster Whisper transcription
│   └── *.test.ts            Tests
├── src/
│   ├── index.ts, Root.tsx   Remotion entry and compositions
│   ├── Film.tsx             Scenes, transitions, captions, theme
│   ├── Captions.tsx         Caption rendering
│   ├── kit.tsx              Shared layout, colours and motion
│   ├── labels.ts            Map label placement
│   ├── storyboard.ts        Schema, formats and timing
│   └── scenes/              One component per scene type, plus land.json
├── CLAUDE.md                Working notes for AI coding assistants
├── package.json
└── remotion.config.ts
```

Generated material never lives in the repository. By default it goes to `D:\video-studio-data` (see [Configuration](#configuration)):

```text
<data folder>/
├── projects/<name>/
│   ├── storyboard.json      The film
│   ├── stock.json           Records of imported stock and AI assets
│   ├── ai.json              AI requests (optional)
│   ├── capture.json         App-capture shots (optional)
│   ├── assets/              Pictures, clips, music
│   ├── audio/               Narration lines and stems
│   ├── ai/                  Generated Colab notebooks
│   └── output/              Videos, reports, credits, contact sheets
├── models/                  kokoro/, whisper-small.en/
├── cache/                   Segments, npm, uv. Safe to delete
├── tmp/                     Temporary render files
└── studio.lock              Present while a heavy run is going
```

## Requirements

| Requirement | Version used in development | Notes |
|---|---|---|
| Windows | Windows 11 | The only platform tested. The code is mostly portable, but `ai-add` uses Windows' own `tar.exe` to read zip files |
| Node.js | 24.15 | `package.json` allows `^20.19.0 \|\| ^22.13.0 \|\| >=24`; running `.ts` files directly needs Node's type stripping, so Node 24 is recommended |
| Python | 3.12 | Required by the speech helpers' inline metadata (`>=3.12,<3.13`) |
| uv | 0.10 | Creates the speech helpers' environments from their lock files |
| FFmpeg | 9.1 | `ffmpeg` and `ffprobe` must be on `PATH` |
| Disk | About 125 MB of models, plus space for projects | Kokoro int8 (~92 MB) and voices (~28 MB); Whisper `small.en` |
| Google account | Optional | Only for AI generation on Colab |

A GPU is not required locally. Rendering runs on the CPU through Remotion's headless Chrome.

## Installation on Windows

1. Clone the repository and install dependencies:

```powershell
git clone https://github.com/akhil3145/CineForge.git
cd CineForge
npm install
```

2. Install Python 3.12, [uv](https://docs.astral.sh/uv/) and [FFmpeg](https://ffmpeg.org/download.html), and check that they are on `PATH`:

```powershell
python --version; uv --version; ffmpeg -version
```

3. Choose a data folder (see [Configuration](#configuration)). Then put the speech models in it:
   - Kokoro: download `kokoro-v1.0.int8.onnx` and `voices-v1.0.bin` from the [`model-files-v1.0` release of kokoro-onnx](https://github.com/thewh1teagle/kokoro-onnx/releases/tag/model-files-v1.0) into `<data folder>\models\kokoro\`.
   - Whisper: download [`Systran/faster-whisper-small.en`](https://huggingface.co/Systran/faster-whisper-small.en) into `<data folder>\models\whisper-small.en\` (for example with `faster_whisper.download_model`).

4. Check the installation:

```powershell
npm test
npm run lint
```

The first narrated `check` lets `uv` create the two speech environments from `pipeline/speak.py.lock` and `pipeline/listen.py.lock`. Remotion downloads its own Chrome Headless Shell on first render.

## Configuration

| Setting | How | Default |
|---|---|---|
| Data folder | Environment variable `STUDIO_DATA` | `D:\video-studio-data` (set in `pipeline/paths.ts`) |
| Temp, model and uv cache folders | Derived from the data folder by `pipeline/paths.ts` for every tool the pipeline starts | `<data>\tmp`, `<data>\models\huggingface`, `<data>\cache\uv` |
| npm cache (optional) | Your own `.npmrc` with `cache=<path>`; not part of the repository | npm's default |
| Per-project settings | `storyboard.json`, `stock.json`, `ai.json`, `capture.json` in the project folder | none |

To use a different data folder for a session:

```powershell
$env:STUDIO_DATA = "E:\cineforge-data"
npm run studio -- check my-film
```

A project is a folder under `<data>\projects\<name>\` with a `storyboard.json` and an `assets\` folder. Every asset a scene shows, the music and every effect file need a record (`file`, `source`, `author`, `licence`, optionally `title` and `url`) in the storyboard's `assets` list or in `stock.json`; files without a record are refused.

`capture.json` maps shot names to `{ url, width, height, scale, steps }`. Steps are `wait`, `until`, `click` (with `files` to answer a file picker), `hover`, `key` and `scroll`. Only `localhost`, `127.0.0.1` and `data:` URLs are allowed.

## Commands

All commands run from the repository folder. `<project>` is a folder name under `<data>\projects\`.

| Command | What it does |
|---|---|
| `npm run studio -- check <project>` | Validates the storyboard and assets, speaks and transcribes the narration, builds captions and the soundtrack, and checks them. No video is rendered |
| `npm run studio -- stills <project>` | Writes contact sheets of both formats to `output\` |
| `npm run studio -- preview <project>` | Opens Remotion Studio in the browser with the project's storyboard |
| `npm run studio -- render <project> [--format 16x9\|9x16] [--draft]` | Renders and checks both formats (or one), one after the other |
| `npm run studio -- find <project> "<words>" [--images]` | Searches NASA and Wikimedia Commons for clips (or pictures); thumbnails in `output\found.jpg` |
| `npm run studio -- look <project> <id>` | Frames across a whole clip in `output\look.jpg`, to choose a start point |
| `npm run studio -- add <project> <id> --as <name> [--from <s>] [--seconds <n>] [--crop]` | Imports a stock item and records its licence |
| `npm run studio -- capture <project> <shot>` | Films a shot from `capture.json` into `assets\<shot>.mp4` |
| `npm run studio -- ai-job <project>` | Writes `ai\<project>-ai.ipynb` from `ai.json` |
| `npm run studio -- ai-add <project> <result.zip>` | Checks and imports what Colab returned |
| `npm test` | Runs all tests |
| `npm run lint` | ESLint and TypeScript |
| `npm run dev` | Remotion Studio without a project |

Typical session:

```powershell
npm run studio -- find my-film "apollo launch"
npm run studio -- look my-film nasa:KSC_69-71212-sRGB
npm run studio -- add my-film nasa:KSC_69-71212-sRGB --as liftoff --seconds 8
npm run studio -- check my-film
npm run studio -- stills my-film
npm run studio -- render my-film
```

`nasa:KSC_69-71212-sRGB` is the NASA launch film used for the liftoff scene of the Apollo example. Ids from `find` start with `nasa:` or `commons:`.

> [!TIP]
> To resume a render that crashed or was stopped, run the same command again. Finished scenes come from the cache.

> [!WARNING]
> The Render button inside Remotion Studio (`preview`) skips CineForge's checks. Use `npm run studio -- render` for checked output.

## Testing and validation

The test suite (62 tests in 9 files, all passing at publication) uses Node's built-in test runner and runs offline (the stock tests use recorded replies). It covers the schema and every scene type, narration parsing and caption paging, voice alignment, sound placement and ducking, stock licence filtering and import, the capture tool against a local page, the run lock and cleanup, and the AI round trip against a stand-in ComfyUI server that runs the real `run_job.py`.

```powershell
npm test          # all tests
npm run lint      # ESLint + TypeScript
```

The suite is quicker split into parallel groups, which is how it is run during development:

```powershell
node --test pipeline/studio.test.ts pipeline/lock.test.ts
node --test pipeline/voice.test.ts pipeline/narration.test.ts
node --test pipeline/sound.test.ts pipeline/capture.test.ts
node --test pipeline/scenes.test.ts pipeline/stock.test.ts pipeline/ai.test.ts
```

Checks that run on every film:

| Stage | Check |
|---|---|
| Before rendering | Storyboard schema; licence record for every asset; assets readable; music not clipped; clips at least as long as their scenes |
| Narration | Every word heard, none added; no line over 5 s; narration not clipped; music stays under the voice; captions match the final mix in time |
| Finished file | Codec, size, frame rate; every frame present with even timing across joins; audio as long as video; no black frames; no frozen picture; −14 LUFS; true peak |
| AI import | Request unchanged; frame count; picture size; not black; not nearly motionless |

## Demonstration: AI footage in the sunset film

This round trip ran on a real free Google Colab GPU. The test project is a 20-second film without narration, "Why sunsets turn red", with five scenes. Two of its scenes were changed to use AI assets.

| Step | Result |
|---|---|
| GPU | Tesla T4, 15 GB |
| Setup | ComfyUI v0.49.3 installed and 38.8 GB of models downloaded inside Colab in about 6 minutes |
| `red-horizon` (Z-Image-Turbo, 1344×768) | Made in 126 s, including ComfyUI's start-up |
| `sun-sinking` (Wan 2.2 5B, 1280×704, 121 frames) | Made in 3,231 s (about 54 minutes) |
| Peak memory observed | GPU 9.9 of 15 GB; system 8.7 of 12.7 GB |
| Notebook result | `2 made, 0 failed` |
| `ai-add` | Both passed and were imported; clip converted to 151 frames at 30 fps |
| Final render, both formats | 600 of 600 frames, 20.0 s, no black or frozen frames, −14 LUFS, true peak −5.5 dBTP |

The clip replaced a procedural gradient clip in "The blue never reaches you", and the picture replaced a drawn sunset in "Red is what is left":

<p align="center">
  <img src="docs/images/sunset-ai-scenes.jpg" alt="Two scenes from the sunset film: left, an AI-generated clip of the sun on a red horizon over the sea under the headline 'The blue never reaches you'; right, an AI-generated picture of a red sun above the sea under the headline 'Red is what is left'" width="900">
  <br>
  <sub>The two scenes with AI assets (16:9). Left: Wan 2.2 TI2V 5B clip. Right: Z-Image-Turbo picture.</sub>
</p>

<p align="center">
  <img src="docs/images/sunset-16x9.jpg" alt="Contact sheet of the five-scene sunset film in landscape: a drawn parallax sunset, a diagram of sunlight's path, a bar chart of scattering by colour, and the two AI scenes" width="700">
  <img src="docs/images/sunset-9x16.jpg" alt="The same five scenes laid out for portrait" width="700">
  <br>
  <sub>The whole film in 16:9 and 9:16. The first three scenes are drawn by CineForge's scene components.</sub>
</p>

> [!NOTE]
> The AI assets were generated in landscape. In the portrait version they are enlarged about 2.5 times to fill the frame, so they are noticeably softer than in landscape. For portrait-first films, request portrait sizes, for example `"size": [768, 1344]`.

### Demo videos

The finished MP4s are not stored in this repository. A future release may link short demo videos here.

## Output formats

| | Landscape | Portrait |
|---|---|---|
| Size | 1920×1080 | 1080×1920 |
| Frame rate | 30 fps | 30 fps |
| Video | H.264, yuv420p | H.264, yuv420p |
| Audio | AAC 192 kbps, 48 kHz stereo, −14 LUFS | same |
| Captions | Burned in, up to 46 characters a line | Burned in, up to 22 characters a line |
| Draft | 960×540 | 540×960 |

Each scene component lays itself out for the format (safe areas, text sizes, stacked or side-by-side pictures), and footage keeps its `focus` point in view, so portrait is not a centre crop of landscape.

## Roadmap

**Phase 6 (optional, not implemented):** export the timeline as OpenTimelineIO for finishing in DaVinci Resolve on another machine.

Ideas under consideration (none of these exist yet):

- Image-to-video: animating a generated or supplied picture into a clip.
- AI music generation.
- Portrait-first AI generation by default for portrait films.
- Narration in more languages, including Hindi and Hinglish.
- More scene types (for example list builds and kinetic titles) and visual effects.
- A more convenient production interface on top of the command line.

## Known limitations

- **English narration only.** Kokoro's American and British voices are used; other languages have not been tested.
- **Windows only, as tested.** Development and testing used Windows 11. `ai-add` uses Windows' `tar.exe`, and the default data folder is a Windows path.
- **Slow on modest hardware.** On the dual-core development laptop, scenes render at roughly 7 to 10 frames per second, and only one format renders at a time to stay within 8 GB of memory.
- **AI generation is slow on free GPUs.** A 5-second Wan 2.2 clip took about 54 minutes on a Colab T4. Free Colab GPUs are not guaranteed to be available, and the notebook must be started by hand.
- **Clips are at most 5 seconds.** That is the model's design limit, and scenes last at most 6 seconds; a clip must be at least as long as its scene.
- **Portrait softness for landscape AI assets.** See the demonstration above.
- **Music is not sourced.** Films use a generated pad or a licensed track you supply.
- **Stock sources are limited to keyless APIs.** Pexels and Pixabay need account keys and are not included. Wikimedia Commons sometimes rate-limits downloads.
- **Not an editor.** There is no interactive timeline; changes are made in the storyboard and rendered again (only changed scenes re-render).
- **Rendering through the preview's Render button skips the checks.** Use `npm run studio -- render` for checked output.

## Licensing and credits

### CineForge itself

> [!IMPORTANT]
> **This repository currently has no declared licence.** Until one is added, the code is published for reading and evaluation, and no permission to reuse, modify or redistribute it is granted by default (`package.json` marks it `UNLICENSED`). The licences below apply to the third-party tools and models CineForge uses, not to CineForge's own code.

### Third-party software and models

| Component | Role | Licence |
|---|---|---|
| [Remotion](https://github.com/remotion-dev/remotion) | Composition and rendering | [Remotion License](https://github.com/remotion-dev/remotion/blob/main/LICENSE.md): free for individuals and small companies, a company licence is required for larger organisations |
| [FFmpeg](https://ffmpeg.org) | Processing and encoding | LGPL/GPL depending on the build; used as an external program, not bundled |
| [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) | Narration voice | Apache-2.0 |
| [kokoro-onnx](https://github.com/thewh1teagle/kokoro-onnx) | Kokoro runtime | MIT |
| [Faster Whisper](https://github.com/SYSTRAN/faster-whisper) and [`small.en`](https://huggingface.co/Systran/faster-whisper-small.en) | Alignment | MIT |
| [ComfyUI](https://github.com/comfyanonymous/ComfyUI) | AI generation on Colab | GPL-3.0; installed inside Colab at run time, not bundled |
| [Z-Image-Turbo](https://huggingface.co/Tongyi-MAI/Z-Image-Turbo) | AI pictures | Apache-2.0 |
| [Wan 2.2 TI2V 5B](https://huggingface.co/Wan-AI/Wan2.2-TI2V-5B) | AI clips | Apache-2.0 |
| [Bricolage Grotesque](https://fontsource.org/fonts/bricolage-grotesque), [Inter](https://fontsource.org/fonts/inter) | Fonts | SIL Open Font License 1.1 |
| [Natural Earth](https://www.naturalearthdata.com) | Map outlines in `src/scenes/land.json` | Public domain |
| React, Zod, TypeScript, ESLint | Libraries and tools | MIT / Apache-2.0 |

AI-generated assets are labelled as AI-generated in each project's credits, with the model and seed. They should not be presented as real footage of real events, places or people.

The images in `docs/images/` are contact sheets of films made with CineForge. The Apollo film uses public-domain footage and photographs from NASA and Wikimedia Commons; the sunset film's two AI scenes were generated with the models above.

## Contributing

Contributions and issues are welcome. Please keep to the project's conventions:

1. **Keep the parts connected through files.** A new engine (voice, alignment, generation) replaces one adapter and keeps its input and output the same.
2. **Timing belongs to `src/storyboard.ts`.** Do not compute frame timing anywhere else.
3. **Lay out every scene for both formats** with `useLayout()`; never crop one format from the other.
4. **Every asset needs a licence record.** Unknown licence means it is not used.
5. **Fix the cause of a failed check, never loosen the check.**
6. **Add a test** for new logic, and run `npm test` and `npm run lint` before opening a pull request.
7. **No paid APIs** and no large model downloads to the local machine without discussion.

`CLAUDE.md` holds the detailed working notes (narration rules, sound levels, stock rules) used while developing the project; it is a good reference for contributors too.
