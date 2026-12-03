"""Master Vivian's short Mandarin prompts at production time. Poems and stories have their own timing."""
import re
import subprocess
from dataclasses import dataclass

import imageio_ffmpeg
import numpy as np


@dataclass
class Timing:
    first: int
    last: int
    cuts: list
    target_seconds: float
    tempo: float


def measure(wave, rate, key, spoken):
    hop = round(rate * .01)
    frames = np.pad(wave, (0, -len(wave) % hop)).reshape(-1, hop)
    rms = np.sqrt(np.mean(frames ** 2, axis=1))
    if rms.max() < .004:
        raise ValueError(f"Silent prompt: {key}")
    audible = rms > max(.00085, rms.max() * .015)
    first, last = np.flatnonzero(audible)[[0, -1]]
    start, end = first * hop, min(len(wave), (last + 1) * hop)

    # Keep a separate beat for a model word such as “山，青山的山”.
    model_word = key.startswith(("primer/word-", "primer/built-", "primer/number-", "primer/total-"))
    phrase = spoken.strip().rstrip("。，、！？,.!?…；; ")
    syllables = len(re.findall(r"[\u3400-\u9fff0-9]", phrase))
    if not syllables:
        raise ValueError(f"Missing spoken text for {key}")
    commas = len(re.findall(r"[，、,·]", phrase))
    sentences = len(re.findall(r"[。！？.!?；;]", phrase))
    target = (.30 if model_word else .275) * syllables + .28
    target += (.30 if model_word else .21) * commas + .32 * sentences
    gap_limit = .24
    if model_word:
        gap_limit = .48
    elif sentences:
        gap_limit = .43
    elif commas:
        gap_limit = .31

    # Cut only the middle of a genuinely quiet interval. Keep consonant releases and attacks.
    quiet = rms < max(.0004, rms.max() * .009)
    edges = np.diff(quiet.astype(np.int8), prepend=0, append=0)
    cuts = []
    for a, b in zip(np.flatnonzero(edges == 1), np.flatnonzero(edges == -1)):
        if a <= first or b > last or (b - a) * hop / rate < gap_limit + .055:
            continue
        margin = round(gap_limit * rate / 2)
        cuts.append((a * hop + margin, b * hop - margin))
    span = (end - start - sum(b - a for a, b in cuts)) / rate
    ratio = span / target
    tempo = 1.
    if ratio > 1.14:
        tempo = ratio / 1.04
    elif ratio < .86:
        tempo = ratio / .96
    return Timing(start, end, cuts, target, tempo)


def master(wave, rate, timing):
    # Small margins retain quiet consonants and the original decay at the end of the phrase.
    start = max(0, timing.first - round(.055 * rate))
    end = min(len(wave), timing.last + round(.105 * rate))
    sections = []
    for left, right in timing.cuts:
        sections.append(wave[start:left])
        start = right
    sections.append(wave[start:end])
    spoken = np.concatenate(sections)
    if timing.tempo != 1.:
        data = subprocess.check_output([
            imageio_ffmpeg.get_ffmpeg_exe(), "-v", "error", "-f", "f32le", "-ar", str(rate),
            "-ac", "1", "-i", "pipe:0", "-af", f"atempo={timing.tempo:.5f}", "-f", "f32le", "pipe:1",
        ], input=spoken.astype("<f4").tobytes())
        spoken = np.frombuffer(data, dtype="<f4")
    return np.pad(spoken, (round(.075 * rate), round(.19 * rate)))
