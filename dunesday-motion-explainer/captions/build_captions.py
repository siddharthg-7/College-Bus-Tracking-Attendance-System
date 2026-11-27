"""
Speech-Aligned SRT & Broadcast ASS Subtitle Generator for DunesDay Motion Explainer.
"""

from __future__ import annotations

import json
import re
import wave
from pathlib import Path
from typing import Dict, List, Tuple

import numpy as np

ROOT_DIR = Path(__file__).resolve().parent.parent
VO_DIR = ROOT_DIR / "voiceover"
CAPTIONS_DIR = ROOT_DIR / "captions"
OUTPUT_DIR = ROOT_DIR / "output"


def parse_script(script_path: Path) -> Dict[int, str]:
    raw = script_path.read_text(encoding="utf-8")
    pattern = re.compile(r"\[SCENE\s+(\d+)\s*\|[^\]]+\]\s*(.+?)(?=\n\[SCENE|\Z)", re.DOTALL)
    return {int(m.group(1)): " ".join(m.group(2).strip().split()) for m in pattern.finditer(raw)}


def measure_speech_window(wav_path: Path) -> Tuple[float, float]:
    with wave.open(str(wav_path), "rb") as wf:
        sr = wf.getframerate()
        samples = np.frombuffer(wf.readframes(wf.getnframes()), dtype=np.int16).astype(np.float32) / 32768.0
    win = max(1, int(0.02 * sr))
    n_wins = len(samples) // win
    if n_wins == 0:
        return 0.0, len(samples) / float(sr)
    rms = np.sqrt(np.mean(samples[: n_wins * win].reshape(n_wins, win) ** 2, axis=1))
    active = np.where(rms > 0.012)[0]
    if len(active) == 0:
        return 0.0, len(samples) / float(sr)
    return (
        max(0.0, (active[0] * win) / float(sr) - 0.04),
        min(len(samples) / float(sr), ((active[-1] + 1) * win) / float(sr) + 0.06),
    )


def group_natural_phrases(text: str, min_words: int = 5, max_words: int = 15) -> List[str]:
    raw_parts = re.split(r"(?<=[.,;])\s+", text)
    merged: List[str] = []
    buf = ""
    for part in raw_parts:
        part = part.strip()
        if not part:
            continue
        candidate = f"{buf} {part}".strip() if buf else part
        c_words = candidate.split()
        if len(c_words) < min_words and not part.endswith("."):
            buf = candidate
            continue
        if len(c_words) <= max_words:
            merged.append(candidate)
            buf = ""
        else:
            if buf:
                merged.append(buf)
                buf = ""
            p_words = part.split()
            if len(p_words) <= max_words:
                merged.append(part)
            else:
                mid = (len(p_words) + 1) // 2
                merged.append(" ".join(p_words[:mid]))
                merged.append(" ".join(p_words[mid:]))
    if buf:
        if merged and len(buf.split()) < 4 and len((merged[-1] + " " + buf).split()) <= max_words + 2:
            merged[-1] = f"{merged[-1]} {buf}"
        else:
            merged.append(buf)
    return merged


def wrap_balanced(text: str, max_chars_per_line: int = 56) -> List[str]:
    if len(text) <= max_chars_per_line:
        return [text]
    words = text.split()
    best_idx = len(words) // 2
    best_score = 9999
    for i in range(1, len(words)):
        l1 = " ".join(words[:i])
        l2 = " ".join(words[i:])
        score = abs(len(l1) - len(l2)) + (50 if max(len(l1), len(l2)) > max_chars_per_line + 4 else 0)
        if score < best_score:
            best_score = score
            best_idx = i
    return [" ".join(words[:best_idx]), " ".join(words[best_idx:])]


def fmt_srt(sec: float) -> str:
    ms_total = max(0, int(round(sec * 1000)))
    hrs, rem = divmod(ms_total, 3_600_000)
    mins, rem = divmod(rem, 60_000)
    secs, ms = divmod(rem, 1000)
    return f"{hrs:02d}:{mins:02d}:{secs:02d},{ms:03d}"


def fmt_ass(sec: float) -> str:
    cs_total = max(0, int(round(sec * 100)))
    hrs, rem = divmod(cs_total, 360_000)
    mins, rem = divmod(rem, 6_000)
    secs, cs = divmod(rem, 100)
    return f"{hrs:d}:{mins:02d}:{secs:02d}.{cs:02d}"


def main() -> None:
    CAPTIONS_DIR.mkdir(parents=True, exist_ok=True)
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    meta = json.loads((VO_DIR / "segments_meta.json").read_text(encoding="utf-8"))
    scripts = parse_script(VO_DIR / "DunesDay_Narration_Script.txt")

    cues: List[Tuple[float, float, List[str]]] = []
    for entry in meta:
        scene_num = int(entry["scene"])
        speech_base = float(entry["speech_start"])
        scene_end = float(entry["end"])
        act_start, act_end = measure_speech_window(Path(entry["wav"]))
        abs_start = speech_base + act_start
        abs_end = min(scene_end - 0.15, speech_base + act_end)
        total_dur = max(0.5, abs_end - abs_start)

        phrases = group_natural_phrases(scripts[scene_num], min_words=5, max_words=15)
        weights = [max(4, len(p)) + (4 if p.endswith((".", ",")) else 0) for p in phrases]
        total_w = sum(weights) or 1

        cursor = abs_start
        for phrase, w in zip(phrases, weights):
            dur = total_dur * (w / total_w)
            end_t = min(abs_end, cursor + dur)
            cues.append((cursor, end_t, wrap_balanced(phrase, max_chars_per_line=56)))
            cursor = end_t

    srt_lines = [
        f"{idx}\n{fmt_srt(s)} --> {fmt_srt(e)}\n" + "\n".join(lines) + "\n"
        for idx, (s, e, lines) in enumerate(cues, start=1)
    ]
    srt_text = "\n".join(srt_lines)
    (CAPTIONS_DIR / "DunesDay_Subtitles.srt").write_text(srt_text, encoding="utf-8")
    (OUTPUT_DIR / "DunesDay_Subtitles.srt").write_text(srt_text, encoding="utf-8")

    ass_header = """[Script Info]
Title: Team DunesDay Motion Explainer
ScriptType: v4.00+
PlayResX: 1920
PlayResY: 1080
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,Segoe UI Semibold,35,&H00F8FAFC,&H00F8FAFC,&H00090D16,&H9C090D16,0,0,0,0,100,100,0.4,0,4,10,0,2,180,180,36,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    ass_events = [
        f"Dialogue: 0,{fmt_ass(s)},{fmt_ass(e)},Default,,0,0,0,,{{\\fad(130,110)}}{r'\N'.join(lines)}"
        for s, e, lines in cues
    ]
    (CAPTIONS_DIR / "DunesDay_Subtitles.ass").write_text(ass_header + "\n".join(ass_events) + "\n", encoding="utf-8")
    print(f"[CAPTIONS] Built {len(cues)} aligned cues -> DunesDay_Subtitles.srt & .ass")


if __name__ == "__main__":
    main()
