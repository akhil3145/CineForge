# /// script
# requires-python = ">=3.12,<3.13"
# dependencies = ["faster-whisper==1.2.1", "av<17"]
# ///
# av is held back: version 19 removed an option that faster-whisper 1.2.1 still passes.
"""Writes down what is actually said in each WAV, with word times. It never sees the script.

stdin: {"model": folder, "language": "en" or "hi", "files": [path]}
stdout: one list of {"text", "start", "end"} per file, in seconds from the start of that file
"""
import json
import sys

import numpy as np
from faster_whisper import WhisperModel, decode_audio

RATE = 16000
GAP = 1.0  # silence between files, so words cannot run together
FULL = 28.0  # Whisper reads 30 s at a time, so filling a window saves most of the work

sys.stdout.reconfigure(encoding="utf-8")
job = json.loads(sys.stdin.buffer.read())
WINDOW = FULL if job["language"] == "en" else 0.0  # in Hindi it skips sentences when several recordings share a window
model = WhisperModel(job["model"], device="cpu", compute_type="int8", cpu_threads=2)
# The model for all languages can fall into repeating itself in Hindi, and then tries again and again. One try, no repeats.
STRICT = {} if job["language"] == "en" else {"temperature": 0.0, "beam_size": 2, "no_repeat_ngram_size": 5, "max_new_tokens": 200}
clips = [decode_audio(f, sampling_rate=RATE) for f in job["files"]]
heard = [[] for _ in clips]



def listen(group):
    """Transcribes (index, seconds from the start) pairs as one recording."""
    silence = np.zeros(int(GAP * RATE), dtype=np.float32)
    # No silence after the last clip: at the end of a recording Whisper tends to "hear" phrases such as
    # "Thanks for watching!" that nobody said.
    audio = np.concatenate([part for i, _ in group for part in (clips[i], silence)][:-1])
    segments, _ = model.transcribe(
        audio, language=job["language"], word_timestamps=True, condition_on_previous_text=False, **STRICT
    )
    for word in (w for s in segments for w in s.words):
        middle = (word.start + word.end) / 2
        # The last file that starts before the middle of the word (allowing half the gap).
        i, offset = [g for g in group if g[1] - GAP / 2 <= middle or g is group[0]][-1]
        heard[i].append(
            {"text": word.word.strip(), "start": word.start - offset, "end": word.end - offset}
        )


groups, used = [[]], 0.0
for i, clip in enumerate(clips):
    seconds = len(clip) / RATE + GAP
    if groups[-1] and used + seconds > WINDOW:
        groups.append([])
        used = 0.0
    groups[-1].append((i, used))
    used += seconds

for group in groups:
    listen(group)
# Whisper skips a sentence that comes several times in one recording, so silence is checked again alone.
for i in range(len(clips)):
    if not heard[i]:
        listen([(i, 0.0)])

print(json.dumps(heard))
