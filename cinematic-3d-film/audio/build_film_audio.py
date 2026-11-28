import asyncio
import json
import math
import subprocess
import wave
from pathlib import Path

import edge_tts
import numpy as np

BASE_DIR = Path(__file__).resolve().parent.parent
AUDIO_DIR = BASE_DIR / "audio"
SEG_DIR = AUDIO_DIR / "segments"
CAPTIONS_DIR = BASE_DIR / "captions"
FINAL_DIR = BASE_DIR / "final"

for d in (SEG_DIR, CAPTIONS_DIR, FINAL_DIR):
    d.mkdir(parents=True, exist_ok=True)

VOICE = "en-IN-PrabhatNeural"
RATE = "+0%"

SCENES = [
    {
        "id": "01_morning_hook",
        "title": "01. Morning Hook",
        "world": "World 1 • Real World",
        "tts": (
            "Every college morning begins at the bus stop. "
            "Students check their watches, scanning down the road, "
            "wondering whether the bus is five minutes away, or stuck in traffic."
        ),
        "cap": (
            "Every college morning begins at the bus stop. "
            "Students check their watches, scanning down the road, "
            "wondering whether the bus is five minutes away, or stuck in traffic."
        ),
        "pad_after": 1.4,
    },
    {
        "id": "02_transportation_problems",
        "title": "02. Transportation Problems",
        "world": "World 1 • The Gap",
        "tts": (
            "Without live visibility, daily campus transit runs on guesswork. "
            "Students wait without arrival times, drivers manage trips without live coordination, "
            "and paper attendance rosters leave room for manual errors."
        ),
        "cap": (
            "Without live visibility, daily campus transit runs on guesswork. "
            "Students wait without arrival times, drivers manage trips without live coordination, "
            "and paper attendance rosters leave room for manual errors."
        ),
        "pad_after": 1.4,
    },
    {
        "id": "03_product_transformation",
        "title": "03. Product Transformation",
        "world": "World 2 • Connected City",
        "tts": (
            "Now imagine every campus bus connected in real time. "
            "As soon as a driver starts a trip, the bus becomes a live node on the college transit network, "
            "streaming verified location data across the city."
        ),
        "cap": (
            "Now imagine every campus bus connected in real time. "
            "As soon as a driver starts a trip, the bus becomes a live node on the college transit network, "
            "streaming verified location data across the city."
        ),
        "pad_after": 1.4,
    },
    {
        "id": "04_3d_bus_journey",
        "title": "04. 3D Bus Journey",
        "world": "World 2 • Live Telemetry",
        "tts": (
            "Raw GPS and motion-sensor readings pass through an enhanced Kalman filter to remove jitter. "
            "Along the route, Dijkstra shortest-path routing and Haversine distances "
            "continuously compute accurate stop-by-stop arrival times."
        ),
        "cap": (
            "Raw GPS and motion-sensor readings pass through an enhanced Kalman filter to remove jitter. "
            "Along the route, Dijkstra shortest-path routing and Haversine distances "
            "continuously compute accurate stop-by-stop arrival times."
        ),
        "pad_after": 1.5,
    },
    {
        "id": "05_student_experience",
        "title": "05. Student Experience",
        "world": "World 3 • Student App",
        "tts": (
            "On the student dashboard, everything updates live over WebSockets. "
            "Students see their assigned stop, real-time bus movement on the Leaflet map, "
            "and exact arrival minutes—straight from their phone or browser."
        ),
        "cap": (
            "On the student dashboard, everything updates live over WebSockets. "
            "Students see their assigned stop, real-time bus movement on the Leaflet map, "
            "and exact arrival minutes—straight from their phone or browser."
        ),
        "pad_after": 1.5,
    },
    {
        "id": "06_smart_attendance",
        "title": "06. Smart Attendance",
        "world": "World 3 • Smart Attendance",
        "tts": (
            "Boarding confirmation is built right into the same screen. "
            "Students confirm their ride with one tap, and ten minutes after the trip begins, "
            "the system automatically locks attendance in SQLite to prevent late or proxy changes."
        ),
        "cap": (
            "Boarding confirmation is built right into the same screen. "
            "Students confirm their ride with one tap, and 10 minutes after the trip begins, "
            "the system automatically locks attendance in SQLite to prevent late or proxy changes."
        ),
        "pad_after": 1.5,
    },
    {
        "id": "07_connected_college",
        "title": "07. Connected College",
        "world": "World 3 • Fleet Command",
        "tts": (
            "Behind the scenes, Redis caching keeps live coordinates fast and resilient. "
            "Transport administrators monitor every active bus on one unified fleet map, "
            "while drivers stay connected from departure to campus arrival."
        ),
        "cap": (
            "Behind the scenes, Redis caching keeps live coordinates fast and resilient. "
            "Transport administrators monitor every active bus on one unified fleet map, "
            "while drivers stay connected from departure to campus arrival."
        ),
        "pad_after": 1.4,
    },
    {
        "id": "08_cinematic_closing",
        "title": "08. Cinematic Product Closing",
        "world": "Campus Arrival",
        "tts": (
            "Less waiting at the stop. Clearer visibility for transport teams. "
            "And accountable boarding for the entire campus. "
            "The Real-Time College Bus Tracking and Attendance System."
        ),
        "cap": (
            "Less waiting at the stop. Clearer visibility for transport teams. "
            "And accountable boarding for the entire campus. "
            "The Real-Time College Bus Tracking and Attendance System."
        ),
        "pad_after": 2.2,
    },
]


def probe_duration(path: Path) -> float:
    out = subprocess.check_output(
        [
            "ffprobe", "-v", "error", "-show_entries", "format=duration",
            "-of", "default=noprint_wrappers=1:nokey=1", str(path),
        ],
        text=True,
    ).strip()
    return float(out)


async def generate_tts():
    for s in SCENES:
        mp3_path = SEG_DIR / f"{s['id']}.mp3"
        wav_path = SEG_DIR / f"{s['id']}.wav"
        communicate = edge_tts.Communicate(s["tts"], VOICE, rate=RATE)
        await communicate.save(str(mp3_path))
        subprocess.run(
            ["ffmpeg", "-y", "-i", str(mp3_path), "-ar", "48000", "-ac", "2", str(wav_path)],
            check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        )
        mp3_path.unlink(missing_ok=True)


def generate_music_and_sfx(total_duration: float, transitions: list, out_path: Path):
    sr = 48000
    n_samples = int(math.ceil(total_duration * sr))
    t = np.linspace(0, total_duration, n_samples, endpoint=False, dtype=np.float64)

    # Warm, cinematic modern product-film chord progression (Cmaj9 - G6 - Am9 - Fmaj9)
    chords = [
        [130.81, 261.63, 329.63, 392.00, 587.33],
        [98.00, 196.00, 246.94, 329.63, 440.00],
        [110.00, 220.00, 261.63, 329.63, 493.88],
        [87.31, 174.61, 220.00, 261.63, 392.00],
    ]
    bar_len = 4.0
    music = np.zeros(n_samples, dtype=np.float64)

    for idx in range(int(math.ceil(total_duration / bar_len))):
        s0 = int(idx * bar_len * sr)
        s1 = min(n_samples, int((idx + 1) * bar_len * sr))
        if s0 >= n_samples:
            break
        st = t[s0:s1] - idx * bar_len
        freqs = chords[idx % len(chords)]
        pad = np.zeros_like(st)
        for fi, f in enumerate(freqs):
            w = 0.26 if fi == 0 else (0.16 if fi == 1 else 0.10)
            pad += w * np.sin(2.0 * np.pi * f * st)
            pad += (w * 0.25) * np.sin(2.0 * np.pi * (f * 1.0018) * st)
        pulse = 0.78 + 0.22 * np.sin(2.0 * np.pi * 1.0 * st - np.pi / 2)
        env = np.ones_like(st)
        fade = min(int(0.3 * sr), len(st) // 4)
        if fade > 0:
            env[:fade] = np.linspace(0.0, 1.0, fade)
            env[-fade:] = np.linspace(1.0, 0.0, fade)
        music[s0:s1] += pad * pulse * env

    # Subtle transition chimes / soft whoosh at scene boundaries
    sfx = np.zeros(n_samples, dtype=np.float64)
    for tr_time in transitions[1:]:
        idx0 = int(tr_time * sr)
        dur_s = int(0.45 * sr)
        if idx0 + dur_s < n_samples:
            lt = np.linspace(0, 0.45, dur_s, endpoint=False)
            chime = np.sin(2.0 * np.pi * 880.0 * lt) * np.exp(-lt * 10.0) * 0.14
            chime += np.sin(2.0 * np.pi * 1318.5 * lt) * np.exp(-lt * 12.0) * 0.09
            sfx[idx0:idx0 + dur_s] += chime

    combined = music * 0.40 + sfx * 0.55
    fi = int(1.2 * sr)
    fo = int(2.4 * sr)
    combined[:fi] *= np.linspace(0.0, 1.0, fi)
    combined[-fo:] *= np.linspace(1.0, 0.0, fo)

    peak = np.max(np.abs(combined))
    if peak > 0:
        combined = combined / peak * 0.42

    stereo = np.stack([combined, combined], axis=1)
    pcm = np.int16(np.clip(stereo, -1.0, 1.0) * 32767)
    with wave.open(str(out_path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())


def split_caption_phrases(text: str, start: float, end: float):
    words = text.split()
    chunks, cur = [], []
    for w in words:
        cur.append(w)
        if len(cur) >= 9 or (len(cur) >= 5 and w.endswith((".", ",", "—"))):
            chunks.append(" ".join(cur))
            cur = []
    if cur:
        chunks.append(" ".join(cur))
    total_chars = sum(len(c) for c in chunks)
    dur = end - start
    cues, cursor = [], start
    for c in chunks:
        c_dur = dur * (len(c) / total_chars)
        cues.append((cursor, cursor + c_dur, c))
        cursor += c_dur
    return cues


def fmt_srt(sec: float) -> str:
    ms = int(round(sec * 1000))
    h, ms = divmod(ms, 3600000)
    m, ms = divmod(ms, 60000)
    s, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def fmt_ass(sec: float) -> str:
    cs = int(round(sec * 100))
    h, cs = divmod(cs, 360000)
    m, cs = divmod(cs, 6000)
    s, cs = divmod(cs, 100)
    return f"{h:d}:{m:02d}:{s:02d}.{cs:02d}"


def main():
    asyncio.run(generate_tts())

    meta, all_cues, concat_inputs, transitions = [], [], [], []
    cursor = 0.0

    for idx, s in enumerate(SCENES):
        wav_path = SEG_DIR / f"{s['id']}.wav"
        spoken = probe_duration(wav_path)
        lead_in = 0.65 if idx == 0 else 0.55
        scene_dur = round(lead_in + spoken + s["pad_after"], 2)
        frames = int(round(scene_dur * 30))
        scene_dur = round(frames / 30.0, 4)

        transitions.append(cursor)
        all_cues.extend(split_caption_phrases(s["cap"], cursor + lead_in, cursor + lead_in + spoken))

        padded_wav = SEG_DIR / f"{s['id']}_padded.wav"
        subprocess.run(
            [
                "ffmpeg", "-y",
                "-f", "lavfi", "-t", f"{lead_in:.4f}", "-i", "anullsrc=r=48000:cl=stereo",
                "-i", str(wav_path),
                "-f", "lavfi", "-t", f"{max(0.1, scene_dur - lead_in - spoken):.4f}", "-i", "anullsrc=r=48000:cl=stereo",
                "-filter_complex", "[0:a][1:a][2:a]concat=n=3:v=0:a=1[out]",
                "-map", "[out]", "-t", f"{scene_dur:.4f}", str(padded_wav),
            ],
            check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        )
        concat_inputs.append(padded_wav)
        meta.append({
            "index": idx + 1, "id": s["id"], "title": s["title"], "world": s["world"],
            "start": round(cursor, 4), "end": round(cursor + scene_dur, 4),
            "duration": scene_dur, "frames": frames, "text": s["cap"],
        })
        cursor += scene_dur

    total_dur = round(cursor, 4)
    total_frames = sum(m["frames"] for m in meta)

    list_file = SEG_DIR / "concat.txt"
    list_file.write_text("\n".join(f"file '{p.name}'" for p in concat_inputs), encoding="utf-8")
    voice_full = AUDIO_DIR / "voiceover_full.wav"
    subprocess.run(
        ["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", str(list_file), "-c", "copy", str(voice_full)],
        check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )

    music_wav = AUDIO_DIR / "underscore_sfx.wav"
    generate_music_and_sfx(total_dur, transitions, music_wav)

    mix_wav = AUDIO_DIR / "mix_final.wav"
    subprocess.run(
        [
            "ffmpeg", "-y", "-i", str(voice_full), "-i", str(music_wav),
            "-filter_complex", "[0:a]volume=1.08[v];[1:a]volume=0.14[m];[v][m]amix=inputs=2:duration=first[out]",
            "-map", "[out]", "-t", f"{total_dur:.4f}", str(mix_wav),
        ],
        check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )

    # Save SRT to final/subtitles.srt
    srt_path = FINAL_DIR / "subtitles.srt"
    srt_path.write_text(
        "\n".join(f"{i}\n{fmt_srt(st)} --> {fmt_srt(en)}\n{txt}\n" for i, (st, en, txt) in enumerate(all_cues, 1)),
        encoding="utf-8",
    )

    ass_header = """[Script Info]
ScriptType: v4.00+
PlayResX: 1920
PlayResY: 1080
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Caption,Segoe UI,40,&H00FFFFFF,&H000000FF,&H30000000,&HB0080D18,-1,0,0,0,100,100,0.3,0,3,14,0,2,140,140,42,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    (CAPTIONS_DIR / "subtitles.ass").write_text(
        ass_header + "\n".join(
            f"Dialogue: 0,{fmt_ass(st)},{fmt_ass(en)},Caption,,0,0,0,,{txt}"
            for st, en, txt in all_cues
        ) + "\n",
        encoding="utf-8",
    )

    (AUDIO_DIR / "timeline.json").write_text(
        json.dumps({"fps": 30, "width": 1920, "height": 1080, "total_duration": total_dur, "total_frames": total_frames, "scenes": meta}, indent=2),
        encoding="utf-8",
    )

    # Write final/narration-script.md and final/storyboard.md
    script_md = ["# Narration Script — College Bus Tracking & Attendance System\n",
                 f"- **Voice:** `{VOICE}` (Natural Indian English)\n",
                 f"- **Total Duration:** `{total_dur:.2f}s` (`{int(total_dur//60)}m {int(total_dur%60):02d}s`)\n\n"]
    board_md = ["# Storyboard — 8-Scene Product Film\n\n",
                "| Scene | Time | Visual World | Action & Authentic Product Proof |\n",
                "| :--- | :--- | :--- | :--- |\n"]
    for m in meta:
        script_md.append(f"## {m['title']} (`{m['start']:.2f}s – {m['end']:.2f}s`)\n{m['text']}\n\n")
        board_md.append(f"| {m['title']} | `{m['start']:.1f}s – {m['end']:.1f}s` | {m['world']} | 3D Bus + {m['title']} |\n")

    (FINAL_DIR / "narration-script.md").write_text("".join(script_md), encoding="utf-8")
    (FINAL_DIR / "storyboard.md").write_text("".join(board_md), encoding="utf-8")

    print(f"Full 8-scene audio ready: {total_dur:.2f}s ({total_frames} frames)")
    for m in meta:
        print(f"  {m['id']}: {m['start']:.2f}s -> {m['end']:.2f}s ({m['duration']:.2f}s)")


if __name__ == "__main__":
    main()
