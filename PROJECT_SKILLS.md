# Skills and connectors

What the studio uses to make films, what was looked at and left out, and why. Checked on 23 December 2026 from each repository's own files, licence, last commit and dependencies. Star counts are from that day.

## Installed skills (`.claude/skills`)

| Skill | From | Licence | Needs | What it adds |
|---|---|---|---|---|
| `cosmos-film` | written here | same as this repo | this studio | The whole route from topic to finished film, with the Hinglish and voice rules |
| `video-motion-craft` | [vibegameengine/video-motion-craft](https://github.com/vibegameengine/video-motion-craft) at `c17ab30` (74 stars) | MIT, parts Apache-2.0 | nothing | Shot ideas, motion grammar and a review checklist. Its scripts were left out: the studio has its own |
| `fact-check` | [petar-nauka/fact-check-skill](https://github.com/petar-nauka/fact-check-skill) at `ebfde09` (86 stars) | MIT | Python for its optional scripts | A method for sorting claims and checking them against sources |

Already there: the official [Remotion skills](https://github.com/remotion-dev/skills) (14), as a Claude Code plugin.

## Installed connectors (`.mcp.json`)

| Server | From | Licence | Needs | Limits | What it adds |
|---|---|---|---|---|---|
| `arxiv` 0.8.2 | [blazickjp/arxiv-mcp-server](https://github.com/blazickjp/arxiv-mcp-server) | Apache-2.0 | `uv`, Python 3.11+ | Free, no key | Finds and reads the papers behind a script |
| `nasa` 1.3.1 | [ProgramComputer/NASA-MCP-server](https://github.com/ProgramComputer/NASA-MCP-server) | ISC | Node | Free. Uses NASA's public `DEMO_KEY` (about 30 calls an hour, 50 a day); a free key of your own raises that | NASA pictures, planets around other stars, orbits, missions |

Both were started and answered a real query on that day. The arXiv server takes about 30 s to start on this laptop, so its first use may need a second try.

Versions are fixed, and papers and caches go to `D:\video-studio-data`. Claude Code asks you to approve both the next time it opens this folder. No key is stored in the file.

## Looked at and left out

| Project | Why not |
|---|---|
| [haidrrrry/claude-remotion-skill](https://github.com/haidrrrry/claude-remotion-skill), MIT, 1947 stars | Covers the same ground as `video-motion-craft`; two would disagree |
| [ninjasweb/video-engine-skill](https://github.com/ninjasweb/video-engine-skill), MIT | Built on paid voices. Its good idea, subtitles and a cover with every film, is now `studio -- pack` |
| [imtamiliniyan/claude-video-skills](https://github.com/imtamiliniyan/claude-video-skills), MIT | Another style of film, and a paid transcription service |
| [wshuyi/remotion-video-skill](https://github.com/wshuyi/remotion-video-skill) | No licence, so no permission to use it |
| [doorlessai/explainer-video](https://github.com/doorlessai/explainer-video), [Noamgozlan/deaddrop-studio](https://github.com/Noamgozlan/deaddrop-studio), MIT | Whole engines that repeat this one |
| [viettranx/3dviz-pro-max](https://github.com/viettranx/3dviz-pro-max), MIT | A large Three.js and Blender catalogue; the films use small shaders instead |
| [ahujasid/blender-mcp](https://github.com/ahujasid/blender-mcp), GPL-3.0 | Blender is not installed, and this laptop is too small for it |
| [Aboudjem/humanizer-skill](https://github.com/Aboudjem/humanizer-skill), MIT | For English prose |
| [harrrshall/hinglish-tts](https://github.com/harrrshall/hinglish-tts), Apache-2.0 | Needs an NVIDIA card and a model behind a sign-up |
| estevesjh/mcp-ads-arxiv | Needs a NASA ADS account |

## Voices compared for Hinglish

| Voice | Licence | Cost | Result |
|---|---|---|---|
| Kokoro `hm_omega` (first version) | Apache-2.0 | Free, runs here | Joint lowest error in the listening test, widest pitch movement, exact word times |
| **Supertonic 3 `F3`** (chosen, 23 December 2026; `M4`, male, from 24 December) | OpenRAIL-M: free, also for paid work, with rules against misuse | Free, runs here faster than real time | Clearest of the female voices tried, widest pitch movement, better sound score than Kokoro |
| Kokoro `hm_psi` and five blends | Apache-2.0 | Free, runs here | Close, but no better |
| Chatterbox Multilingual | MIT | Free, about 1.5 GB, slow here | Tried here on 23 December 2026 (ONNX, 4-bit, without its guidance step): more words misheard than Supertonic. Its files in `models\chatterbox` are not used |
| Edge TTS `hi-IN-Madhur` | Unofficial use of a Microsoft service | Free | Refused both connections; commercial use is unclear |
| Indic Parler-TTS | Apache-2.0 | Free | Public demo paused, needs a graphics card |
| Qwen3-TTS | Apache-2.0 | Free | Hindi is not on its language list |

The comparison is by a listening model and by measurement. No voice here is claimed to pass for a human.
