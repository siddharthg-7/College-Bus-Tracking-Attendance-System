"""
Deterministic Chromium + Playwright + FFmpeg Motion Explainer Renderer (170.00s, 1080p @ 30 FPS).

Steps HTML5/CSS/SVG scenes deterministically at t = frame / 30.0 via window.setTime(t),
pipes lossless PNG frames directly into FFmpeg H.264, composes Scene 3 with authentic raw UI
recordings from ../bus-demo-production/recordings/, mixes offline Piper voiceover with
sidechain-ducked underscore audio, and burns in synchronized broadcast ASS captions.
"""

from __future__ import annotations

import subprocess
import sys
import time
from pathlib import Path

from playwright.sync_api import Page, sync_playwright

PROJECT_ROOT = Path(__file__).resolve().parent.parent
REPO_ROOT = PROJECT_ROOT.parent
RAW_RECORDINGS = REPO_ROOT / "bus-demo-production" / "recordings"
SCENES_DIR = PROJECT_ROOT / "scenes"
ASSETS_DIR = PROJECT_ROOT / "assets"
VOICEOVER_WAV = PROJECT_ROOT / "voiceover" / "DunesDay_Voiceover.wav"
BGM_WAV = ASSETS_DIR / "ambient_underscore.wav"
ASS_REL_PATH = "captions/DunesDay_Subtitles.ass"
OUTPUT_DIR = PROJECT_ROOT / "output"
TMP_DIR = OUTPUT_DIR / "_tmp"
PREVIEW_DIR = PROJECT_ROOT / "project" / "_preview"
FINAL_MP4 = OUTPUT_DIR / "DunesDay_Motion_Explainer.mp4"

FPS = 30
WIDTH = 1920
HEIGHT = 1080
XFADE_SEC = 0.50
SUB_XFADE_SEC = 0.30


def run_ffmpeg(cmd: list[str], desc: str, cwd: Path | None = None) -> None:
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


def render_html_scene(page: Page, html_name: str, duration_sec: float, out_path: Path) -> None:
    """Deterministically step window.setTime(t) at 30fps in headless Chromium and pipe PNGs into FFmpeg."""
    n_frames = round(duration_sec * FPS)
    url = (SCENES_DIR / html_name).resolve().as_uri()
    page.goto(url, wait_until="load")
    page.evaluate("() => document.fonts ? document.fonts.ready : Promise.resolve()")

    cmd = [
        "ffmpeg", "-y",
        "-f", "image2pipe",
        "-vcodec", "mjpeg",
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
    print(f"[CHROMIUM] Rendering {html_name} ({n_frames} frames / {duration_sec:.2f}s) ...", flush=True)
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
    assert proc.stdin is not None
    try:
        for i in range(n_frames):
            t_sec = i / float(FPS)
            page.evaluate(f"window.setTime({t_sec:.4f})")
            jpg_bytes = page.screenshot(type="jpeg", quality=96)
            proc.stdin.write(jpg_bytes)
    finally:
        proc.stdin.close()
    err = proc.stderr.read().decode("utf-8", errors="replace") if proc.stderr else ""
    ret = proc.wait()
    if ret != 0:
        raise RuntimeError(f"FFmpeg image2pipe failed for '{html_name}' (code {ret}):\n{err[-1000:]}")
    print(f"[CHROMIUM] Rendered {html_name} -> {out_path.name} in {time.time() - t0:.1f}s", flush=True)


def render_split_overlays(page: Page, out_dir: Path) -> list[Path]:
    """Capture 4 transparent RGBA PNG overlays from scene3_split_overlay.html."""
    url = (SCENES_DIR / "scene3_split_overlay.html").resolve().as_uri()
    page.goto(url, wait_until="load")
    paths: list[Path] = []
    for stage in range(4):
        page.evaluate(f"window.setTime({stage * 1.75 + 0.1:.3f})")
        p = out_dir / f"split_ov_{stage}.png"
        p.write_bytes(page.screenshot(type="png", omit_background=True))
        paths.append(p)
    return paths


def render_previews(page: Page) -> None:
    """Capture representative high-resolution keyframe PNGs from all HTML scenes for inspection."""
    PREVIEW_DIR.mkdir(parents=True, exist_ok=True)
    shots = [
        ("scene1_team.html", 9.0, "s1_team.png", False),
        ("scene2_problem.html", 15.0, "s2_problem_mid.png", False),
        ("scene2_problem.html", 27.5, "s2_problem_bridge.png", False),
        ("scene3_intro.html", 4.5, "s3_intro.png", False),
        ("scene4_how_it_works.html", 12.0, "s4_ch1_gps_redis.png", False),
        ("scene4_how_it_works.html", 23.0, "s4_ch2_dijkstra.png", False),
        ("scene4_how_it_works.html", 31.5, "s4_ch3_open.png", False),
        ("scene4_how_it_works.html", 37.0, "s4_ch3_locked.png", False),
        ("scene5_benefits.html", 24.0, "s5_benefits.png", False),
        ("scene6_closing.html", 8.0, "s6_closing.png", False),
    ]
    for html_name, t_sec, out_name, transp in shots:
        page.goto((SCENES_DIR / html_name).resolve().as_uri(), wait_until="load")
        page.evaluate("() => document.fonts ? document.fonts.ready : Promise.resolve()")
        page.evaluate(f"window.setTime({t_sec:.3f})")
        (PREVIEW_DIR / out_name).write_bytes(page.screenshot(type="png", omit_background=transp))
    print(f"[PREVIEW] Captured {len(shots)} scene previews -> {PREVIEW_DIR}", flush=True)


def trim_app_subclip(src: Path, trim_start: float, out_dur: float, speed: float, out_path: Path) -> None:
    n_frames = round(out_dur * FPS)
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


def build_split_subclip(driver_src: Path, student_src: Path, overlays: list[Path], out_dur: float, out_path: Path) -> None:
    n_frames = round(out_dur * FPS)
    seg = out_dur / 4.0
    fc = (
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
        "-filter_complex", fc,
        "-map", "[vout]",
        "-frames:v", str(n_frames),
        "-c:v", "libx264", "-preset", "fast", "-crf", "14", "-pix_fmt", "yuv420p",
        str(out_path),
    ]
    run_ffmpeg(cmd, f"Split-screen 3C ({out_dur:.2f}s)")


def build_scene3(page: Page, out_path: Path) -> None:
    """Assemble Scene 3 (34.50s pre-xfade = 1035 frames): 3-role intro morphing into live UI captures."""
    s3_intro = TMP_DIR / "s3_0_intro.mp4"
    c3a = TMP_DIR / "s3a_student.mp4"
    c3b = TMP_DIR / "s3b_driver.mp4"
    c3c = TMP_DIR / "s3c_split.mp4"
    c3d = TMP_DIR / "s3d_attendance.mp4"
    c3e = TMP_DIR / "s3e_admin.mp4"

    render_html_scene(page, "scene3_intro.html", 6.50, s3_intro)
    overlays = render_split_overlays(page, TMP_DIR)

    trim_app_subclip(RAW_RECORDINGS / "scene3_student.webm", trim_start=3.0, out_dur=6.60, speed=1.45, out_path=c3a)
    trim_app_subclip(RAW_RECORDINGS / "scene4_driver.webm", trim_start=4.0, out_dur=6.20, speed=1.55, out_path=c3b)
    build_split_subclip(RAW_RECORDINGS / "scene5_driver_split.webm", RAW_RECORDINGS / "scene5_student_split.webm", overlays, out_dur=6.80, out_path=c3c)
    trim_app_subclip(RAW_RECORDINGS / "scene6_attendance.webm", trim_start=10.0, out_dur=5.00, speed=1.75, out_path=c3d)
    trim_app_subclip(RAW_RECORDINGS / "scene7_admin.webm", trim_start=2.0, out_dur=4.90, speed=2.40, out_path=c3e)

    # 5 internal 0.30s transitions: offsets = 6.20, 12.50, 18.40, 24.90, 29.60 -> total 34.50s
    fc = (
        f"[0:v][1:v]xfade=transition=smoothleft:duration={SUB_XFADE_SEC}:offset=6.20[x1];"
        f"[x1][2:v]xfade=transition=smoothleft:duration={SUB_XFADE_SEC}:offset=12.50[x2];"
        f"[x2][3:v]xfade=transition=fade:duration={SUB_XFADE_SEC}:offset=18.40[x3];"
        f"[x3][4:v]xfade=transition=fade:duration={SUB_XFADE_SEC}:offset=24.90[x4];"
        f"[x4][5:v]xfade=transition=smoothleft:duration={SUB_XFADE_SEC}:offset=29.60,format=yuv420p[vout]"
    )
    cmd = [
        "ffmpeg", "-y",
        "-i", str(s3_intro), "-i", str(c3a), "-i", str(c3b), "-i", str(c3c), "-i", str(c3d), "-i", str(c3e),
        "-filter_complex", fc,
        "-map", "[vout]",
        "-frames:v", str(round(34.50 * FPS)),
        "-c:v", "libx264", "-preset", "fast", "-crf", "13",
        str(out_path),
    ]
    run_ffmpeg(cmd, "Assemble Scene 3 (34.50s)")


def mix_audio(out_wav: Path) -> None:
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
    run_ffmpeg(cmd, "Mix Piper narration + sidechain-ducked underscore (170.00s)")


def main() -> None:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    TMP_DIR.mkdir(parents=True, exist_ok=True)
    preview_only = "--preview" in sys.argv

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(viewport={"width": WIDTH, "height": HEIGHT}, device_scale_factor=1)
        page = context.new_page()

        if preview_only:
            render_previews(page)
            browser.close()
            return

        s1 = TMP_DIR / "scene1.mp4"
        s2 = TMP_DIR / "scene2.mp4"
        s3 = TMP_DIR / "scene3.mp4"
        s4 = TMP_DIR / "scene4.mp4"
        s5 = TMP_DIR / "scene5.mp4"
        s6 = TMP_DIR / "scene6.mp4"
        mixed_wav = TMP_DIR / "mixed_audio_170s.wav"

        resume = "--resume" in sys.argv
        # Pre-xfade scene durations: 18.50 + 30.50 + 34.50 + 43.50 + 30.50 + 15.00 - 5*0.50 = 170.00s
        if not (resume and s1.exists() and s1.stat().st_size > 100_000):
            render_html_scene(page, "scene1_team.html", 18.50, s1)
        if not (resume and s2.exists() and s2.stat().st_size > 100_000):
            render_html_scene(page, "scene2_problem.html", 30.50, s2)
        if not (resume and s3.exists() and s3.stat().st_size > 100_000):
            build_scene3(page, s3)
        if not (resume and s4.exists() and s4.stat().st_size > 100_000):
            render_html_scene(page, "scene4_how_it_works.html", 43.50, s4)
        if not (resume and s5.exists() and s5.stat().st_size > 100_000):
            render_html_scene(page, "scene5_benefits.html", 30.50, s5)
        if not (resume and s6.exists() and s6.stat().st_size > 100_000):
            render_html_scene(page, "scene6_closing.html", 15.00, s6)
        browser.close()

    mix_audio(mixed_wav)

    # Smooth 0.50s transitions at 18.00, 48.00, 82.00, 125.00, 155.00 -> exact 170.00s master
    fc_final = (
        f"[0:v][1:v]xfade=transition=fade:duration={XFADE_SEC}:offset=18.00[v1];"
        f"[v1][2:v]xfade=transition=smoothleft:duration={XFADE_SEC}:offset=48.00[v2];"
        f"[v2][3:v]xfade=transition=fade:duration={XFADE_SEC}:offset=82.00[v3];"
        f"[v3][4:v]xfade=transition=fade:duration={XFADE_SEC}:offset=125.00[v4];"
        f"[v4][5:v]xfade=transition=dissolve:duration={XFADE_SEC}:offset=155.00,"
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
        "-c:v", "libx264", "-preset", "medium", "-crf", "17",
        "-profile:v", "high", "-level:v", "4.1", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
        "-movflags", "+faststart",
        str(FINAL_MP4),
    ]
    run_ffmpeg(cmd_final, "Master encode + ASS captions -> DunesDay_Motion_Explainer.mp4", cwd=PROJECT_ROOT)
    print(f"[DONE] Written {FINAL_MP4} ({FINAL_MP4.stat().st_size / (1024*1024):.2f} MB)")


if __name__ == "__main__":
    main()
