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

for d in (SEG_DIR, CAPTIONS_DIR):
    d.mkdir(parents=True, exist_ok=True)

VOICE = "en-IN-PrabhatNeural"
RATE = "+4%"

SCENES = [
    {
        "id": "01_hook",
        "title": "01. The Hook",
        "text": "Ever waited for your college bus without knowing where it is?",
        "pad_after": 0.8,
    },
    {
        "id": "02_problem",
        "title": "02. The Problem",
        "text": (
            "For students, it's uncertainty. For parents, it's worry. "
            "And for colleges, managing multiple buses and routes is a challenge."
        ),
        "pad_after": 0.9,
    },
    {
        "id": "03_transformation",
        "title": "03. The Transformation",
        "text": "What if you could see your college bus in real time?",
        "pad_after": 0.9,
    },
    {
        "id": "04_live_tracking",
        "title": "04. Live Bus Tracking",
        "text": "Track your bus live, follow its route and know when it's expected to arrive.",
        "pad_after": 2.4,
    },
    {
        "id": "05_smart_attendance",
        "title": "05. Smart Attendance",
        "text": "Even attendance is connected to the journey, with ETA-based restrictions that help prevent premature marking.",
        "pad_after": 1.6,
    },
    {
        "id": "06_connected_system",
        "title": "06. Three People, One Connected System",
        "text": "Students stay informed. Drivers share their journeys. Administrators manage transportation more clearly.",
        "pad_after": 1.4,
    },
    {
        "id": "07_product_reveal",
        "title": "07. Product Reveal",
        "text": "Less uncertainty. Better coordination. Smarter college transportation.",
        "pad_after": 2.4,
    },
]


def probe_duration(path: Path) -> float:
    return float(
        subprocess.check_output(
            [
                "ffprobe", "-v", "error", "-show_entries", "format=duration",
                "-of", "default=noprint_wrappers=1:nokey=1", str(path),
            ],
            text=True,
        ).strip()
    )


async def generate_tts():
    for s in SCENES:
        mp3 = SEG_DIR / f"{s['id']}.mp3"
        wav = SEG_DIR / f"{s['id']}.wav"
        await edge_tts.Communicate(s["text"], VOICE, rate=RATE).save(str(mp3))
        subprocess.run(
            ["ffmpeg", "-y", "-i", str(mp3), "-ar", "48000", "-ac", "2", str(wav)],
            check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        )
        mp3.unlink(missing_ok=True)


def generate_music_and_sfx(total_duration: float, transitions: list, out_path: Path):
    sr = 48000
    n = int(math.ceil(total_duration * sr))
    t = np.linspace(0, total_duration, n, endpoint=False, dtype=np.float64)

    # Upbeat, colorful pop-synth chord progression (Fmaj7 - G6 - Em7 - Am9)
    chords = [
        [174.61, 220.00, 261.63, 329.63],
        [196.00, 246.94, 293.66, 329.63],
        [164.81, 196.00, 246.94, 293.66],
        [220.00, 261.63, 329.63, 392.00],
    ]
    bar = 3.2
    music = np.zeros(n, dtype=np.float64)

    for idx in range(int(math.ceil(total_duration / bar))):
        s0 = int(idx * bar * sr)
        s1 = min(n, int((idx + 1) * bar * sr))
        if s0 >= n:
            break
        st = t[s0:s1] - idx * bar
        freqs = chords[idx % len(chords)]
        pad = np.zeros_like(st)
        for fi, f in enumerate(freqs):
            w = 0.24 if fi == 0 else 0.14
            pad += w * np.sin(2.0 * np.pi * f * st)
        pulse = 0.76 + 0.24 * np.sin(2.0 * np.pi * 1.8 * st)
        env = np.ones_like(st)
        fade = min(int(0.2 * sr), len(st) // 4)
        if fade > 0:
            env[:fade] = np.linspace(0.0, 1.0, fade)
            env[-fade:] = np.linspace(1.0, 0.0, fade)
        music[s0:s1] += pad * pulse * env

    # Subtle notification / transition chimes
    sfx = np.zeros(n, dtype=np.float64)
    for tr in transitions[1:]:
        i0 = int(tr * sr)
        ds = int(0.35 * sr)
        if i0 + ds < n:
            lt = np.linspace(0, 0.35, ds, endpoint=False)
            chime = np.sin(2.0 * np.pi * 987.77 * lt) * np.exp(-lt * 12.0) * 0.14
            chime += np.sin(2.0 * np.pi * 1318.51 * lt) * np.exp(-lt * 14.0) * 0.10
            sfx[i0:i0 + ds] += chime

    mix = music * 0.42 + sfx * 0.50
    fi, fo = int(0.8 * sr), int(1.8 * sr)
    mix[:fi] *= np.linspace(0.0, 1.0, fi)
    mix[-fo:] *= np.linspace(1.0, 0.0, fo)
    pk = np.max(np.abs(mix))
    if pk > 0:
        mix = mix / pk * 0.42

    stereo = np.stack([mix, mix], axis=1)
    pcm = np.int16(np.clip(stereo, -1.0, 1.0) * 32767)
    with wave.open(str(out_path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())


def split_cues(text: str, start: float, end: float):
    words = text.split()
    chunks, cur = [], []
    for w in words:
        cur.append(w)
        if len(cur) >= 6 or (len(cur) >= 3 and w.endswith((".", ",", "?", "!"))):
            chunks.append(" ".join(cur))
            cur = []
    if cur:
        chunks.append(" ".join(cur))
    tot = sum(len(c) for c in chunks)
    dur = end - start
    cues, cur_t = [], start
    for c in chunks:
        cd = dur * (len(c) / tot)
        cues.append((cur_t, cur_t + cd, c))
        cur_t += cd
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
        wav = SEG_DIR / f"{s['id']}.wav"
        spoken = probe_duration(wav)
        lead = 0.55 if idx == 0 else 0.45
        dur = round(lead + spoken + s["pad_after"], 2)
        frames = int(round(dur * 30))
        dur = round(frames / 30.0, 4)

        transitions.append(cursor)
        all_cues.extend(split_cues(s["text"], cursor + lead, cursor + lead + spoken))

        padded = SEG_DIR / f"{s['id']}_padded.wav"
        subprocess.run(
            [
                "ffmpeg", "-y",
                "-f", "lavfi", "-t", f"{lead:.4f}", "-i", "anullsrc=r=48000:cl=stereo",
                "-i", str(wav),
                "-f", "lavfi", "-t", f"{max(0.1, dur - lead - spoken):.4f}", "-i", "anullsrc=r=48000:cl=stereo",
                "-filter_complex", "[0:a][1:a][2:a]concat=n=3:v=0:a=1[out]",
                "-map", "[out]", "-t", f"{dur:.4f}", str(padded),
            ],
            check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        )
        concat_inputs.append(padded)
        meta.append({
            "index": idx + 1, "id": s["id"], "title": s["title"],
            "start": round(cursor, 4), "end": round(cursor + dur, 4),
            "duration": dur, "frames": frames, "text": s["text"],
        })
        cursor += dur

    total_dur = round(cursor, 4)
    total_frames = sum(m["frames"] for m in meta)

    list_file = SEG_DIR / "concat.txt"
    list_file.write_text("\n".join(f"file '{p.name}'" for p in concat_inputs), encoding="utf-8")
    voice_full = AUDIO_DIR / "voiceover_full.wav"
    subprocess.run(
        ["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", str(list_file), "-c", "copy", str(voice_full)],
        check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )

    music_wav = AUDIO_DIR / "underscore.wav"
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

    (BASE_DIR / "subtitles.srt").write_text(
        "\n".join(f"{i}\n{fmt_srt(st)} --> {fmt_srt(en)}\n{txt}\n" for i, (st, en, txt) in enumerate(all_cues, 1)),
        encoding="utf-8",
    )

    # Mobile-readable 9:16 captions (bottom safe zone above 160px)
    ass_header = """[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Caption,Roboto,46,&H00FFFFFF,&H000000FF,&H200F172A,&HC80F172A,-1,0,0,0,100,100,0.2,0,3,16,0,2,80,80,150,1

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
        json.dumps({"fps": 30, "width": 1080, "height": 1920, "total_duration": total_dur, "total_frames": total_frames, "scenes": meta}, indent=2),
        encoding="utf-8",
    )

    script_md = ["# Narration Script — A2 Modern Pop Reel\n", f"- **Voice:** `{VOICE}` (Indian English)\n", f"- **Duration:** `{total_dur:.2f}s`\n\n"]
    board_md = ["# Storyboard — A2 Modern Pop Reel (9:16)\n\n", "| Scene | Time | Action |\n| :--- | :--- | :--- |\n"]
    for m in meta:
        script_md.append(f"## {m['title']} (`{m['start']:.2f}s – {m['end']:.2f}s`)\n{m['text']}\n\n")
        board_md.append(f"| {m['title']} | `{m['start']:.1f}s – {m['end']:.1f}s` | A2 Modern Pop Story |\n")

    (BASE_DIR / "narration-script.md").write_text("".join(script_md), encoding="utf-8")
    (BASE_DIR / "storyboard.md").write_text("".join(board_md), encoding="utf-8")

    print(f"A2 Audio Ready: {total_dur:.2f}s ({total_frames} frames)")
    for m in meta:
        print(f"  {m['id']}: {m['start']:.2f}s -> {m['end']:.2f}s ({m['duration']:.2f}s)")


if __name__ == "__main__":
    main()
