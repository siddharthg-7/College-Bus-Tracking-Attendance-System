"""
Offline Piper TTS Voiceover Builder for DunesDay Motion Explainer (170.00s).

Uses the local Piper model in ../bus-demo-production/voiceover/models/en_US-ryan-medium.onnx
with zero downloads or paid APIs, producing per-scene WAVs, segments_meta.json,
and the 170.00s master DunesDay_Voiceover.wav.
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
    (1, 0.0, 18.0, "Team and Institution"),
    (2, 18.0, 48.0, "The Campus Problem"),
    (3, 48.0, 82.0, "Proposed Solution"),
    (4, 82.0, 125.0, "How the System Works"),
    (5, 125.0, 155.0, "Benefits and Sustainability"),
    (6, 155.0, 170.0, "Closing"),
]


def parse_script(script_path: Path) -> Dict[int, str]:
    raw = script_path.read_text(encoding="utf-8")
    pattern = re.compile(r"\[SCENE\s+(\d+)\s*\|[^\]]+\]\s*(.+?)(?=\n\[SCENE|\Z)", re.DOTALL)
    out: Dict[int, str] = {}
    for m in pattern.finditer(raw):
        out[int(m.group(1))] = " ".join(m.group(2).strip().split())
    return out


def synthesize_text(voice: PiperVoice, text: str, length_scale: float = 1.0) -> Tuple[np.ndarray, int]:
    syn_cfg = SynthesisConfig(length_scale=length_scale, noise_scale=0.55, noise_w_scale=0.75)
    chunks = list(voice.synthesize(text, syn_cfg))
    audio = np.concatenate([c.audio_int16_array for c in chunks]).astype(np.float32) / 32768.0
    sr = chunks[0].sample_rate if chunks else voice.config.sample_rate
    return audio, sr


def trim_and_normalize(audio: np.ndarray, sr: int, target_peak: float = 0.85) -> np.ndarray:
    thresh = 0.008
    idx = np.where(np.abs(audio) > thresh)[0]
    if len(idx) > 0:
        pad = int(0.05 * sr)
        lo = max(0, idx[0] - pad)
        hi = min(len(audio), idx[-1] + pad)
        audio = audio[lo:hi]
    peak = float(np.max(np.abs(audio))) if len(audio) else 1.0
    if peak > 1e-6:
        audio = audio * (target_peak / peak)
    return np.clip(audio, -1.0, 1.0)


def write_wav(path: Path, samples: np.ndarray, sr: int) -> None:
    pcm = (np.clip(samples, -1.0, 1.0) * 32767.0).astype(np.int16)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())


def main() -> None:
    SEGMENTS_DIR.mkdir(parents=True, exist_ok=True)
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    scripts = parse_script(VO_DIR / "DunesDay_Narration_Script.txt")
    voice = PiperVoice.load(str(MODEL_ONNX))
    sr = voice.config.sample_rate

    master = np.zeros(int(TOTAL_DURATION * sr), dtype=np.float32)
    meta = []

    for scene_num, start_sec, end_sec, label in SCENE_TIMELINE:
        slot_dur = end_sec - start_sec
        speech_start = start_sec + 0.65
        max_speech = slot_dur - 1.20

        audio, _ = synthesize_text(voice, scripts[scene_num], length_scale=1.02)
        audio = trim_and_normalize(audio, sr)
        dur = len(audio) / float(sr)

        if dur > max_speech:
            ratio = (max_speech / dur) * 0.96
            audio, _ = synthesize_text(voice, scripts[scene_num], length_scale=max(0.84, ratio))
            audio = trim_and_normalize(audio, sr)
            dur = len(audio) / float(sr)

        seg_path = SEGMENTS_DIR / f"scene_{scene_num:02d}.wav"
        write_wav(seg_path, audio, sr)

        i0 = int(round(speech_start * sr))
        i1 = min(len(master), i0 + len(audio))
        master[i0:i1] = audio[: i1 - i0]

        meta.append(
            {
                "scene": scene_num,
                "label": label,
                "start": start_sec,
                "end": end_sec,
                "speech_start": round(speech_start, 3),
                "speech_dur": round(dur, 3),
                "max_speech": round(max_speech, 3),
                "wav": str(seg_path),
            }
        )
        print(f"[VO] Scene {scene_num} ({label}): speech={dur:.2f}s / budget={max_speech:.2f}s")

    master_wav = VO_DIR / "DunesDay_Voiceover.wav"
    out_wav = OUTPUT_DIR / "DunesDay_Voiceover.wav"
    write_wav(master_wav, master, sr)
    write_wav(out_wav, master, sr)
    (VO_DIR / "segments_meta.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")
    (OUTPUT_DIR / "DunesDay_Narration_Script.txt").write_text(
        (VO_DIR / "DunesDay_Narration_Script.txt").read_text(encoding="utf-8"), encoding="utf-8"
    )
    print(f"[VO] Master voiceover written cleanly -> {master_wav} ({TOTAL_DURATION:.2f}s)")


if __name__ == "__main__":
    main()
