"""
Procedural Royalty-Free Subtle Ambient Background Music Generator (180.00s).

Synthesizes a warm, modern, minimal SaaS-style ambient underscore in stereo
44.1 kHz WAV using soft sine/triangle chord pads and gentle muted plucks,
so voiceover remains 100% clear with zero licensing concerns.
"""

from __future__ import annotations

import wave
from pathlib import Path

import numpy as np

OUT_PATH = Path(__file__).resolve().parent / "ambient_underscore.wav"
DURATION = 180.0
SR = 44100


def midi_to_hz(midi: float) -> float:
    return 440.0 * (2.0 ** ((midi - 69.0) / 12.0))


def main() -> None:
    t = np.linspace(0.0, DURATION, int(DURATION * SR), endpoint=False, dtype=np.float32)
    left = np.zeros_like(t)
    right = np.zeros_like(t)

    # Warm Cmaj9 -> Am9 -> Fmaj9 -> G6 progression (4 bars x 4s = 16s loop)
    chords = [
        [48, 60, 64, 67, 71, 74],  # Cmaj9
        [45, 57, 60, 64, 67, 71],  # Am9
        [41, 53, 57, 60, 64, 67],  # Fmaj9
        [43, 55, 59, 62, 64, 69],  # G6
    ]
    chord_dur = 4.0
    total_chords = int(DURATION / chord_dur)

    for idx in range(total_chords):
        c_start = idx * chord_dur
        c_end = min(DURATION, (idx + 1) * chord_dur)
        s_i = int(c_start * SR)
        e_i = int(c_end * SR)
        local_t = t[s_i:e_i] - c_start
        n_len = len(local_t)

        # Smooth fade-in / fade-out envelope per chord
        env = np.ones(n_len, dtype=np.float32)
        fade_n = min(int(0.85 * SR), n_len // 3)
        env[:fade_n] = np.linspace(0.0, 1.0, fade_n, dtype=np.float32) ** 1.5
        env[-fade_n:] = np.linspace(1.0, 0.0, fade_n, dtype=np.float32) ** 1.5

        notes = chords[idx % len(chords)]
        pad_l = np.zeros(n_len, dtype=np.float32)
        pad_r = np.zeros(n_len, dtype=np.float32)

        for n_idx, midi in enumerate(notes):
            freq = midi_to_hz(midi)
            detune = 1.0 + (0.0018 if n_idx % 2 == 0 else -0.0018)
            amp = 0.09 if n_idx == 0 else 0.055
            w1 = np.sin(2.0 * np.pi * freq * local_t)
            w2 = np.sin(2.0 * np.pi * (freq * detune) * local_t)
            pan = 0.5 + (0.18 if n_idx % 2 == 0 else -0.18)
            pad_l += amp * (w1 * (1.0 - pan) + w2 * pan)
            pad_r += amp * (w2 * (1.0 - pan) + w1 * pan)

        # Gentle 1-second pulse arpeggio notes for subtle forward momentum
        for beat in range(4):
            b_offset = beat * 1.0
            b_idx = int(b_offset * SR)
            pluck_len = min(int(1.2 * SR), n_len - b_idx)
            if pluck_len <= 0:
                continue
            pt = np.arange(pluck_len, dtype=np.float32) / SR
            arp_midi = notes[1 + (beat % (len(notes) - 1))] + 12
            arp_freq = midi_to_hz(arp_midi)
            p_env = np.exp(-pt * 3.8) * (1.0 - np.exp(-pt * 90.0))
            pluck = 0.045 * np.sin(2.0 * np.pi * arp_freq * pt) * p_env
            if beat % 2 == 0:
                pad_l[b_idx : b_idx + pluck_len] += pluck * 0.7
                pad_r[b_idx : b_idx + pluck_len] += pluck * 0.4
            else:
                pad_l[b_idx : b_idx + pluck_len] += pluck * 0.4
                pad_r[b_idx : b_idx + pluck_len] += pluck * 0.7

        left[s_i:e_i] += pad_l * env
        right[s_i:e_i] += pad_r * env

    # Master fade in/out over 2.5s
    fade_io = int(2.5 * SR)
    master_env = np.ones_like(t)
    master_env[:fade_io] = np.linspace(0.0, 1.0, fade_io, dtype=np.float32)
    master_env[-fade_io:] = np.linspace(1.0, 0.0, fade_io, dtype=np.float32)

    stereo = np.stack([left * master_env, right * master_env], axis=1)
    peak = float(np.max(np.abs(stereo))) or 1.0
    stereo = stereo * (0.28 / peak)  # Subtle background level

    pcm = (np.clip(stereo, -0.95, 0.95) * 32767.0).astype(np.int16)
    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(OUT_PATH), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())
    print(f"[MUSIC] Generated {DURATION:.2f}s stereo underscore -> {OUT_PATH}")


if __name__ == "__main__":
    main()
