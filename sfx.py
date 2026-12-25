#!/usr/bin/env python3
"""Synthesize crisp UI sound effects + a subtle audio bed with numpy (no samples needed).

Usage:
  python sfx.py                 # writes public/sfx/{click,whoosh,pop}.wav
  python sfx.py --bed 10 out.wav  # writes a 10s subtle dark ambient bed
"""
import argparse
import os
import wave

import numpy as np

SR = 48000
HERE = os.path.dirname(os.path.abspath(__file__))
SFX_DIR = os.path.join(HERE, "public", "sfx")


def write_wav(path, data, sr=SR):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    data = np.asarray(data, dtype=np.float64)
    if data.ndim == 1:
        data = np.stack([data, data], axis=1)
    peak = np.max(np.abs(data)) or 1.0
    if peak > 0.98:
        data = data / peak * 0.98
    pcm = (data * 32767).astype(np.int16)
    with wave.open(path, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes(pcm.tobytes())


def env(n, attack, decay):
    t = np.arange(n) / SR
    a = np.clip(t / max(attack, 1e-5), 0, 1)
    d = np.exp(-np.clip(t - attack, 0, None) / decay)
    return a * d


def click():
    """Crisp UI click: short noise transient + a high pitched tick."""
    n = int(0.07 * SR)
    t = np.arange(n) / SR
    rng = np.random.default_rng(7)
    noise = rng.standard_normal(n) * env(n, 0.0005, 0.004)
    # crude high-pass
    noise = np.diff(np.concatenate([[0], noise]))
    tick = np.sin(2 * np.pi * 2400 * t) * env(n, 0.0004, 0.012)
    body = np.sin(2 * np.pi * 900 * t) * env(n, 0.0004, 0.008)
    sig = 0.55 * noise + 0.6 * tick + 0.35 * body
    return sig / np.max(np.abs(sig)) * 0.85


def pop():
    n = int(0.12 * SR)
    t = np.arange(n) / SR
    f = 520 + 380 * np.exp(-t / 0.03)
    sig = np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 0.002, 0.035)
    return sig / np.max(np.abs(sig)) * 0.7


def whoosh(dur=0.55):
    """Subtle whoosh: band-swept noise with a smooth swell."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    rng = np.random.default_rng(3)
    noise = rng.standard_normal(n)
    # moving band-pass via FFT frames
    frame = 2048
    hop = 512
    out = np.zeros(n + frame)
    win = np.hanning(frame)
    freqs = np.fft.rfftfreq(frame, 1 / SR)
    for start in range(0, n, hop):
        seg = noise[start:start + frame]
        if len(seg) < frame:
            seg = np.pad(seg, (0, frame - len(seg)))
        p = (start + frame / 2) / n
        center = 300 + 2600 * np.sin(np.pi * min(p, 1.0)) ** 1.5
        width = 0.55
        gain = np.exp(-0.5 * (np.log(np.maximum(freqs, 1) / center) / width) ** 2)
        spec = np.fft.rfft(seg * win) * gain
        out[start:start + frame] += np.fft.irfft(spec, frame)
    out = out[:n]
    swell = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 1.6
    out *= swell
    return out / (np.max(np.abs(out)) or 1) * 0.6


def bed(dur):
    """Subtle dark ambient pad: detuned low sines + soft filtered noise, faded in/out."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    rng = np.random.default_rng(11)
    left = (
        0.5 * np.sin(2 * np.pi * 55.0 * t)
        + 0.30 * np.sin(2 * np.pi * 82.5 * t + 0.3)
        + 0.18 * np.sin(2 * np.pi * 110.3 * t)
        + 0.10 * np.sin(2 * np.pi * 164.8 * t + 1.1)
    )
    right = (
        0.5 * np.sin(2 * np.pi * 55.2 * t + 0.2)
        + 0.30 * np.sin(2 * np.pi * 82.4 * t)
        + 0.18 * np.sin(2 * np.pi * 110.0 * t + 0.7)
        + 0.10 * np.sin(2 * np.pi * 165.1 * t)
    )
    lfo = 0.8 + 0.2 * np.sin(2 * np.pi * 0.15 * t)
    noise = rng.standard_normal(n)
    # low-pass noise (simple moving average)
    k = 48
    noise = np.convolve(noise, np.ones(k) / k, mode="same") * 3.0
    fade = np.clip(t / 0.6, 0, 1) * np.clip((dur - t) / 0.8, 0, 1)
    l = (left * lfo + 0.12 * noise) * fade
    r = (right * lfo + 0.12 * noise) * fade
    st = np.stack([l, r], axis=1)
    return st / np.max(np.abs(st)) * 0.5


def ensure_sfx():
    paths = {
        "click": os.path.join(SFX_DIR, "click.wav"),
        "whoosh": os.path.join(SFX_DIR, "whoosh.wav"),
        "pop": os.path.join(SFX_DIR, "pop.wav"),
    }
    write_wav(paths["click"], click())
    write_wav(paths["whoosh"], whoosh())
    write_wav(paths["pop"], pop())
    return paths


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--bed", type=float, help="duration in seconds for an ambient bed")
    ap.add_argument("out", nargs="?", help="output path for --bed")
    a = ap.parse_args()
    p = ensure_sfx()
    print("sfx:", ", ".join(p.values()))
    if a.bed:
        out = a.out or os.path.join(HERE, "assets", "bed.wav")
        write_wav(out, bed(a.bed))
        print("bed:", out)
