# /// script
# requires-python = ">=3.12,<3.13"
# dependencies = ["kokoro-onnx==0.6.1", "onnx==1.23.0"]
# ///
"""Speaks each line into its own WAV file with Kokoro. Any failure stops the run.

stdin: {"models": folder, "voice": name, "lines": [{"text", "speed", "out"}]}
In a text, *word* is stressed and | is a pause (|| a longer one).
A voice can be a blend, "hm_omega:0.7+am_fenrir:0.3". Hindi is written in Devanagari, with English words too, and also
gets a file of word times beside the WAV: the model itself says how long each sound lasts.
"""
import json
import os
import re
import sys
import wave

import numpy as np
import onnx
import onnxruntime as rt
from kokoro_onnx.tokenizer import Tokenizer
from kokoro_onnx.trim import trim

RATE = 24000
STRESS = 0.7  # a stressed word is spoken at this share of the speed around it
BAR = 0.35  # seconds of silence for each |
LENGTHS = "/encoder/Clip_output_0"  # inside the model: how many steps of 600 samples each sound lasts
STEP = 600
# Silence after a sentence, on top of what remains at its edges. Kokoro itself pauses no longer than for a comma.
AFTER = {"।": 0.3, ".": 0.3, "!": 0.35, "?": 0.45, "…": 0.55}
ABBREVIATION = re.compile(r"(?:^|\s)(?:[A-Z]|Mr|Mrs|Ms|Dr|St|No|Jr|Sr|vs|approx)\.$")


def load(path):
    """Opens the model so that it takes one speed per sound instead of one for the whole line.

    The model divides the length of every sound by the speed, so a list works as well as a number. Only its
    description says "exactly one". That is changed in memory, and the lengths it decides on become a second
    output; the file stays as it is.
    """
    model = onnx.load(path)
    speed = [i for i in model.graph.input if i.name == "speed"]
    if not speed or not any(LENGTHS in n.output for n in model.graph.node):
        sys.exit("this Kokoro model is built differently, so stress, pauses and word times would not work")
    speed[0].type.tensor_type.shape.dim[0].dim_param = "sounds"
    model.graph.output.append(onnx.helper.make_empty_tensor_value_info(LENGTHS))
    options = rt.SessionOptions()
    options.intra_op_num_threads = 2  # this PC has two real cores
    return rt.InferenceSession(model.SerializeToString(), options, providers=["CPUExecutionProvider"])


def split(text):
    """The parts between pauses, each with the seconds of silence that follow it."""
    parts, start = [], 0
    for m in re.finditer(r"\s*(\|[|\s]*)|(?<=[.!?…।])[\"'”’)]*\s+", text):
        part = text[start : m.start()] + (m.group(0).rstrip() if not m.group(1) else "")
        if not m.group(1) and ABBREVIATION.search(part):
            continue
        end = re.search(r"(\.\.\.|[.!?…।])[\"'”’)*]*$", part)
        rest = AFTER["…" if end.group(1) == "..." else end.group(1)] if end else 0.0
        if part.strip():
            parts.append((part.strip(), rest + BAR * (m.group(1) or "").count("|")))
        start = m.end()
    if text[start:].strip():
        parts.append((text[start:].strip(), 0.0))
    # Kokoro ends flat without punctuation. A comma keeps the voice up for what follows a pause.
    closed = [t if re.search(r"[.,!?…;:—।][\"'”’)*]*$", t) else t + ("," if i < len(parts) - 1 else ".") for i, (t, _) in enumerate(parts)]
    return [(t, rest) for t, (_, rest) in zip(closed, parts)]


def clock(m):
    """9:32 is said "nine thirty-two", 9:05 "nine oh five", 10:00 "ten o'clock". The phonemizer pauses at the colon."""
    hours, minutes = m.groups()
    return f"{hours} o'clock" if minutes == "00" else f"{hours} oh {minutes[1]}" if minutes[0] == "0" else f"{hours} {minutes}"


def sounds(tokenizer, text, lang, speed):
    """The phonemes of one part, and the speed of each."""
    phonemes, speeds = "", []
    # A stressed word is looked up on its own, which also gives small words such as "was" their full form.
    text = re.sub(r"\b(\d{1,2}):([0-5]\d)\b", clock, text)
    for i, piece in enumerate(re.split(r"(\*[^*]+\*[.,!?…;:]*)", text)):
        found = tokenizer.phonemize(piece.replace("*", ""), lang) if piece.strip() else ""
        if not found:
            continue
        if phonemes:
            phonemes += " "
            speeds.append(speed)
        phonemes += found
        speeds += [speed * STRESS if i % 2 else speed] * len(found)
    return phonemes, speeds


def hindi(tokenizer, text, speed):
    """The same, word by word, so that each word's sounds can be timed. Also returns how many sounds each word has."""
    phonemes, speeds, counts, stressed = "", [], [], False
    for word in text.split():
        stressed = stressed or word.startswith("*")
        # A hyphen joins words that share one caption word, such as दो-हज़ार-पंद्रह for 2015.
        mark = re.search(r"(\.\.\.|[.,!?…;:—।])[\"'”’)*]*$", word)
        said = tokenizer.phonemize(re.sub(r"[^\w\u0900-\u097f\s]|।", "", word.replace("-", " ")), "hi")
        # The flapped ड़ arrives as "r.", which Kokoro reads as the end of a sentence.
        # ज and च are read more clearly written the way Kokoro learned them in English.
        said = said.replace("r.", "ɽ").replace("ɟ", "ʤ").replace("c", "ʧ") + ({"।": "."}.get(mark.group(1), mark.group(1)) if mark else "")
        said = (" " if phonemes else "") + "".join(p for p in said if p in tokenizer.vocab)
        phonemes += said
        speeds += [speed * STRESS if stressed else speed] * len(said)
        counts.append(len(said))
        if re.search(r"\w.*\*", word):
            stressed = False
    return phonemes, speeds, counts


def blend(voices, name):
    """One voice, or a mix of voices with their shares."""
    return sum(float(share or 1) * voices[voice] for voice, _, share in (part.partition(":") for part in name.split("+")))


def main():
    sys.stdout.reconfigure(encoding="utf-8")  # Hindi does not fit the console's own alphabet
    job = json.loads(sys.stdin.buffer.read())
    session = load(os.path.join(job["models"], "kokoro-v1.0.int8.onnx"))
    styles = blend(np.load(os.path.join(job["models"], "voices-v1.0.bin")), job["voice"])
    tokenizer = Tokenizer()
    lang = {"b": "en-gb", "h": "hi"}.get(job["voice"][0], "en-us")
    for line in job["lines"]:
        pieces = split(line["text"])
        if lang == "hi":
            said = [hindi(tokenizer, text, line["speed"]) for text, _ in pieces]
        else:
            said = [(*sounds(tokenizer, text, lang, line["speed"]), None) for text, _ in pieces]
        parts = [(*s, rest) for s, (_, rest) in zip(said, pieces)]
        # Kokoro picks the tone of voice by length. The whole line decides, so a short part keeps the same voice.
        style = styles[min(sum(len(p) for p, *_ in parts), len(styles)) - 1].astype(np.float32)
        audio, words, done = [], [], 0
        for phonemes, speeds, counts, rest in parts:
            tokens = tokenizer.tokenize(phonemes)
            if not tokens or len(tokens) != len(speeds):
                sys.exit(f"Kokoro has no sounds for part of: {line['text']}")
            speed = np.array([line["speed"], *speeds, line["speed"]], dtype=np.float32)
            spoken, lengths = (np.asarray(o).ravel() for o in session.run(None, {"tokens": [[0, *tokens, 0]], "style": style, "speed": speed}))
            kept, (start, _) = trim(spoken)
            ends = np.cumsum(lengths) * STEP
            at = 0
            for n in counts or []:
                first = at + (1 if at else 0)  # Past the space before the word.
                words.append([float(max(0, ends[first] - start) + done) / RATE, float(min(len(kept), ends[at + n] - start) + done) / RATE])
                at += n
            audio += [kept, np.zeros(int(rest * RATE), dtype=np.float32)]
            done += len(kept) + int(rest * RATE)
        audio = np.concatenate(audio)
        peak = float(np.abs(audio).max()) if len(audio) else 0.0
        if peak < 0.02:
            sys.exit(f"Kokoro returned silence for: {line['text']}")
        # Leave headroom so writing 16-bit samples can never clip.
        audio = audio * min(1.0, 0.9 / peak)
        # Written first, so a finished WAV always has its word times.
        if lang == "hi":
            with open(line["out"] + ".words.json", "w") as f:
                json.dump(words, f)
        # Rename only when complete, so an interrupted run never leaves half a line behind.
        with wave.open(line["out"] + ".part", "wb") as f:
            f.setnchannels(1)
            f.setsampwidth(2)
            f.setframerate(RATE)
            f.writeframes((audio * 32767).astype("<i2").tobytes())
        os.replace(line["out"] + ".part", line["out"])
        print(f"{len(audio) / RATE:.2f}s  {line['text']}", flush=True)


main()
