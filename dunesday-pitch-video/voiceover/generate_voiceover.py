"""
DunesDay Pitch Voiceover Generator (Offline Piper TTS: en_US-ryan-medium).

Reuses the local Piper ONNX model from bus-demo-production/voiceover/models/
with zero external downloads or paid APIs, producing a 170.00-second master WAV
and individual per-scene segments.
"""

from __future__ import annotations

import json
import re
import wave
from pathlib import Path
from typing import Dict, List, Tuple

import numpy as np
from piper.config import SynthesisConfig
from piper.voice import PiperVoice

ROOT_DIR = Path(__file__).resolve().parent.parent
WORKSPACE_DIR = ROOT_DIR.parent
VO_DIR = ROOT_DIR / "voiceover"
SEGMENTS_DIR = VO_DIR / "segments"
OUTPUT_DIR = ROOT_DIR / "output"

MODEL_ONNX = WORKSPACE_DIR / "bus-demo-production" / "voiceover" / "models" / "en_US-ryan-medium.onnx"

TOTAL_DURATION = 170.0
SCENE_TIMELINE: List[Tuple[int, float, float, str]] = [
    (1, 0.0, 16.0, "Team Introduction"),
    (2, 16.0, 44.0, "The Campus Problem"),
    (3, 44.0, 86.0, "Our Proposed Solution"),
    (4, 86.0, 124.0, "Technology and Algorithms"),
    (5, 124.0, 154.0, "Benefits and Sustainability"),
    (6, 154.0, 170.0, "Closing"),
]


def parse_script(script_path: Path) -> Dict[int, str]:
    raw = script_path.read_text(encoding="utf-8")
    pattern = re.compile(r"\[SCENE\s+(\d+)\s*\|[^\]]+\]\s*(.+?)(?=\n\[SCENE|\Z)", re.DOTALL)
    return {int(m.group(1)): " ".join(m.group(2).strip().split()) for m in pattern.finditer(raw)}


def synthesize_wav(voice: PiperVoice, text: str, out_wav: Path, length_scale: float = 1.02) -> float:
    syn_cfg = SynthesisConfig(length_scale=length_scale, noise_scale=0.55, noise_w_scale=0.75)
    with wave.open(str(out_wav), "wb") as wf:
        voice.synthesize_wav(text, wf, syn_config=syn_cfg)
    with wave.open(str(out_wav), "rb") as wf:
        return wf.getnframes() / float(wf.getframerate())


def read_wav_float(wav_path: Path) -> Tuple[np.ndarray, int]:
    with wave.open(str(wav_path), "rb") as wf:
        sr = wf.getframerate()
        arr = np.frombuffer(wf.readframes(wf.getnframes()), dtype=np.int16).astype(np.float32) / 32768.0
        return arr, sr


def write_wav_int16(wav_path: Path, samples: np.ndarray, sr: int) -> None:
    pcm = (np.clip(samples, -0.98, 0.98) * 32767.0).astype(np.int16)
    with wave.open(str(wav_path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())


def main() -> None:
    if not MODEL_ONNX.exists():
        raise FileNotFoundError(f"Piper model missing at {MODEL_ONNX}")

    SEGMENTS_DIR.mkdir(parents=True, exist_ok=True)
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    voice = PiperVoice.load(str(MODEL_ONNX))
    scenes = parse_script(VO_DIR / "DunesDay_Narration_Script.txt")
    sample_rate = voice.config.sample_rate
    master = np.zeros(int(TOTAL_DURATION * sample_rate), dtype=np.float32)

    meta = []
    for scene_num, start_s, end_s, label in SCENE_TIMELINE:
        text = scenes[scene_num]
        scene_dur = end_s - start_s
        lead_in = 0.65
        budget = scene_dur - lead_in - 0.70

        seg_wav = SEGMENTS_DIR / f"scene_{scene_num:02d}.wav"
        length_scale = 1.02
        dur = synthesize_wav(voice, text, seg_wav, length_scale=length_scale)
        if dur > budget:
            length_scale = max(0.84, round(length_scale * (budget / dur) * 0.96, 3))
            dur = synthesize_wav(voice, text, seg_wav, length_scale=length_scale)

        samples, sr = read_wav_float(seg_wav)
        peak = float(np.max(np.abs(samples))) or 1.0
        samples = samples * (0.79 / peak)
        write_wav_int16(seg_wav, samples, sr)

        offset = int((start_s + lead_in) * sample_rate)
        avail = min(len(samples), int((end_s - 0.30) * sample_rate) - offset)
        master[offset : offset + avail] = samples[:avail]

        actual_dur = avail / float(sample_rate)
        print(f"[TTS] Scene {scene_num} ({label}): {actual_dur:.2f}s / {budget:.2f}s (scale={length_scale})")
        meta.append(
            {
                "scene": scene_num,
                "label": label,
                "start": start_s,
                "end": end_s,
                "speech_start": start_s + lead_in,
                "speech_duration": round(actual_dur, 3),
                "wav": str(seg_wav),
            }
        )

    out_vo = VO_DIR / "DunesDay_Voiceover.wav"
    write_wav_int16(out_vo, master, sample_rate)
    write_wav_int16(OUTPUT_DIR / "DunesDay_Voiceover.wav", master, sample_rate)
    (VO_DIR / "segments_meta.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")
    (OUTPUT_DIR / "DunesDay_Narration_Script.txt").write_text(
        (VO_DIR / "DunesDay_Narration_Script.txt").read_text(encoding="utf-8"),
        encoding="utf-8",
    )
    print(f"[TTS] Master {TOTAL_DURATION:.2f}s voiceover written -> {out_vo}")


if __name__ == "__main__":
    main()
