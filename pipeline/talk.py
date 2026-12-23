# /// script
# requires-python = ">=3.12,<3.13"
# dependencies = ["onnxruntime==1.23.2", "numpy==2.3.5", "soxr==1.0.0"]
# ///
"""Speaks each Hindi line with Supertonic 3, which talks more freely than Kokoro but does not say when each word is spoken.
The same words said by Kokoro, whose word times are known, are laid over the new recording to find them.

stdin: {"models": folder, "voice": "F1" to "F5" or "M1" to "M5", "lines": [{"text", "speed", "out", "guide", "take"}]}
With "take", a finished 24 kHz recording of the line, nothing is spoken or changed: only its word times are found.
Writes a WAV and its word times, the same as speak.py. In a text, | is a pause; the stars for stress are left out, since
this voice places its own stress.
"""
import json
import os
import re
import sys
import wave
from unicodedata import normalize

import numpy as np
import onnxruntime as rt
import soxr

RATE = 24000
BAR = 0.35  # seconds of silence for each |, as in speak.py
STEPS = 16  # how often the sound is refined; more takes longer and changes little
HOP = 240  # 10 ms


def mel(audio):
    """What the ear hears, 100 times a second, free of loudness and of the speaker's own colour."""
    size = 1024
    padded = np.pad(audio, size // 2)
    frames = np.lib.stride_tricks.sliding_window_view(padded, size)[::HOP] * np.hanning(size)
    power = np.abs(np.fft.rfft(frames)) ** 2
    to = lambda hz: 2595 * np.log10(1 + hz / 700)
    edges = 700 * (10 ** (np.linspace(to(80), to(7600), 42) / 2595) - 1)
    hz = np.fft.rfftfreq(size, 1 / RATE)
    bank = np.array([np.clip(np.minimum((hz - a) / (b - a), (c - hz) / (c - b)), 0, None) for a, b, c in zip(edges, edges[1:], edges[2:])])
    log = np.log(power @ bank.T + 1e-4)
    shape = np.fft.rfft(log, axis=1).real[:, 1:14]
    return np.hstack([(shape - shape.mean(0)) / (shape.std(0) + 1e-6), 2 * (log.mean(1, keepdims=True) - log.mean()) / log.std()])


def follow(a, b):
    """For each frame of a, the frame of b that says the same thing (dynamic time warping, one diagonal at a time)."""
    far = np.sqrt(np.maximum(0, (a**2).sum(1)[:, None] + (b**2).sum(1)[None] - 2 * a @ b.T))
    n, m = far.shape
    cost = np.full((n + 1, m + 1), np.inf)
    cost[0, 0] = 0
    for k in range(2, n + m + 1):
        i = np.arange(max(1, k - m), min(n, k - 1) + 1)
        j = k - i
        cost[i, j] = far[i - 1, j - 1] + np.minimum(cost[i - 1, j - 1], np.minimum(cost[i - 1, j], cost[i, j - 1]))
    at, i, j = np.zeros(n), n, m
    while i and j:
        at[i - 1] = j - 1
        i, j = min(((i - 1, j - 1), (i - 1, j), (i, j - 1)), key=lambda c: cost[c])
    return at


def spoken(audio):
    """The 10 ms steps in which something is said. Two voices pause in different places, so only their speech is compared."""
    level = np.sqrt(np.convolve(audio**2, np.ones(HOP * 3) / (HOP * 3), "same"))[::HOP]
    return np.flatnonzero(level > 0.03 * np.percentile(level, 95))


def times(guide, audio, words):
    """When each word of the guide is said in the audio, in seconds."""
    mine, theirs = spoken(audio), spoken(guide)
    # The last frame of mel() may lie past the end of the sound.
    at = mine[follow(mel(guide)[theirs], mel(audio)[mine]).astype(int)]
    step = lambda s: min(len(theirs) - 1, int(np.searchsorted(theirs, s * RATE / HOP)))
    found = []
    for start, end in words:
        first = step(start)
        found.append([float(at[first]) * HOP / RATE, float(at[max(first, step(end) - 1)] + 1) * HOP / RATE])
    return found


def rest(audio, words, bars):
    """Lengthens the pause after the given words. The line is spoken in one go first: short pieces on their own come out hurried."""
    for i, n in sorted(bars.items(), reverse=True):
        a, b = (int(s * RATE) for s in ((words[i][0] + words[i][1]) / 2, sum(words[i + 1]) / 2))
        near = np.convolve(np.abs(audio[a:b]), np.ones(HOP * 5), "same")
        cut = a + int(np.median(np.flatnonzero(near <= near.min() * 1.5 + 1e-6)))
        silence = np.zeros(int(BAR * n * RATE), dtype=audio.dtype)
        audio = np.concatenate([audio[:cut], silence, audio[cut:]])
        words = [[t + (BAR * n if t * RATE >= cut else 0) for t in w] for w in words]
    return audio, words


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    job = json.loads(sys.stdin.buffer.read())
    folder = job["models"]
    options = rt.SessionOptions()
    options.intra_op_num_threads = 2  # this PC has two real cores
    part = {} if all(line.get("take") for line in job["lines"]) else {n: rt.InferenceSession(os.path.join(folder, "onnx", f"{n}.onnx"), options, providers=["CPUExecutionProvider"]) for n in ("duration_predictor", "text_encoder", "vector_estimator", "vocoder")}
    read = lambda *p: json.load(open(os.path.join(folder, *p), encoding="utf-8"))
    config, letters, style = read("onnx", "tts.json"), read("onnx", "unicode_indexer.json"), read("voice_styles", f"{job['voice']}.json")
    tone, pace = (np.array(style[k]["data"], dtype=np.float32).reshape(style[k]["dims"]) for k in ("style_ttl", "style_dp"))
    made = config["ae"]["sample_rate"]
    squeeze = config["ttl"]["chunk_compress_factor"]
    chunk, depth = config["ae"]["base_chunk_size"] * squeeze, config["ttl"]["latent_dim"] * squeeze

    def say(text, speed, noise):
        ids = [letters[ord(c)] for c in f"<hi>{normalize('NFKD', text)}</hi>"]
        if min(ids) < 0:
            sys.exit(f"Supertonic does not know a letter in: {text}")
        ids = np.array([ids], dtype=np.int64)
        mask = np.ones((1, 1, ids.shape[1]), dtype=np.float32)
        seconds = float(part["duration_predictor"].run(None, {"text_ids": ids, "style_dp": pace, "text_mask": mask})[0][0]) / speed
        meaning = part["text_encoder"].run(None, {"text_ids": ids, "style_ttl": tone, "text_mask": mask})[0]
        n = int(np.ceil(seconds * made / chunk))
        x = noise.standard_normal((1, depth, n)).astype(np.float32)
        for i in range(STEPS):
            x = part["vector_estimator"].run(None, {"noisy_latent": x, "text_emb": meaning, "style_ttl": tone, "text_mask": mask, "latent_mask": np.ones((1, 1, n), dtype=np.float32), "current_step": np.array([i], dtype=np.float32), "total_step": np.array([STEPS], dtype=np.float32)})[0]
        return soxr.resample(part["vocoder"].run(None, {"latent": x})[0].ravel()[: int(seconds * made)], made, RATE)

    for line in job["lines"]:
        noise = np.random.default_rng(2)  # the same words always give the same recording
        text, bars, said = line["text"].replace("*", ""), {}, 0
        for piece, marks in re.findall(r"([^|]+)([|\s]*)", text):
            said += len(piece.split())
            if "|" in marks:
                bars[said - 1] = marks.count("|")
        if line.get("take"):
            with wave.open(line["take"], "rb") as f:
                if (f.getframerate(), f.getnchannels(), f.getsampwidth()) != (RATE, 1, 2):
                    sys.exit(f"{line['take']} must be 24 kHz, mono, 16 bit")
                audio, bars = np.frombuffer(f.readframes(f.getnframes()), dtype=np.int16) / 32768, {}
        else:
            audio = say(" ".join(text.replace("|", " ").replace("-", " ").split()), line["speed"], noise)
        loud = np.flatnonzero(np.abs(audio) > 0.01)
        if not len(loud):
            sys.exit(f"Only silence for: {line['text']}")
        if not line.get("take"):
            audio = audio[max(0, loud[0] - 480) : loud[-1] + 1200]
            audio = audio * min(1.0, 0.9 / float(np.abs(audio).max()))
        with wave.open(line["guide"], "rb") as f:
            guide = np.frombuffer(f.readframes(f.getnframes()), dtype=np.int16) / 32768
        with open(line["guide"] + ".words.json") as f:
            words = times(guide, audio, json.load(f))
        audio, words = rest(audio, words, {i: n for i, n in bars.items() if i < len(words) - 1})
        with open(line["out"] + ".words.json", "w") as f:
            json.dump(words, f)
        with wave.open(line["out"] + ".part", "wb") as f:
            f.setnchannels(1)
            f.setsampwidth(2)
            f.setframerate(RATE)
            f.writeframes((audio * 32767).astype("<i2").tobytes())
        os.replace(line["out"] + ".part", line["out"])
        print(f"{len(audio) / RATE:.2f}s  {line['text']}", flush=True)


def check():
    """Two "voices" say the same three tones; the second is slower, higher and pauses where the first does not."""
    tone = lambda s, hz: 0.5 * np.sin(2 * np.pi * hz * np.arange(int(s * RATE)) / RATE) * np.hanning(int(s * RATE)) ** 0.1
    guide = np.concatenate([tone(0.4, 300), tone(0.4, 900), tone(0.4, 2500)])
    audio = np.concatenate([tone(0.6, 330), np.zeros(RATE // 2), tone(0.5, 990), tone(0.5, 2700)])
    words = times(guide, audio, [[0, 0.4], [0.4, 0.8], [0.8, 1.2]])
    assert np.allclose(words, [[0, 0.6], [1.1, 1.6], [1.6, 2.1]], atol=0.12), words
    longer, moved = rest(audio, words, {0: 2})
    assert abs(len(longer) - len(audio) - 2 * BAR * RATE) <= 2, len(longer)
    assert np.allclose(moved[0], words[0]) and np.allclose(np.subtract(moved[1:], words[1:]), 2 * BAR), moved


if __name__ == "__main__":
    check() if "--check" in sys.argv else main()
