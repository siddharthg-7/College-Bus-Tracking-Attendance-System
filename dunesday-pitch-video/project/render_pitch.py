"""
Master renderer for Team DunesDay competition pitch video (16:9, 1920x1080, 30fps, 170.00s).

Renders graphic scenes (1, 2, 4, 5, 6) via Python/Pillow piped into FFmpeg, composes Scene 3
from authentic raw application recordings in ../bus-demo-production/recordings/ with a
synchronized split-screen telemetry view, mixes sidechain-ducked background music with
offline Piper voiceover, joins all scenes via smooth FFmpeg xfade transitions, and burns
in broadcast-clean ASS subtitles while also keeping standalone SRT/WAV/TXT outputs.
"""

from __future__ import annotations

import os
import subprocess
import sys
import time
from pathlib import Path

from PIL import Image

PROJECT_ROOT = Path(__file__).resolve().parent.parent
REPO_ROOT = PROJECT_ROOT.parent
RAW_RECORDINGS = REPO_ROOT / "bus-demo-production" / "recordings"
ASSETS_DIR = PROJECT_ROOT / "assets"
VOICEOVER_WAV = PROJECT_ROOT / "voiceover" / "DunesDay_Voiceover.wav"
BGM_WAV = ASSETS_DIR / "ambient_underscore.wav"
ASS_REL_PATH = "captions/DunesDay_Subtitles.ass"
OUTPUT_DIR = PROJECT_ROOT / "output"
TMP_DIR = OUTPUT_DIR / "_tmp"
FINAL_MP4 = OUTPUT_DIR / "DunesDay_Project_Pitch.mp4"

FPS = 30
WIDTH = 1920
HEIGHT = 1080
XFADE_SEC = 0.50       # 15 frames per main scene transition
SUB_XFADE_SEC = 0.30   # 9 frames per Scene 3 sub-clip transition

sys.path.insert(0, str(Path(__file__).resolve().parent))
import graphics  # noqa: E402


def run_ffmpeg(cmd: list[str], desc: str, cwd: Path | None = None) -> None:
    """Execute an FFmpeg command and raise a clear error if it fails."""
    t0 = time.time()
    print(f"[FFMPEG] {desc} ...", flush=True)
    proc = subprocess.run(
        cmd,
        cwd=str(cwd) if cwd else None,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
    )
    if proc.returncode != 0:
        tail = "\n".join(proc.stdout.splitlines()[-30:])
        raise RuntimeError(f"FFmpeg failed during '{desc}' (code {proc.returncode}):\n{tail}")
    print(f"[FFMPEG] {desc} done in {time.time() - t0:.1f}s", flush=True)


def render_graphic_scene(name: str, duration_sec: float, render_fn, out_path: Path) -> None:
    """Stream exact frame count of a Pillow graphic scene into FFmpeg H.264 lossless intermediate."""
    n_frames = round(duration_sec * FPS)
    cmd = [
        "ffmpeg", "-y",
        "-f", "rawvideo",
        "-vcodec", "rawvideo",
        "-pix_fmt", "rgb24",
        "-s", f"{WIDTH}x{HEIGHT}",
        "-r", str(FPS),
        "-i", "-",
        "-an",
        "-c:v", "libx264",
        "-preset", "fast",
        "-crf", "12",
        "-pix_fmt", "yuv420p",
        str(out_path),
    ]
    t0 = time.time()
    print(f"[SCENE] Rendering {name} ({n_frames} frames / {duration_sec:.2f}s) ...", flush=True)
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
    assert proc.stdin is not None
    try:
        for i in range(n_frames):
            progress = i / max(1, n_frames - 1)
            frame: Image.Image = render_fn(progress)
            if frame.size != (WIDTH, HEIGHT) or frame.mode != "RGB":
                frame = frame.convert("RGB").resize((WIDTH, HEIGHT))
            proc.stdin.write(frame.tobytes())
    finally:
        proc.stdin.close()
    stderr_out = proc.stderr.read().decode("utf-8", errors="replace") if proc.stderr else ""
    ret = proc.wait()
    if ret != 0:
        raise RuntimeError(f"Graphic scene pipe '{name}' failed (code {ret}):\n{stderr_out[-1000:]}")
    print(f"[SCENE] Rendered {name} in {time.time() - t0:.1f}s", flush=True)


def render_split_overlay_pngs(out_dir: Path) -> list[Path]:
    """Export the 4 active-stage RGBA overlays used in Scene 3C Split-Screen."""
    paths: list[Path] = []
    for stage in range(4):
        p = out_dir / f"split_overlay_{stage}.png"
        graphics.render_split_overlay(stage).save(p, format="PNG")
        paths.append(p)
    return paths


def trim_app_subclip(src: Path, trim_start: float, out_dur: float, speed: float, out_path: Path) -> None:
    """Trim and normalize a native 1080p raw UI recording to exact 30fps without cropping UI details."""
    n_frames = round(out_dur * FPS)
    # Subtle micro-scale polish via lanczos; preserve native crisp typography & map tiles
    vf = (
        f"setpts=(PTS-STARTPTS)/{speed:.4f},"
        f"fps={FPS},"
        f"scale={WIDTH}:{HEIGHT}:flags=lanczos,"
        f"setsar=1,"
        f"format=yuv420p"
    )
    cmd = [
        "ffmpeg", "-y",
        "-ss", f"{trim_start:.2f}",
        "-i", str(src),
        "-an",
        "-vf", vf,
        "-frames:v", str(n_frames),
        "-c:v", "libx264", "-preset", "fast", "-crf", "14",
        str(out_path),
    ]
    run_ffmpeg(cmd, f"Sub-clip {out_path.name} ({out_dur:.2f}s)")


def build_split_subclip(
    driver_src: Path,
    student_src: Path,
    overlays: list[Path],
    out_dur: float,
    out_path: Path,
) -> None:
    """Compose Driver (left) + Student (right) real-time split screen with cycling 4-stage pipeline."""
    n_frames = round(out_dur * FPS)
    seg = out_dur / 4.0
    # Left & right panels are 1280x1000 -> scaled cleanly to 960x750 at y=64
    filter_complex = (
        f"[0:v]setpts=(PTS-STARTPTS)/2.0,fps={FPS},scale=960:750:flags=lanczos,setsar=1[drv];"
        f"[1:v]setpts=(PTS-STARTPTS)/2.0,fps={FPS},scale=960:750:flags=lanczos,setsar=1[stu];"
        f"color=c=#070B14:s={WIDTH}x{HEIGHT}:r={FPS}:d={out_dur:.2f}[bg];"
        f"[bg][drv]overlay=0:64:shortest=1[b1];"
        f"[b1][stu]overlay=960:64:shortest=1[b2];"
        f"[b2][2:v]overlay=0:0:enable='lt(t,{seg:.3f})'[o0];"
        f"[o0][3:v]overlay=0:0:enable='between(t,{seg:.3f},{2*seg:.3f})'[o1];"
        f"[o1][4:v]overlay=0:0:enable='between(t,{2*seg:.3f},{3*seg:.3f})'[o2];"
        f"[o2][5:v]overlay=0:0:enable='gte(t,{3*seg:.3f})'[vout]"
    )
    cmd = [
        "ffmpeg", "-y",
        "-ss", "6.0", "-i", str(driver_src),
        "-ss", "6.0", "-i", str(student_src),
        "-loop", "1", "-t", f"{out_dur:.2f}", "-i", str(overlays[0]),
        "-loop", "1", "-t", f"{out_dur:.2f}", "-i", str(overlays[1]),
        "-loop", "1", "-t", f"{out_dur:.2f}", "-i", str(overlays[2]),
        "-loop", "1", "-t", f"{out_dur:.2f}", "-i", str(overlays[3]),
        "-filter_complex", filter_complex,
        "-map", "[vout]",
        "-frames:v", str(n_frames),
        "-c:v", "libx264", "-preset", "fast", "-crf", "14", "-pix_fmt", "yuv420p",
        str(out_path),
    ]
    run_ffmpeg(cmd, f"Split-screen 3C ({out_dur:.2f}s)")


def build_scene3_live_demo(out_path: Path) -> None:
    """Assemble Scene 3 (42.50s pre-xfade = 1275 frames) from raw .webm captures."""
    overlays = render_split_overlay_pngs(TMP_DIR)

    c3a = TMP_DIR / "s3a_student.mp4"
    c3b = TMP_DIR / "s3b_driver.mp4"
    c3c = TMP_DIR / "s3c_split.mp4"
    c3d = TMP_DIR / "s3d_attendance.mp4"
    c3e = TMP_DIR / "s3e_admin.mp4"

    # Pre-xfade durations: 9.80 + 6.80 + 6.50 + 10.30 + 10.30 - 4*0.30 = 42.50s
    trim_app_subclip(RAW_RECORDINGS / "scene3_student.webm", trim_start=3.0, out_dur=9.80, speed=1.35, out_path=c3a)
    trim_app_subclip(RAW_RECORDINGS / "scene4_driver.webm", trim_start=4.0, out_dur=6.80, speed=1.50, out_path=c3b)
    build_split_subclip(RAW_RECORDINGS / "scene5_driver_split.webm", RAW_RECORDINGS / "scene5_student_split.webm", overlays, out_dur=6.50, out_path=c3c)
    trim_app_subclip(RAW_RECORDINGS / "scene6_attendance.webm", trim_start=5.0, out_dur=10.30, speed=1.45, out_path=c3d)
    trim_app_subclip(RAW_RECORDINGS / "scene7_admin.webm", trim_start=2.0, out_dur=10.30, speed=1.25, out_path=c3e)

    # Chain 0.30s smooth transitions across 3A -> 3B -> 3C -> 3D -> 3E
    fc = (
        f"[0:v][1:v]xfade=transition=smoothleft:duration={SUB_XFADE_SEC}:offset=9.50[x1];"
        f"[x1][2:v]xfade=transition=fade:duration={SUB_XFADE_SEC}:offset=16.00[x2];"
        f"[x2][3:v]xfade=transition=fade:duration={SUB_XFADE_SEC}:offset=22.20[x3];"
        f"[x3][4:v]xfade=transition=smoothleft:duration={SUB_XFADE_SEC}:offset=32.20,format=yuv420p[vout]"
    )
    cmd = [
        "ffmpeg", "-y",
        "-i", str(c3a), "-i", str(c3b), "-i", str(c3c), "-i", str(c3d), "-i", str(c3e),
        "-filter_complex", fc,
        "-map", "[vout]",
        "-frames:v", str(round(42.50 * FPS)),
        "-c:v", "libx264", "-preset", "fast", "-crf", "13",
        str(out_path),
    ]
    run_ffmpeg(cmd, "Assemble Scene 3 live proof (42.50s)")


def mix_audio(out_wav: Path) -> None:
    """Sidechain-duck ambient underscore beneath offline Piper voiceover cleanly at 48kHz stereo."""
    fc = (
        "[0:a]aformat=sample_rates=48000:channel_layouts=stereo,apad,atrim=0:170.0,asetpts=PTS-STARTPTS,asplit=2[vo_sc][vo_mix];"
        "[1:a]aformat=sample_rates=48000:channel_layouts=stereo,aloop=loop=-1:size=2e+09,atrim=0:170.0,"
        "afade=t=in:st=0:d=1.5,afade=t=out:st=167.0:d=3.0,volume=0.14[bgm];"
        "[bgm][vo_sc]sidechaincompress=threshold=0.015:ratio=5:attack=40:release=350[bgm_ducked];"
        "[vo_mix][bgm_ducked]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.95,atrim=0:170.0[aout]"
    )
    cmd = [
        "ffmpeg", "-y",
        "-i", str(VOICEOVER_WAV),
        "-i", str(BGM_WAV),
        "-filter_complex", fc,
        "-map", "[aout]",
        "-c:a", "pcm_s16le",
        str(out_wav),
    ]
    run_ffmpeg(cmd, "Mix voiceover + sidechain-ducked ambient underscore (170.00s)")


def main() -> None:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    TMP_DIR.mkdir(parents=True, exist_ok=True)

    s1 = TMP_DIR / "scene1_team.mp4"
    s2 = TMP_DIR / "scene2_problem.mp4"
    s3 = TMP_DIR / "scene3_solution_live.mp4"
    s4 = TMP_DIR / "scene4_tech.mp4"
    s5 = TMP_DIR / "scene5_benefits.mp4"
    s6 = TMP_DIR / "scene6_closing.mp4"
    mixed_wav = TMP_DIR / "mixed_audio_170s.wav"

    reuse = "--reuse-scenes" in sys.argv

    # Pre-xfade scene durations: 16.50 + 28.50 + 42.50 + 38.50 + 30.50 + 16.00 - 5*0.50 = 170.00s
    if not (reuse and s1.exists()):
        render_graphic_scene("Scene 1 (Team)", 16.50, graphics.render_scene1_team, s1)
    if not (reuse and s2.exists()):
        render_graphic_scene("Scene 2 (Problem)", 28.50, graphics.render_scene2_problem, s2)
    build_scene3_live_demo(s3)
    if not (reuse and s4.exists()):
        render_graphic_scene("Scene 4 (Tech & Honest AI)", 38.50, graphics.render_scene4_tech, s4)
    if not (reuse and s5.exists()):
        render_graphic_scene("Scene 5 (Benefits)", 30.50, graphics.render_scene5_benefits, s5)
    if not (reuse and s6.exists()):
        render_graphic_scene("Scene 6 (Closing)", 16.00, graphics.render_scene6_closing, s6)

    if not (reuse and mixed_wav.exists()):
        mix_audio(mixed_wav)

    # Final master assembly with smooth 0.50s xfades at 16.0, 44.0, 86.0, 124.0, 154.0 + ASS subtitle burn-in
    fc_final = (
        f"[0:v][1:v]xfade=transition=fade:duration={XFADE_SEC}:offset=16.00[v1];"
        f"[v1][2:v]xfade=transition=smoothleft:duration={XFADE_SEC}:offset=44.00[v2];"
        f"[v2][3:v]xfade=transition=fade:duration={XFADE_SEC}:offset=86.00[v3];"
        f"[v3][4:v]xfade=transition=fade:duration={XFADE_SEC}:offset=124.00[v4];"
        f"[v4][5:v]xfade=transition=dissolve:duration={XFADE_SEC}:offset=154.00,"
        f"ass={ASS_REL_PATH},tpad=stop_mode=clone:stop_duration=0.2,trim=duration=170.00,format=yuv420p[vfinal]"
    )
    cmd_final = [
        "ffmpeg", "-y",
        "-i", str(s1), "-i", str(s2), "-i", str(s3),
        "-i", str(s4), "-i", str(s5), "-i", str(s6),
        "-i", str(mixed_wav),
        "-filter_complex", fc_final,
        "-map", "[vfinal]",
        "-map", "6:a",
        "-t", "170.00",
        "-c:v", "libx264",
        "-preset", "medium",
        "-crf", "17",
        "-profile:v", "high",
        "-level:v", "4.1",
        "-pix_fmt", "yuv420p",
        "-c:a", "aac",
        "-b:a", "192k",
        "-ar", "48000",
        "-movflags", "+faststart",
        str(FINAL_MP4),
    ]
    run_ffmpeg(cmd_final, "Final master encode + ASS caption burn-in -> DunesDay_Project_Pitch.mp4", cwd=PROJECT_ROOT)
    print(f"[DONE] Final pitch video written to {FINAL_MP4} ({FINAL_MP4.stat().st_size / (1024*1024):.2f} MB)")


if __name__ == "__main__":
    main()
