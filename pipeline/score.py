# /// script
# requires-python = ">=3.12,<3.13"
# dependencies = ["numpy==2.4.1"]
# ///
"""Composes an original, quiet score for a science film: a low drone, slow chords, sparse bells and a heartbeat.

uv run --script pipeline/score.py <out.wav> <seconds> <turn> [seed]
`turn` is the second of the film's big reveal. The music tightens toward it, stops for a breath, and is warm after it.
"""
import sys
import wave

import numpy as np

RATE = 48000
out, seconds, turn = sys.argv[1], float(sys.argv[2]), float(sys.argv[3])
rng = np.random.default_rng(int(sys.argv[4]) if len(sys.argv) > 4 else 7)
n = int(seconds * RATE)
t = np.arange(n) / RATE
mix = np.zeros((2, n))


def hz(note):
    return 440 * 2 ** ((note - 69) / 12)


def swell(start, length, rise, fall):
    """0 to 1 and back, with soft ends."""
    x = np.clip(np.minimum((t - start) / rise, (start + length - t) / fall), 0, 1)
    return x * x * (3 - 2 * x)


# D minor and its neighbours before the reveal, the same notes seen from F major after it.
DARK = [[50, 57, 64, 65], [46, 53, 62, 69], [48, 55, 63, 67], [45, 52, 61, 67]]
WARM = [[53, 60, 67, 69], [50, 57, 65, 72], [46, 58, 65, 74], [53, 60, 69, 76]]
SPAN = 7.5


def chord(notes, start, length, bright):
    env = swell(start, length, 2.6, 3.2)
    a, b = np.searchsorted(t, [start, start + length])
    s = slice(max(0, a), b)
    for note in notes:
        for side in (0, 1):
            for detune in (-0.06, 0.05):
                f = hz(note + detune * (1 + side * 0.4))
                phase = rng.uniform(0, 6.28)
                drift = 1 + 0.12 * np.sin(2 * np.pi * rng.uniform(0.05, 0.13) * t[s] + phase)
                for k in range(1, 7):
                    mix[side, s] += env[s] * drift * np.sin(2 * np.pi * f * k * t[s] + phase * k) * bright ** (k - 1) / k * 0.05


def bell(note, start, loud):
    a = int(start * RATE)
    if a >= n:
        return
    x = np.arange(min(n - a, int(4.5 * RATE))) / RATE
    f = hz(note)
    tone = sum(g * np.sin(2 * np.pi * f * m * x) * np.exp(-x / d) for m, g, d in [(1, 1, 1.5), (2.0, 0.45, 0.8), (3.01, 0.2, 0.35), (5.4, 0.08, 0.12)])
    pan = rng.uniform(0.25, 0.75)
    tone *= loud * np.minimum(1, x / 0.004)
    mix[0, a : a + len(x)] += tone * np.sqrt(1 - pan)
    mix[1, a : a + len(x)] += tone * np.sqrt(pan)


for i in range(int(np.ceil(turn / SPAN))):
    chord(DARK[i % 4], i * SPAN - 1, min(SPAN + 3, turn - 0.5 - (i * SPAN - 1)), 0.34 + 0.2 * i * SPAN / turn)
for i in range(int(np.ceil((seconds - turn) / SPAN))):
    chord(WARM[i % 4], turn + i * SPAN + (0 if i else 0.15), SPAN + 3, 0.42)

# The drone breathes, and leaves just before the reveal.
hush = 1 - np.clip(1 - np.abs(t - (turn - 0.35)) / 0.55, 0, 1)
for side in (0, 1):
    mix[side] += 0.16 * np.sin(2 * np.pi * hz(38) * t + side * 0.5) * (0.75 + 0.25 * np.sin(0.42 * t)) * np.where(t < turn, 1, 0.55)
    mix[side] += 0.05 * np.sin(2 * np.pi * hz(26) * t)

beat = 60 / 66
for start in np.arange(1, seconds - 6, beat * 2):
    near = np.interp(start, [0, turn * 0.35, turn - 1, turn, turn + 1, seconds], [0.1, 0.12, 0.5, 0, 0.12, 0.05])
    for at, loud in ((start, 1), (start + 0.26, 0.6)):
        a = int(at * RATE)
        x = np.arange(min(n - a, int(0.5 * RATE))) / RATE
        mix[:, a : a + len(x)] += near * loud * 0.55 * np.sin(2 * np.pi * (46 * x + 1.6 * (1 - np.exp(-x / 0.03)))) * np.exp(-x / 0.12) * np.minimum(1, x / 0.004)

for start in np.arange(2.2, seconds - 4, beat * 4):
    warm = start > turn
    for step in range(2 if warm else 1):
        bell(int(rng.choice([77, 79, 81, 84, 88] if warm else [74, 76, 77, 81])), start + step * beat * 1.5 + rng.uniform(-0.03, 0.03), 0.07 if warm else 0.05)

# A large room: each side rings with its own fading noise.
size = int(3.4 * RATE)
fade = np.exp(-np.arange(size) / RATE / 0.85)
for side in (0, 1):
    noise = np.convolve(rng.normal(size=size), np.ones(9) / 9, "same") * fade
    length = 1 << (n + size).bit_length()
    wet = np.fft.irfft(np.fft.rfft(mix[side], length) * np.fft.rfft(noise / np.sqrt((noise**2).sum()), length), length)[:n]
    mix[side] = 0.62 * mix[side] + 0.5 * wet

mix *= np.where(np.abs(t - turn) < 3, 0.25 + 0.75 * hush, 1)
mix *= np.clip(np.minimum(t / 1.5, (seconds - t) / 3.5), 0, 1)
mix *= 0.7 / np.abs(mix).max()
with wave.open(out, "wb") as f:
    f.setnchannels(2)
    f.setsampwidth(2)
    f.setframerate(RATE)
    f.writeframes((mix.T * 32767).astype("<i2").tobytes())
