"""
Free Offline Voiceover Generator using Piper TTS (en_US-ryan-medium).

Downloads the free HuggingFace Piper ONNX male English voice model if missing,
generates individual WAV segments per scene, normalizes loudness, checks each
segment against its scene budget, builds a master 180.00-second narration.wav,
and writes synchronized SRT subtitles (captions/subtitles.srt & output/*.srt).
"""

from __future__ import annotations

import json
import re
import urllib.request
import wave
from pathlib import Path
from typing import Dict, List, Tuple

import numpy as np
from piper.config import SynthesisConfig
from piper.voice import PiperVoice

ROOT_DIR = Path(__file__).resolve().parent.parent
VO_DIR = ROOT_DIR / "voiceover"
SEGMENTS_DIR = VO_DIR / "segments"
MODELS_DIR = VO_DIR / "models"
CAPTIONS_DIR = ROOT_DIR / "captions"
OUTPUT_DIR = ROOT_DIR / "output"

MODEL_NAME = "en_US-ryan-medium"
ONNX_URL = (
    "https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_US/ryan/medium/"
    "en_US-ryan-medium.onnx"
)
JSON_URL = (
    "https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_US/ryan/medium/"
    "en_US-ryan-medium.onnx.json"
)

# Exact 180-second timeline matching prompt.md Phase 4
SCENE_TIMELINE: List[Tuple[int, float, float, str]] = [
    (1, 0.0, 12.0, "Professional opening"),
    (2, 12.0, 27.0, "Problem statement"),
    (3, 27.0, 52.0, "Student dashboard"),
    (4, 52.0, 77.0, "Driver dashboard"),
    (5, 77.0, 102.0, "Real-time GPS and ETA"),
    (6, 102.0, 122.0, "Attendance workflow"),
    (7, 122.0, 142.0, "Admin dashboard"),
    (8, 142.0, 165.0, "Technical architecture"),
    (9, 165.0, 180.0, "Closing"),
]


def ensure_model() -> Path:
    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    onnx_path = MODELS_DIR / f"{MODEL_NAME}.onnx"
    json_path = MODELS_DIR / f"{MODEL_NAME}.onnx.json"

    if not onnx_path.exists():
        print(f"[TTS] Downloading {MODEL_NAME}.onnx ...")
        urllib.request.urlretrieve(ONNX_URL, onnx_path)
    if not json_path.exists():
        print(f"[TTS] Downloading {MODEL_NAME}.onnx.json ...")
        urllib.request.urlretrieve(JSON_URL, json_path)
    return onnx_path


def parse_script(script_path: Path) -> Dict[int, str]:
    raw = script_path.read_text(encoding="utf-8")
    pattern = re.compile(r"\[SCENE\s+(\d+)\s*\|[^\]]+\]\s*(.+?)(?=\n\[SCENE|\Z)", re.DOTALL)
    scenes: Dict[int, str] = {}
    for match in pattern.finditer(raw):
        num = int(match.group(1))
        text = " ".join(match.group(2).strip().split())
        scenes[num] = text
    return scenes


def synthesize_wav(voice: PiperVoice, text: str, out_wav: Path, length_scale: float = 1.0) -> float:
    syn_cfg = SynthesisConfig(length_scale=length_scale, noise_scale=0.55, noise_w_scale=0.75)
    with wave.open(str(out_wav), "wb") as wav_file:
        voice.synthesize_wav(text, wav_file, syn_config=syn_cfg)
    with wave.open(str(out_wav), "rb") as wf:
        return wf.getnframes() / float(wf.getframerate())


def read_wav_float(wav_path: Path) -> Tuple[np.ndarray, int]:
    with wave.open(str(wav_path), "rb") as wf:
        sr = wf.getframerate()
        raw = wf.readframes(wf.getnframes())
        arr = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
        return arr, sr


def write_wav_int16(wav_path: Path, samples: np.ndarray, sr: int) -> None:
    clipped = np.clip(samples, -0.98, 0.98)
    pcm = (clipped * 32767.0).astype(np.int16)
    with wave.open(str(wav_path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())


def split_caption_phrases(text: str, max_words: int = 10) -> List[str]:
    """Break narration into clean, readable subtitle chunks (<= 2 short lines)."""
    clauses = re.split(r"(?<=[.,;])\s+", text)
    chunks: List[str] = []
    for clause in clauses:
        words = clause.split()
        if not words:
            continue
        if len(words) <= max_words:
            chunks.append(clause)
        else:
            # Split long clause evenly
            mid = (len(words) + 1) // 2
            chunks.append(" ".join(words[:mid]))
            chunks.append(" ".join(words[mid:]))
    return chunks


def format_srt_time(seconds: float) -> str:
    ms_total = max(0, int(round(seconds * 1000)))
    hrs, rem = divmod(ms_total, 3_600_000)
    mins, rem = divmod(rem, 60_000)
    secs, ms = divmod(rem, 1000)
    return f"{hrs:02d}:{mins:02d}:{secs:02d},{ms:03d}"


def wrap_two_lines(text: str, max_chars_per_line: int = 58) -> str:
    if len(text) <= max_chars_per_line:
        return text
    words = text.split()
    best_split = len(words) // 2
    best_diff = 999
    for i in range(1, len(words)):
        l1 = " ".join(words[:i])
        l2 = " ".join(words[i:])
        diff = abs(len(l1) - len(l2))
        if len(l1) <= max_chars_per_line + 6 and len(l2) <= max_chars_per_line + 6 and diff < best_diff:
            best_diff = diff
            best_split = i
    return " ".join(words[:best_split]) + "\n" + " ".join(words[best_split:])


def main() -> None:
    SEGMENTS_DIR.mkdir(parents=True, exist_ok=True)
    CAPTIONS_DIR.mkdir(parents=True, exist_ok=True)
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    onnx_path = ensure_model()
    voice = PiperVoice.load(str(onnx_path))
    scenes = parse_script(VO_DIR / "script.txt")

    sample_rate = voice.config.sample_rate
    master = np.zeros(int(180.0 * sample_rate), dtype=np.float32)

    srt_entries: List[str] = []
    srt_idx = 1
    metadata: List[dict] = []

    for scene_num, start_s, end_s, label in SCENE_TIMELINE:
        text = scenes[scene_num]
        scene_dur = end_s - start_s
        lead_in = 0.65
        max_speech_dur = scene_dur - lead_in - 0.65

        seg_wav = SEGMENTS_DIR / f"scene_{scene_num:02d}.wav"
        length_scale = 1.02
        dur = synthesize_wav(voice, text, seg_wav, length_scale=length_scale)

        # If spoken segment exceeds its safe scene window, speed up slightly via Piper length_scale
        if dur > max_speech_dur:
            ratio = max_speech_dur / dur
            length_scale = max(0.78, round(length_scale * ratio * 0.96, 3))
            dur = synthesize_wav(voice, text, seg_wav, length_scale=length_scale)

        samples, sr = read_wav_float(seg_wav)
        if sr != sample_rate:
            raise ValueError(f"Sample rate mismatch: {sr} vs {sample_rate}")

        # Gentle peak normalization (-2 dB)
        peak = float(np.max(np.abs(samples))) or 1.0
        samples = samples * (0.79 / peak)
        write_wav_int16(seg_wav, samples, sr)

        offset_idx = int((start_s + lead_in) * sample_rate)
        available = min(len(samples), int((end_s - 0.25) * sample_rate) - offset_idx)
        master[offset_idx : offset_idx + available] = samples[:available]

        actual_speech_start = start_s + lead_in
        actual_speech_dur = available / float(sample_rate)
        print(
            f"[TTS] Scene {scene_num} ({label}): dur={actual_speech_dur:.2f}s / budget={max_speech_dur:.2f}s "
            f"(length_scale={length_scale})"
        )

        # Build time-proportional phrase subtitles synchronized to this segment's speech
        phrases = split_caption_phrases(text, max_words=11)
        total_chars = sum(len(p) for p in phrases) or 1
        cursor = actual_speech_start
        for phrase in phrases:
            frac = len(phrase) / total_chars
            p_dur = actual_speech_dur * frac
            p_end = min(end_s - 0.15, cursor + p_dur)
            srt_entries.append(
                f"{srt_idx}\n"
                f"{format_srt_time(cursor)} --> {format_srt_time(p_end)}\n"
                f"{wrap_two_lines(phrase)}\n"
            )
            srt_idx += 1
            cursor = p_end

        metadata.append(
            {
                "scene": scene_num,
                "label": label,
                "start": start_s,
                "end": end_s,
                "speech_start": actual_speech_start,
                "speech_duration": round(actual_speech_dur, 3),
                "wav": str(seg_wav),
            }
        )

    master_wav = VO_DIR / "narration.wav"
    write_wav_int16(master_wav, master, sample_rate)
    (VO_DIR / "segments_meta.json").write_text(json.dumps(metadata, indent=2), encoding="utf-8")

    srt_content = "\n".join(srt_entries)
    (CAPTIONS_DIR / "subtitles.srt").write_text(srt_content, encoding="utf-8")
    (OUTPUT_DIR / "college_bus_tracking_demo.srt").write_text(srt_content, encoding="utf-8")
    print(f"[TTS] Master 180.00s narration written to {master_wav}")
    print(f"[SRT] Subtitles written ({srt_idx - 1} cues)")


if __name__ == "__main__":
    main()
