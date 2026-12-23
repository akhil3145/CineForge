---
name: cosmos-film
description: Makes a finished 60-90 second vertical science film in spoken Hinglish with this studio, from topic to MP4. Use for "make the next video", a new Project Cosmos film, choosing a science topic, or writing, voicing or restyling one of these films.
---

# Cosmos film

One film is one discovery the viewer goes through, not a list of facts. Work through these steps without asking, except for paid services, large downloads or anything that cannot be undone.

Everything about the channel is in `D:\video-studio-data\channel`: `topics.json` (ideas, scores, what is used), `identity.md` (look, voice, sound), `lessons.md` (what each film taught). Read `lessons.md` first.

1. **Topic.** Take the best unused one from `topics.json`, or find a better one. Not the same field or story shape as the last film. Mark it "in production".
2. **Research** in `projects\<name>\research.md`. Two good sources for each fact that carries the story: papers (arXiv server), NASA, ESA, CERN. Sort every claim as established, model, hypothesis, speculation or fiction. The `fact-check` skill has the method.
3. **Script.** 150-215 words. Natural Hinglish, the way a curious friend talks: Hindi grammar, English words only where people really use them. Test each line: would someone say this aloud? Does it make the next line wanted? The last line must be about more than the topic. Open on the hook: one short, true, impossible-sounding line, with the event already on screen. No greeting. After the story is finished, one closing line asks to follow: "Aise hi daily scientific content ke liye, page ko follow karein." Preferred opening: a direct question to the viewer ("Kya aapko pata hai..."), a true comparison with something familiar that sounds wrong, then "chalo samjhte hain", with the answer held back.
4. **Voice.** Write each paragraph twice in the storyboard: `text` in Roman letters for the captions and `say` in Devanagari for the voice, word for word. English words go in Devanagari too (हबल, गैलेक्सी). Use a hyphen where one caption word is several spoken ones (`2015` is `दो-हज़ार-पंद्रह`). Kokoro reads Roman Hindi as English, so never put it in `say`. The channel's voice is `hi_F3` at speed 1.15, slower (0.88) for the hook and the last thought.
5. **Shots.** 20-26, each 1 to 6 s, each cut on its own words. Every spoken idea gets a picture that explains it. `at` and `then` tie the event in the picture to a word. Reuse a `cosmos` view, or add one as its own file in `src/scenes/cosmos`. Use real photographs as evidence, named as real; label drawings and simulations when they could be taken for data.
6. **Sound.** The narrator's voice only: no music, no effects, no background sound. Leave `music` and `effects` out of the storyboard.
7. **Check, stills, render**: `npm run studio -- check|stills|render <name> --format 9x16`. Look at every still, then at frames through the finished video. Fix and render again; only changed shots are redone.
8. **Hand over**: `npm run studio -- pack <name>` writes the subtitles, manifests, sources, description and thumbnail. Then update `topics.json` and `lessons.md`.

`video-motion-craft` is a reference for shot ideas and its review checklist. Where it differs from this repo's CLAUDE.md (setup, components, captions, sound), CLAUDE.md wins.

Say plainly what was measured, what was looked at, and what was not. Claude cannot hear: speech is checked by a listening model and by measurements, so naturalness is for a person to judge.
