# /// script
# requires-python = ">=3.12,<3.13"
# dependencies = ["kokoro-onnx==0.6.1"]
# ///
"""Speaks each line into its own WAV file with Kokoro. Any failure stops the run.

stdin: {"models": folder, "voice": name, "lines": [{"text", "speed", "out"}]}
In a text, *word* is stressed and | is a pause (|| a longer one).
"""
import json
import os
import re
import sys
import wave

import numpy as np
import onnxruntime as rt
from kokoro_onnx.tokenizer import Tokenizer
from kokoro_onnx.trim import trim

RATE = 24000
STRESS = 0.7  # a stressed word is spoken at this share of the speed around it
BAR = 0.35  # seconds of silence for each |
# Silence after a sentence, on top of what remains at its edges. Kokoro itself pauses no longer than for a comma.
AFTER = {".": 0.3, "!": 0.35, "?": 0.45, "…": 0.55}
ABBREVIATION = re.compile(r"(?:^|\s)(?:[A-Z]|Mr|Mrs|Ms|Dr|St|No|Jr|Sr|vs|approx)\.$")


def load(path):
    """Opens the model so that it takes one speed per sound instead of one for the whole line.

    The model divides the length of every sound by the speed, so a list works as well as a number. Only its
    description says "exactly one". That is changed in memory; the file stays as it is.
    """
    with open(path, "rb") as f:
        model = bytearray(f.read())
    name = model.rfind(b"\x0a\x05speed")
    size = model.find(b"\x0a\x02\x08\x01", name, name + 30)  # "one dimension, of size 1"
    if name < 0 or size < 0:
        sys.exit("this Kokoro model is built differently, so stress and pauses would not work")
    model[size + 2 : size + 4] = b"\x12\x00"  # "one dimension, of any size"
    options = rt.SessionOptions()
    options.intra_op_num_threads = 2  # this PC has two real cores
    return rt.InferenceSession(bytes(model), options, providers=["CPUExecutionProvider"])


def split(text):
    """The parts between pauses, each with the seconds of silence that follow it."""
    parts, start = [], 0
    for m in re.finditer(r"\s*(\|[|\s]*)|(?<=[.!?…])[\"'”’)]*\s+", text):
        part = text[start : m.start()] + (m.group(0).rstrip() if not m.group(1) else "")
        if not m.group(1) and ABBREVIATION.search(part):
            continue
        end = re.search(r"(\.\.\.|[.!?…])[\"'”’)*]*$", part)
        rest = AFTER["…" if end.group(1) == "..." else end.group(1)] if end else 0.0
        if part.strip():
            parts.append((part.strip(), rest + BAR * (m.group(1) or "").count("|")))
        start = m.end()
    if text[start:].strip():
        parts.append((text[start:].strip(), 0.0))
    # Kokoro ends flat without punctuation. A comma keeps the voice up for what follows a pause.
    closed = [t if re.search(r"[.,!?…;:—][\"'”’)*]*$", t) else t + ("," if i < len(parts) - 1 else ".") for i, (t, _) in enumerate(parts)]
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


def main():
    job = json.loads(sys.stdin.buffer.read())
    session = load(os.path.join(job["models"], "kokoro-v1.0.int8.onnx"))
    styles = np.load(os.path.join(job["models"], "voices-v1.0.bin"))[job["voice"]]
    tokenizer = Tokenizer()
    lang = "en-gb" if job["voice"].startswith("b") else "en-us"
    for line in job["lines"]:
        parts = [(*sounds(tokenizer, text, lang, line["speed"]), rest) for text, rest in split(line["text"])]
        # Kokoro picks the tone of voice by length. The whole line decides, so a short part keeps the same voice.
        style = styles[min(sum(len(p) for p, _, _ in parts), len(styles)) - 1].astype(np.float32)
        audio = []
        for phonemes, speeds, rest in parts:
            tokens = tokenizer.tokenize(phonemes)
            if not tokens or len(tokens) != len(speeds):
                sys.exit(f"Kokoro has no sounds for part of: {line['text']}")
            speed = np.array([line["speed"], *speeds, line["speed"]], dtype=np.float32)
            spoken = np.asarray(session.run(None, {"tokens": [[0, *tokens, 0]], "style": style, "speed": speed})[0]).ravel()
            audio += [trim(spoken)[0], np.zeros(int(rest * RATE), dtype=np.float32)]
        audio = np.concatenate(audio)
        peak = float(np.abs(audio).max()) if len(audio) else 0.0
        if peak < 0.02:
            sys.exit(f"Kokoro returned silence for: {line['text']}")
        # Leave headroom so writing 16-bit samples can never clip.
        audio = audio * min(1.0, 0.9 / peak)
        # Rename only when complete, so an interrupted run never leaves half a line behind.
        with wave.open(line["out"] + ".part", "wb") as f:
            f.setnchannels(1)
            f.setsampwidth(2)
            f.setframerate(RATE)
            f.writeframes((audio * 32767).astype("<i2").tobytes())
        os.replace(line["out"] + ".part", line["out"])
        print(f"{len(audio) / RATE:.2f}s  {line['text']}", flush=True)


main()
