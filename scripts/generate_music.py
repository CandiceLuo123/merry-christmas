#!/usr/bin/env python3
"""Generate the original background track for the site.

"雪落平安夜" (Snowfall on Christmas Eve) — a music-box lullaby in F major,
4/4, 76 BPM, 32 bars, composed and synthesized from scratch with numpy/scipy.
The reverb tail is folded back onto the opening so the file loops seamlessly.
"""
from __future__ import annotations

import math
import re
import subprocess
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "assets" / "audio"
OUT_DIR.mkdir(parents=True, exist_ok=True)

SR = 44100
BPM = 76.0
BEAT = 60.0 / BPM
BAR = 4 * BEAT
BARS = 32
TAIL = 11.0
N_LOOP = int(round(BARS * BAR * SR))
N_TOTAL = int(round((BARS * BAR + TAIL) * SR))

rng = np.random.default_rng(20261225)


def fft_filter(x: np.ndarray, kind: str, cutoff, order: int = 2) -> np.ndarray:
    """Zero-phase Butterworth-magnitude filter applied in the frequency domain."""
    x = np.asarray(x, dtype=np.float64)
    n = x.shape[0]
    spec = np.fft.rfft(x, axis=0)
    freqs = np.fft.rfftfreq(n, 1.0 / SR)
    f = np.maximum(freqs, 1e-9)
    if kind == "lowpass":
        mag = 1.0 / np.sqrt(1.0 + (f / cutoff) ** (2 * order))
    elif kind == "highpass":
        mag = 1.0 / np.sqrt(1.0 + (cutoff / f) ** (2 * order))
        mag[0] = 0.0
    elif kind == "bandpass":
        lo, hi = cutoff
        mag = (1.0 / np.sqrt(1.0 + (lo / f) ** (2 * order))) * (1.0 / np.sqrt(1.0 + (f / hi) ** (2 * order)))
        mag[0] = 0.0
    else:
        raise ValueError(kind)
    if spec.ndim == 2:
        mag = mag[:, None]
    return np.fft.irfft(spec * mag, n=n, axis=0)


def fftconvolve_full(a: np.ndarray, b: np.ndarray) -> np.ndarray:
    full = len(a) + len(b) - 1
    n = 1 << (full - 1).bit_length()
    out = np.fft.irfft(np.fft.rfft(a, n) * np.fft.rfft(b, n), n=n)[:full]
    return out


# --------------------------------------------------------------------------
# Helpers
# --------------------------------------------------------------------------
def midi_of(name: str) -> int:
    m = re.fullmatch(r"([A-G])([#b]?)(-?\d)", name)
    if not m:
        raise ValueError(f"bad note: {name}")
    step, acc, octave = m.groups()
    base = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}[step]
    base += {"": 0, "#": 1, "b": -1}[acc]
    return 12 * (int(octave) + 1) + base


def hz(name_or_midi) -> float:
    m = midi_of(name_or_midi) if isinstance(name_or_midi, str) else name_or_midi
    return 440.0 * 2.0 ** ((m - 69) / 12.0)


def bar_t(bar: int, beat: float = 0.0) -> float:
    """bar is 1-based, beat is 0-based within the bar."""
    return ((bar - 1) * 4 + beat) * BEAT


class Stereo:
    def __init__(self) -> None:
        self.buf = np.zeros((N_TOTAL, 2), dtype=np.float64)

    def add(self, sig: np.ndarray, t: float, pan: float = 0.0, gain: float = 1.0) -> None:
        """Add a mono or stereo signal starting at t seconds. pan in [-1, 1]."""
        i0 = int(round(t * SR))
        if i0 < 0:
            sig = sig[-i0:]
            i0 = 0
        if len(sig) == 0 or i0 >= N_TOTAL:
            return
        if sig.ndim == 1:
            left = math.sqrt((1.0 - pan) * 0.5)
            right = math.sqrt((1.0 + pan) * 0.5)
            st = np.stack([sig * left * math.sqrt(2), sig * right * math.sqrt(2)], axis=1)
        else:
            st = sig
        n = min(len(st), N_TOTAL - i0)
        if n <= 0:
            return
        self.buf[i0:i0 + n] += st[:n] * gain

    def rms(self) -> float:
        return float(np.sqrt(np.mean(self.buf[:N_LOOP] ** 2)))

    def peak(self) -> float:
        return float(np.max(np.abs(self.buf[:N_LOOP])))


# --------------------------------------------------------------------------
# Chord definitions
# --------------------------------------------------------------------------
CHORDS: dict[str, dict] = {
    "Fmaj9": {"bass": "F2", "pad": ["F3", "A3", "C4", "E4", "G4"], "arp": ["F3", "C4", "E4", "G4", "A4", "C5"]},
    "F": {"bass": "F2", "pad": ["F3", "A3", "C4", "F4"], "arp": ["F3", "C4", "F4", "A4", "C5", "F5"]},
    "C/E": {"bass": "E2", "pad": ["E3", "G3", "C4", "E4"], "arp": ["E3", "G3", "C4", "E4", "G4", "C5"]},
    "Dm7": {"bass": "D2", "pad": ["D3", "F3", "A3", "C4"], "arp": ["D3", "A3", "C4", "F4", "A4", "D5"]},
    "Bbmaj7": {"bass": "Bb1", "pad": ["Bb2", "F3", "A3", "D4"], "arp": ["Bb2", "F3", "A3", "D4", "F4", "A4"]},
    "F/A": {"bass": "A2", "pad": ["A2", "F3", "C4", "F4"], "arp": ["A2", "F3", "C4", "F4", "A4", "C5"]},
    "Bb": {"bass": "Bb1", "pad": ["Bb2", "F3", "Bb3", "D4"], "arp": ["Bb2", "F3", "Bb3", "D4", "F4", "Bb4"]},
    "Gm7": {"bass": "G2", "pad": ["G3", "Bb3", "D4", "F4"], "arp": ["G3", "Bb3", "D4", "F4", "G4", "Bb4"]},
    "C7sus4": {"bass": "C2", "pad": ["C3", "G3", "Bb3", "F4"], "arp": ["C3", "G3", "Bb3", "F4", "G4", "C5"]},
    "C": {"bass": "C2", "pad": ["C3", "G3", "C4", "E4"], "arp": ["C3", "G3", "C4", "E4", "G4", "C5"]},
    "Am7": {"bass": "A2", "pad": ["A2", "E3", "A3", "C4", "G4"], "arp": ["A2", "E3", "A3", "C4", "E4", "G4"]},
}

PROGRESSION = [
    # Intro (1-4)
    "Fmaj9", "Fmaj9", "Bbmaj7", "C7sus4",
    # A (5-12)
    "F", "C/E", "Dm7", "Bbmaj7", "F/A", "Bb", "Gm7", "C7sus4",
    # B (13-20)
    "Bb", "C", "Am7", "Dm7", "Bb", "C", "F/A", "Bb",
    # A' (21-28)
    "F", "C/E", "Dm7", "Bbmaj7", "F/A", "Bb", "Gm7", "C7sus4",
    # Outro (29-32)
    "F", "Bbmaj7", "F/A", "C7sus4",
]
assert len(PROGRESSION) == BARS

SECTIONS = {
    "intro": {"bars": range(1, 5), "arp": 0.26, "pad": 0.19, "bass": 0.28, "lead": 0.46, "bells": 0.0},
    "A": {"bars": range(5, 13), "arp": 0.22, "pad": 0.245, "bass": 0.40, "lead": 0.70, "bells": 0.0},
    "B": {"bars": range(13, 21), "arp": 0.27, "pad": 0.28, "bass": 0.44, "lead": 0.76, "bells": 3.4},
    "A2": {"bars": range(21, 29), "arp": 0.30, "pad": 0.295, "bass": 0.45, "lead": 0.76, "bells": 4.2},
    "outro": {"bars": range(29, 33), "arp": 0.22, "pad": 0.225, "bass": 0.33, "lead": 0.55, "bells": 0.0},
}


def section_of(bar: int) -> tuple[str, dict]:
    for name, info in SECTIONS.items():
        if bar in info["bars"]:
            return name, info
    raise ValueError(bar)


# --------------------------------------------------------------------------
# Instruments
# --------------------------------------------------------------------------
def synth_lead(freq: float, dur_beats: float, vel: float = 1.0, warm: float = 0.34) -> np.ndarray:
    """Music box + soft celesta body. Returns mono."""
    dur = dur_beats * BEAT
    tail = 3.2
    n = int((dur + tail) * SR)
    t = np.arange(n) / SR

    # comb-tine partials (slightly inharmonic)
    partials = [(1.0, 1.00), (2.004, 0.34), (3.012, 0.17), (4.16, 0.10), (5.43, 0.06), (6.82, 0.032), (8.31, 0.016)]
    base_tau = float(np.clip(1.55 * (523.25 / freq) ** 0.32, 0.62, 2.1))
    x = np.zeros(n)
    for ratio, amp in partials:
        tau = base_tau / (1.0 + 0.95 * (ratio - 1.0))
        x += amp * np.sin(2 * np.pi * freq * ratio * t + rng.uniform(0, 2 * np.pi)) * np.exp(-t / tau)
    # soft celesta body (slower decay, warm fundamental)
    x += warm * np.sin(2 * np.pi * freq * t + 0.2) * np.exp(-t / (base_tau * 1.55))
    x += warm * 0.22 * np.sin(2 * np.pi * freq * 2 * t + 0.4) * np.exp(-t / (base_tau * 0.85))

    # hammer transient
    click_n = int(0.012 * SR)
    click = rng.standard_normal(click_n) * np.exp(-np.arange(click_n) / (0.0025 * SR))
    click = fft_filter(click, "highpass", 2200, order=2)
    x[:click_n] += click * 0.18

    attack = np.clip(t / 0.006, 0, 1)
    x *= attack
    # release-after-duration fade (let ring die naturally, but damp after note ends a bit)
    release_start = max(dur + 0.25, dur * 1.15)
    fade = np.ones(n)
    fade_mask = t > release_start
    fade[fade_mask] = np.exp(-(t[fade_mask] - release_start) / 0.9)
    x *= fade
    # end fade to avoid clicks
    end_start = int((dur + tail - 0.15) * SR)
    x[end_start:] *= np.linspace(1, 0, n - end_start)
    return x * vel


def synth_pluck(freq: float, vel: float = 1.0, bright: float = 1.0) -> np.ndarray:
    """Harp / celesta arpeggio pluck."""
    tail = 2.6
    n = int(tail * SR)
    t = np.arange(n) / SR
    tau = float(np.clip(1.25 * (330.0 / freq) ** 0.28, 0.45, 1.7))
    x = np.zeros(n)
    partials = [(1.0, 1.0), (2.0, 0.26 * bright), (3.0, 0.09 * bright), (4.02, 0.045 * bright), (5.03, 0.018 * bright)]
    for i, (ratio, amp) in enumerate(partials):
        if freq * ratio > 9000:
            continue
        x += amp * np.sin(2 * np.pi * freq * ratio * t + i * 0.7) * np.exp(-t / (tau / (1 + 0.45 * i)))
    # tiny finger noise
    cn = int(0.008 * SR)
    nt = np.arange(cn) / SR
    x[:cn] += rng.standard_normal(cn) * np.exp(-nt / 0.0018) * np.clip(nt / 0.0012, 0, 1) * 0.05
    x *= np.clip(t / 0.004, 0, 1)
    x[-int(0.12 * SR):] *= np.linspace(1, 0, int(0.12 * SR))
    return x * vel


def synth_pad(freq: float, dur_s: float, amps: list[float], detunes: list[float]) -> np.ndarray:
    """Warm string pad voice, returns stereo (n,2) with width from detune."""
    attack, release = 0.85, 1.9
    total = dur_s + release
    n = int(total * SR)
    t = np.arange(n) / SR
    base_phase = rng.uniform(0, 2 * np.pi)
    harmonics = [(1, 1.0), (2, 0.48), (3, 0.25), (4, 0.13), (5, 0.07), (6, 0.035), (7, 0.018)]
    lfo = 1.0 + 0.035 * np.sin(2 * np.pi * 4.7 * t + rng.uniform(0, 6.28))
    left = np.zeros(n)
    right = np.zeros(n)
    for amp, cents in zip(amps, detunes):
        f = freq * 2.0 ** (cents / 1200.0)
        v = np.zeros(n)
        for h, ha in harmonics:
            if f * h > 7500:
                continue
            ph = base_phase * h + h * 0.31 + cents * 0.02
            v += ha * np.sin(2 * np.pi * f * h * t + ph)
        weight = amp
        if cents < 0:
            left += v * weight * 0.78
            right += v * weight * 0.34
        else:
            left += v * weight * 0.34
            right += v * weight * 0.78
    env = np.ones(n)
    na = int(attack * SR)
    env[:na] = 0.5 - 0.5 * np.cos(np.pi * np.arange(na) / na)
    nr = int(release * SR)
    env[-nr:] = 0.5 + 0.5 * np.cos(np.pi * np.arange(nr) / nr)
    env *= lfo
    return np.stack([left * env, right * env], axis=1)


def synth_bass(freq: float, dur_s: float, vel: float = 1.0) -> np.ndarray:
    n = int((dur_s + 0.45) * SR)
    t = np.arange(n) / SR
    env = np.ones(n)
    env *= 0.55 + 0.45 * np.exp(-t / 0.9)  # gentle decay to sustain
    x = np.sin(2 * np.pi * freq * t) * env
    x += 0.28 * np.sin(2 * np.pi * 2 * freq * t + 0.2) * env
    x += 0.08 * np.sin(2 * np.pi * 3 * freq * t + 0.4) * np.exp(-t / 1.2)
    na = int(0.03 * SR)
    x[:na] *= np.linspace(0, 1, na)
    rel = int(0.35 * SR)
    x[-rel:] *= 0.5 + 0.5 * np.cos(np.pi * np.arange(rel) / rel)
    end = int(0.04 * SR)
    x[-end:] *= np.linspace(1, 0, end)
    return x * vel


def synth_jingle(amp: float = 1.0) -> np.ndarray:
    """A small sleigh-bell shake (several tiny metal collisions)."""
    total = 0.22
    n = int(total * SR)
    x = np.zeros(n)
    for start, g in [(0.0, 1.0), (0.028, 0.72), (0.055, 0.88), (0.088, 0.42)]:
        cn = int(0.11 * SR)
        tt = np.arange(cn) / SR
        noise = rng.standard_normal(cn)
        noise = fft_filter(noise, "bandpass", (4300, 10500), order=2)
        # metallic resonances
        metal = np.zeros(cn)
        for f in rng.uniform(5200, 8800, 4):
            metal += np.sin(2 * np.pi * f * tt + rng.uniform(0, 6.28)) * np.exp(-tt / rng.uniform(0.018, 0.04))
        burst = (noise * 0.85 + metal * 0.16) * np.exp(-tt / 0.034)
        burst[: int(0.0015 * SR)] *= np.linspace(0, 1, int(0.0015 * SR))
        i0 = int(start * SR)
        m = min(cn, n - i0)
        x[i0:i0 + m] += burst[:m] * g
    return x * amp


# --------------------------------------------------------------------------
# Score
# --------------------------------------------------------------------------
A_PHRASE: dict[int, list[tuple[str, float, float]]] = {
    5: [("C5", 0, 1), ("F5", 1, 1.5), ("A5", 2.5, 0.75), ("G5", 3.25, 0.75)],
    6: [("G5", 0, 2), ("E5", 2, 1), ("C5", 3, 1)],
    7: [("D5", 0, 0.5), ("F5", 0.5, 0.5), ("A5", 1, 1.5), ("D6", 2.5, 1), ("C6", 3.5, 0.5)],
    8: [("Bb5", 0, 1.75), ("A5", 1.75, 0.75), ("G5", 2.5, 0.5), ("F5", 3, 1)],
    9: [("C5", 0, 1), ("F5", 1, 0.5), ("A5", 1.5, 1), ("C6", 2.5, 1.5)],
    10: [("D6", 0, 1), ("C6", 1, 1), ("Bb5", 2, 1), ("A5", 3, 0.5), ("G5", 3.5, 0.5)],
    11: [("Bb5", 0, 1.5), ("A5", 1.5, 0.5), ("G5", 2, 1), ("F5", 3, 0.5), ("D5", 3.5, 0.5)],
    12: [("G5", 0, 1), ("C6", 1, 1.5), ("Bb5", 2.5, 0.5), ("G5", 3, 1)],
}

B_PHRASE: dict[int, list[tuple[str, float, float]]] = {
    13: [("D6", 0, 1), ("C6", 1, 0.5), ("Bb5", 1.5, 0.5), ("A5", 2, 1), ("F5", 3, 1)],
    14: [("G5", 0, 1), ("E5", 1, 0.5), ("G5", 1.5, 0.5), ("C6", 2, 1.5), ("G5", 3.5, 0.5)],
    15: [("A5", 0, 1.5), ("G5", 1.5, 0.5), ("E5", 2, 1), ("C5", 3, 1)],
    16: [("D5", 0, 1), ("F5", 1, 1), ("A5", 2, 1), ("D6", 3, 1)],
    17: [("D6", 0, 1), ("Bb5", 1, 1), ("F5", 2, 1.5), ("G5", 3.5, 0.5)],
    18: [("E5", 0, 1), ("G5", 1, 1), ("C6", 2, 1.5), ("A5", 3.5, 0.5)],
    19: [("A5", 0, 1), ("C6", 1, 1), ("A5", 2, 1), ("F5", 3, 1)],
    20: [("Bb5", 0, 2), ("A5", 2, 0.5), ("G5", 2.5, 0.5), ("F5", 3, 0.5), ("G5", 3.5, 0.5)],
}

INTRO_PHRASE: dict[int, list[tuple[str, float, float]]] = {
    1: [("C5", 0, 1), ("E5", 1.5, 1), ("G5", 2.5, 1.5)],
    2: [("A5", 0, 1), ("C6", 1, 1.5), ("G5", 2.5, 1.5)],
    3: [("D5", 1, 1), ("F5", 2, 1), ("A5", 3, 1)],
    4: [("G5", 0, 1), ("F5", 1, 1), ("C5", 2, 1.5), ("D5", 3.5, 0.5)],
}

OUTRO_PHRASE: dict[int, list[tuple[str, float, float]]] = {
    29: [("C5", 0, 1), ("F5", 1, 1), ("A5", 2, 2)],
    30: [("Bb5", 0, 1), ("D6", 1, 1), ("C6", 2, 1), ("A5", 3, 1)],
    31: [("C6", 0, 1.5), ("A5", 1.5, 0.5), ("F5", 2, 2)],
    32: [("G5", 0, 1), ("F5", 1, 1), ("C5", 2, 2)],
}

ARP_PATTERNS = {
    "intro": [0, 1, 2, 3, 4, 3, 2, 1],
    "A": [0, 1, 2, 3, 4, 3, 2, 1],
    "B": [0, 2, 1, 3, 2, 4, 3, 2],
    "A2": [0, 1, 2, 3, 4, 5, 4, 3],
    "outro": [0, 1, 2, 3, 4, 3, 2, 1],
}


def render_stems() -> dict[str, Stereo]:
    lead = Stereo()
    pad = Stereo()
    arp = Stereo()
    bass = Stereo()
    bells = Stereo()

    # ---- lead melody ----
    phrases: dict[int, list[tuple[str, float, float]]] = {}
    phrases.update(INTRO_PHRASE)
    phrases.update(A_PHRASE)
    phrases.update(B_PHRASE)
    # A' = A with an added lower-octave double + small sparkle grace notes
    for b, notes in A_PHRASE.items():
        phrases[b + 16] = notes
    phrases.update(OUTRO_PHRASE)

    lead_index = 0
    for bar in sorted(phrases):
        sec, info = section_of(bar)
        chord = PROGRESSION[bar - 1]
        for (note, beat, dur_beats) in phrases[bar]:
            freq = hz(note)
            accent = 1.0 if beat == 0 else (0.88 if beat == 2.0 else 0.8)
            if dur_beats >= 1.5:
                accent = max(accent, 0.9)
            hum_t = rng.uniform(-0.004, 0.004)
            if bar == 1 and beat == 0:
                hum_t = abs(hum_t)  # never trim the very first attack of the loop
            # slight swing: very subtle late placement for off-beat eighths
            swing = 0.012 if abs((beat * 2) % 2 - 1) < 1e-6 else 0.0
            vel = info["lead"] * accent * rng.uniform(0.94, 1.03)
            pan = 0.12 * math.sin(lead_index * 1.7)
            sig = synth_lead(freq, dur_beats, vel=vel)
            lead.add(sig, bar_t(bar, beat) + hum_t + swing, pan=pan)
            if sec == "A2":
                # warm lower-octave double, like a second music-box comb
                sig2 = synth_lead(freq / 2.0, dur_beats, vel=vel * 0.27, warm=0.5)
                lead.add(sig2, bar_t(bar, beat) + hum_t + 0.012, pan=-0.25)
                # tiny octave-up sparkle on long notes
                if dur_beats >= 1.5:
                    sig3 = synth_lead(freq * 2.0, 0.5, vel=vel * 0.085, warm=0.2)
                    lead.add(sig3, bar_t(bar, beat) + min(dur_beats * 0.5, 0.8) * BEAT, pan=0.35)
            lead_index += 1

    # ---- pads ----
    for bar in range(1, BARS + 1):
        sec, info = section_of(bar)
        chord = CHORDS[PROGRESSION[bar - 1]]
        dur_s = BAR
        pad_notes = chord["pad"]
        # intro first chord fades in; everything else normal
        for j, note in enumerate(pad_notes):
            f = hz(note)
            weight = 1.0 if j == 0 else (0.82 if j == len(pad_notes) - 1 else 0.9)
            # two detuned layers per note + subtle octave shimmer on top voice
            amps = [weight * 0.52, weight * 0.40, weight * 0.17]
            det = [-5.5, 5.0, 0.0]
            voice = synth_pad(f, dur_s, amps, det) * info["pad"]
            # gentle fade in over first bar of the piece
            if bar == 1:
                fade_n = min(len(voice), int(2.4 * SR))
                voice[:fade_n] *= np.linspace(0.0, 1.0, fade_n)[:, None] ** 1.4
            # start 0.04s early so chords overlap organically
            pad.add(voice, bar_t(bar) - 0.04, gain=1.0)
        # gentle swell towards the end of each bar for breathing pads
        # (handled by release overlap)

    # ---- bass ----
    for bar in range(1, BARS + 1):
        sec, info = section_of(bar)
        chord = CHORDS[PROGRESSION[bar - 1]]
        root = midi_of(chord["bass"])
        b_amp = info["bass"]
        if sec == "outro" and bar == 32:
            b_amp *= 0.88
        # root: two beats, then a lighter fifth to gently walk
        root_f = hz(root)
        s1 = synth_bass(root_f, 2.15 * BEAT, vel=b_amp)
        bass.add(s1, bar_t(bar) + 0.01)
        fifth_f = hz(root + 7)
        s2 = synth_bass(fifth_f, 1.55 * BEAT, vel=b_amp * 0.36)
        bass.add(s2, bar_t(bar, 2.35) + 0.015)

    # ---- harp / celesta arpeggios ----
    for bar in range(1, BARS + 1):
        sec, info = section_of(bar)
        chord = CHORDS[PROGRESSION[bar - 1]]
        pool = chord["arp"]
        pattern = ARP_PATTERNS[sec]
        for step in range(8):
            # tiny breathing: drop the last eighth in the outro's final two bars
            if sec == "outro" and bar >= 31 and step >= 6:
                continue
            note = pool[pattern[step] % len(pool)]
            if sec == "A2" and step in (3, 7):
                # lift one octave on the answering notes for extra sparkle
                m = midi_of(note) + 12
                freq = hz(m)
            else:
                freq = hz(note)
            amp = info["arp"]
            accent = 1.0 if step in (0, 4) else (0.82 if step in (2, 6) else 0.68)
            if sec == "outro":
                amp *= max(0.55, 1.0 - 0.11 * (bar - 29))
            vel = amp * accent * rng.uniform(0.92, 1.05)
            sig = synth_pluck(freq, vel=vel, bright=0.95)
            pan = (-0.42 if step % 2 == 0 else 0.42) + rng.uniform(-0.06, 0.06)
            if step == 0:
                t = bar_t(bar, 0) + rng.uniform(0.0, 0.004)
            else:
                t = bar_t(bar, step * 0.5) + rng.uniform(-0.006, 0.006)
            arp.add(sig, t, pan=pan)

    # ---- sleigh bells ----
    for bar in range(1, BARS + 1):
        sec, info = section_of(bar)
        if info["bells"] <= 0:
            continue
        for step in range(8):
            amp = info["bells"] * 0.052
            if step in (0, 4):
                vel = amp * 1.0
            elif step in (2, 6):
                vel = amp * 0.72
            else:
                vel = amp * 0.42
            sig = synth_jingle(vel * rng.uniform(0.85, 1.1))
            pan = (-0.28 if step % 2 == 0 else 0.28) + rng.uniform(-0.08, 0.08)
            bells.add(sig, bar_t(bar, step * 0.5) + 0.004 * rng.uniform(-1, 1), pan=pan)

    return {"lead": lead, "pad": pad, "arp": arp, "bass": bass, "bells": bells}


# --------------------------------------------------------------------------
# Reverb, master, loop fold
# --------------------------------------------------------------------------
def make_ir(rt60: float = 2.9, length: float = 3.6) -> np.ndarray:
    n = int(length * SR)
    t = np.arange(n) / SR
    ir = np.zeros((n, 2))
    pre = int(0.022 * SR)
    for ch in range(2):
        noise = rng.standard_normal(n)
        # tone-shape the tail: roll off the top and the lowest mud
        noise = fft_filter(noise, "lowpass", 5200, order=2)
        noise = fft_filter(noise, "highpass", 190, order=1)
        env = 10.0 ** (-3.0 * t / rt60)
        env *= np.clip(t / 0.02, 0, 1)
        tail = noise * env
        # early reflections
        for k in range(7):
            d = int(rng.uniform(0.006, 0.07) * SR)
            tail[d] += rng.uniform(-0.7, 0.7) * (0.82 ** k) * 6.5
        ir[pre:pre + n, ch] = tail[: n - pre] if pre + n > n else tail
    ir /= np.sqrt(np.sum(ir ** 2, axis=0, keepdims=True))
    return ir


def convolve_reverb(send: np.ndarray, ir: np.ndarray) -> np.ndarray:
    out = np.zeros_like(send)
    for ch in range(2):
        conv = fftconvolve_full(send[:, ch], ir[:, ch])[: len(send)]
        out[:, ch] = conv
    # small stereo cross-feed for a wider wash
    out[:, 0] = 0.88 * out[:, 0] + 0.12 * out[:, 1]
    out[:, 1] = 0.88 * out[:, 1] + 0.12 * out[:, 0]
    return out


def main() -> None:
    stems = render_stems()
    for name, st in stems.items():
        print(f"{name:>5}: dry RMS={st.rms():.4f} peak={st.peak():.4f}")

    lead, pad, arp, bass, bells = (stems[k].buf for k in ("lead", "pad", "arp", "bass", "bells"))
    dry = lead + pad + arp + bass + bells

    # reverb sends
    send = 0.32 * lead + 0.46 * pad + 0.42 * arp + 0.44 * bells
    ir = make_ir()
    wet = convolve_reverb(send, ir) * 0.66

    mix = dry + wet

    # subtle high-pass to remove sub rumble, plus soft warmth EQ (gentle low shelf via lowpass blend)
    mix = fft_filter(mix, "highpass", 26, order=2)
    # tame any harsh high peaks gently
    mix = fft_filter(mix, "lowpass", 13500, order=1)

    # normalise using loop region RMS; keep headroom for encoder
    loop_part = mix[:N_LOOP]
    rms = float(np.sqrt(np.mean(loop_part ** 2)))
    peak = float(np.max(np.abs(mix)))
    target_rms = 0.115  # roughly -19 dBFS RMS before loudnorm
    gain = target_rms / rms
    if peak * gain > 0.92:
        gain = 0.92 / peak
    mix *= gain
    print(f"pre-master: gain={gain:.3f}, loop RMS={np.sqrt(np.mean(loop_part ** 2)):.4f}, peak={np.max(np.abs(mix)):.4f}")

    # fold tail onto the beginning for seamless looping
    folded = mix[:N_LOOP].copy()
    tail = mix[N_LOOP:N_LOOP + (N_TOTAL - N_LOOP)]
    folded[: len(tail)] += tail
    # make sure the fold seam itself is clean (the tail is near-silent by now)
    seam = float(np.max(np.abs(tail[-200:])))
    print(f"tail end magnitude={seam:.6f}; loop length={N_LOOP / SR:.4f}s")

    # export 16-bit stereo WAV
    import wave

    wav_path = OUT_DIR / "snowfall-christmas.wav"
    pcm = np.clip(folded, -1, 1)
    pcm16 = (pcm * 32767.0).astype("<i2")
    with wave.open(str(wav_path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm16.tobytes())

    # encode MP3 with ffmpeg (two-pass loudnorm for transparent loudness)
    try:
        import imageio_ffmpeg

        ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
    except Exception as exc:  # pragma: no cover
        print("imageio_ffmpeg unavailable:", exc)
        sys.exit(1)

    mp3_path = OUT_DIR / "snowfall-christmas.mp3"
    # pass 1: measure
    cmd_measure = [
        ffmpeg, "-hide_banner", "-nostats", "-i", str(wav_path),
        "-af", "loudnorm=I=-17:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-",
    ]
    res = subprocess.run(cmd_measure, capture_output=True, text=True, encoding="utf-8", errors="ignore")
    text = res.stderr
    start = text.rfind("{")
    end = text.rfind("}")
    import json

    stats = json.loads(text[start:end + 1])
    print("loudnorm pass 1:", {k: stats[k] for k in ("input_i", "input_tp", "input_lra", "input_thresh", "target_offset")})

    af = (
        f"loudnorm=I=-17:TP=-1.5:LRA=11:measured_I={stats['input_i']}:measured_TP={stats['input_tp']}:"
        f"measured_LRA={stats['input_lra']}:measured_thresh={stats['input_thresh']}:offset={stats['target_offset']}:linear=true"
    )
    cmd_encode = [
        ffmpeg, "-y", "-hide_banner", "-loglevel", "error", "-i", str(wav_path),
        "-af", af, "-codec:a", "libmp3lame", "-b:a", "160k", "-ar", str(SR), "-ac", "2",
        "-id3v2_version", "3",
        "-metadata", "title=雪落平安夜",
        "-metadata", "artist=A Quiet Winter Night",
        "-metadata", "album=Merry Christmas, Dear You",
        "-metadata", "comment=Original music-box lullaby, composed and synthesized for this Christmas card.",
        str(mp3_path),
    ]
    subprocess.run(cmd_encode, check=True)
    print("wrote", mp3_path, f"({mp3_path.stat().st_size / 1024:.0f} KB)")

    # loudness verification
    res2 = subprocess.run(
        [ffmpeg, "-hide_banner", "-nostats", "-i", str(mp3_path), "-af", "ebur128=peak=true", "-f", "null", "-"],
        capture_output=True, text=True, encoding="utf-8", errors="ignore",
    )
    summary = res2.stderr[res2.stderr.rfind("Summary:"):]
    print(summary.strip())


if __name__ == "__main__":
    main()
