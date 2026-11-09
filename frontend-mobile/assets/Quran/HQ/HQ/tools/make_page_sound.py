"""Synthesise the app's page-turn sound (our own, no samples).

Usage:
    python -I make_page_sound.py <output .wav>

A page turn is three things heard together:
  - the paper's crinkle: short grains of bright, band-passed noise as the sheet flexes,
  - a soft whoosh of air as it sweeps over,
  - a gentle flap as it settles onto the page beneath.
Mono, 16-bit, 44.1 kHz, about half a second.
"""

import math
import random
import struct
import sys
import wave

RATE = 44100
LENGTH = 0.52  # seconds


class OnePole:
    """One-pole low-pass filter."""

    def __init__(self):
        self.y = 0.0

    def __call__(self, x, cutoff):
        a = 1 - math.exp(-2 * math.pi * cutoff / RATE)
        self.y += a * (x - self.y)
        return self.y


class Band:
    """Band-pass made of a high-pass (subtracting a low-pass) followed by a low-pass."""

    def __init__(self):
        self.lo_hp = OnePole()
        self.lo = OnePole()

    def __call__(self, x, low, high):
        hp = x - self.lo_hp(x, low)
        return self.lo(hp, high)


def bell(t, centre, width):
    return math.exp(-((t - centre) ** 2) / (2 * width ** 2))


def main(out_path):
    rng = random.Random(11)  # fixed seed: the same sound every time
    n = int(RATE * LENGTH)

    # Crinkle grains: (start, length, loudness), densest while the page flexes mid-turn.
    grains = []
    t = 0.01
    while t < 0.42:
        density = 0.25 + 0.75 * bell(t, 0.17, 0.08)
        if rng.random() < density:
            grains.append((t, rng.uniform(0.004, 0.016), rng.uniform(0.3, 1.0) * density))
        t += rng.uniform(0.004, 0.012)

    crinkle_f, whoosh_f, flap_f = Band(), OnePole(), OnePole()
    out = []
    for i in range(n):
        t = i / RATE
        noise = rng.uniform(-1.0, 1.0)

        # Crinkle: bright noise gated by the grains, each with a quick attack and decay.
        gate = 0.0
        for start, length, amp in grains:
            if start <= t < start + length * 3:
                k = (t - start) / length
                gate = max(gate, amp * (k * 4 if k < 0.25 else math.exp(-(k - 0.25) * 2.2)))
        crinkle = crinkle_f(noise, 1800, 7000) * gate * 0.9

        # Whoosh: darker noise, brightening as the page moves fastest.
        cutoff = 500 + 2200 * bell(t, 0.18, 0.07)
        whoosh = whoosh_f(noise, cutoff) * (0.15 + 0.85 * bell(t, 0.18, 0.09)) * 1.6

        # Flap: a low, quickly damped thud as the sheet lands.
        dt = t - 0.36
        flap = 0.0
        if dt >= 0:
            env = math.exp(-dt / 0.035)
            flap = (0.6 * math.sin(2 * math.pi * 95 * dt) + flap_f(noise, 450) * 2.5) * env * 0.55

        fade = min(1.0, (LENGTH - t) / 0.04)  # avoid a click at the very end
        out.append((crinkle + whoosh + flap) * fade)

    peak = max(abs(s) for s in out) or 1.0
    gain = 0.42 / peak  # about -7.5 dBFS
    frames = b"".join(struct.pack("<h", int(max(-1.0, min(1.0, s * gain)) * 32767)) for s in out)
    with wave.open(out_path, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(RATE)
        w.writeframes(frames)
    print(f"wrote {out_path}: {n} samples, {len(grains)} crinkle grains, {len(frames) / 1024:.0f} KB")


if __name__ == "__main__":
    main(sys.argv[1])
