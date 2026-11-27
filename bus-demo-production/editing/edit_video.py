"""
Revised 180-Second (1920x1080, 30 FPS, 16:9) Product Demonstration Editor.

- Uses redesigned editorial motion graphics for explanatory scenes (1, 2, 8, 9)
- Preserves authentic, unobstructed application recordings for live scenes (3, 4, 5, 6, 7)
  with zero redundant text overlays
- Mixes preserved Piper TTS narration + sidechain-ducked ambient underscore
- Burns in clean ASS captions (Segoe UI Semibold 36px, restrained fade, safe margins)
- Outputs exact 180.000000s (5400 frames) H.264/AAC MP4
"""

from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path
from typing import Optional, Tuple

sys.path.insert(0, str(Path(__file__).resolve().parent))
import graphics  # noqa: E402

ROOT_DIR = Path(__file__).resolve().parent.parent
RECORDINGS_DIR = ROOT_DIR / "recordings"
VOICEOVER_WAV = ROOT_DIR / "voiceover" / "narration.wav"
MUSIC_WAV = ROOT_DIR / "assets" / "music" / "ambient_underscore.wav"
ASS_PATH = ROOT_DIR / "captions" / "subtitles.ass"
OUTPUT_DIR = ROOT_DIR / "output"
TMP_DIR = OUTPUT_DIR / "_tmp_scenes"
FINAL_MP4 = OUTPUT_DIR / "college_bus_tracking_demo.mp4"

FPS = 30
W, H = 1920, 1080


def probe_duration(media_path: Path) -> float:
    out = subprocess.check_output(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "json",
            str(media_path),
        ],
        text=True,
    )
    return float(json.loads(out)["format"]["duration"])


def render_graphic_scene(
    render_fn,
    duration: float,
    out_mp4: Path,
    fade_in: float = 0.35,
    fade_out: float = 0.35,
) -> None:
    """Pipe 1920x1080 RGB24 frames from Pillow renderer directly into FFmpeg H.264."""
    total_frames = int(round(duration * FPS))
    fade_out_start = max(0.0, duration - fade_out)
    vf = f"fade=t=in:st=0:d={fade_in},fade=t=out:st={fade_out_start:.3f}:d={fade_out}"
    cmd = [
        "ffmpeg",
        "-y",
        "-f",
        "rawvideo",
        "-vcodec",
        "rawvideo",
        "-pix_fmt",
        "rgb24",
        "-s",
        f"{W}x{H}",
        "-r",
        str(FPS),
        "-i",
        "-",
        "-vf",
        vf,
        "-c:v",
        "libx264",
        "-preset",
        "fast",
        "-crf",
        "14",
        "-pix_fmt",
        "yuv420p",
        "-t",
        f"{duration:.3f}",
        str(out_mp4),
    ]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    assert proc.stdin is not None
    try:
        for i in range(total_frames):
            prog = i / max(1, total_frames - 1)
            proc.stdin.write(render_fn(prog).tobytes())
        proc.stdin.close()
    finally:
        if proc.wait() != 0:
            raise RuntimeError(f"FFmpeg graphic scene encode failed for {out_mp4}")
    print(f"[SCENE] Rendered graphic scene -> {out_mp4.name} ({duration:.2f}s)")


def render_live_scene(
    src_webm: Path,
    duration: float,
    out_mp4: Path,
    trim_start: float = 0.5,
    zoom_window: Optional[Tuple[float, float, float, float, float]] = None,
) -> None:
    """
    Fit a recorded application WebM to exact duration with smooth ease-in-out
    zoom-in and clean boundary fades. Zero redundant overlay boxes.
    """
    raw_dur = probe_duration(src_webm)
    trim = min(trim_start, max(0.0, raw_dur - 2.0))
    usable = max(0.5, raw_dur - trim)
    pts_factor = duration / usable
    fade_out_start = max(0.0, duration - 0.3)

    if zoom_window:
        zt1, zt2, zmax, fx, fy = zoom_window
        zdur = max(0.1, zt2 - zt1)
        z_amp = zmax - 1.0
        z_expr = (
            f"if(between(t,{zt1:.2f},{zt2:.2f}),"
            f"1+{z_amp:.4f}*0.5*(1-cos(2*PI*(t-{zt1:.2f})/{zdur:.2f})),1)"
        )
        cw_expr = f"trunc(1920/({z_expr})/2)*2"
        ch_expr = f"trunc(1080/({z_expr})/2)*2"
        cx_expr = f"max(0,min(1920-{cw_expr},({fx:.3f}*1920)-({cw_expr}/2)))"
        cy_expr = f"max(0,min(1080-{ch_expr},({fy:.3f}*1080)-({ch_expr}/2)))"
        crop_scale = f"crop=w='{cw_expr}':h='{ch_expr}':x='{cx_expr}':y='{cy_expr}':exact=1,scale=1920:1080:flags=bicubic,"
    else:
        crop_scale = ""

    vf = (
        f"trim=start={trim:.3f},setpts=(PTS-STARTPTS)*{pts_factor:.6f},"
        f"fps={FPS},scale=1920:1080:flags=bicubic,{crop_scale}setsar=1,"
        f"fade=t=in:st=0:d=0.3,fade=t=out:st={fade_out_start:.3f}:d=0.3"
    )

    cmd = [
        "ffmpeg",
        "-y",
        "-i",
        str(src_webm),
        "-vf",
        vf,
        "-t",
        f"{duration:.3f}",
        "-c:v",
        "libx264",
        "-preset",
        "fast",
        "-crf",
        "14",
        "-pix_fmt",
        "yuv420p",
        str(out_mp4),
    ]
    subprocess.run(cmd, check=True)
    print(f"[SCENE] Rendered live scene -> {out_mp4.name} ({duration:.2f}s)")


def render_split_screen_scene(duration: float, out_mp4: Path) -> None:
    """Scene 5: Driver (left) + Student (right) + animated 5-stage Socket.IO pipeline."""
    drv_webm = RECORDINGS_DIR / "scene5_driver_split.webm"
    stu_webm = RECORDINGS_DIR / "scene5_student_split.webm"

    drv_dur = probe_duration(drv_webm)
    stu_dur = probe_duration(stu_webm)
    drv_trim = min(4.0, max(0.0, drv_dur - 4.0))
    stu_trim = min(4.0, max(0.0, stu_dur - 4.0))
    drv_pts = duration / max(0.5, drv_dur - drv_trim)
    stu_pts = duration / max(0.5, stu_dur - stu_trim)

    bg_png = TMP_DIR / "split_bg.png"
    graphics.make_base_canvas().save(bg_png)

    stage_pngs = []
    for i in range(5):
        p = TMP_DIR / f"split_stage_{i}.png"
        graphics.render_split_overlay(i).save(p)
        stage_pngs.append(p)

    fade_out_start = max(0.0, duration - 0.3)

    fc = (
        f"[0:v]format=rgba[bg];"
        f"[1:v]trim=start={drv_trim:.3f},setpts=(PTS-STARTPTS)*{drv_pts:.6f},fps={FPS},scale=944:740:flags=bicubic[drv];"
        f"[2:v]trim=start={stu_trim:.3f},setpts=(PTS-STARTPTS)*{stu_pts:.6f},fps={FPS},scale=944:740:flags=bicubic[stu];"
        f"[bg][drv]overlay=10:74:shortest=1[c1];"
        f"[c1][stu]overlay=966:74:shortest=1[c2];"
        f"[c2][3:v]overlay=0:0:enable='eq(mod(floor(t/1.4)\\,5)\\,0)'[s0];"
        f"[s0][4:v]overlay=0:0:enable='eq(mod(floor(t/1.4)\\,5)\\,1)'[s1];"
        f"[s1][5:v]overlay=0:0:enable='eq(mod(floor(t/1.4)\\,5)\\,2)'[s2];"
        f"[s2][6:v]overlay=0:0:enable='eq(mod(floor(t/1.4)\\,5)\\,3)'[s3];"
        f"[s3][7:v]overlay=0:0:enable='eq(mod(floor(t/1.4)\\,5)\\,4)',"
        f"format=yuv420p,fade=t=in:st=0:d=0.3,fade=t=out:st={fade_out_start:.3f}:d=0.3[out]"
    )

    cmd = [
        "ffmpeg",
        "-y",
        "-loop",
        "1",
        "-i",
        str(bg_png),
        "-i",
        str(drv_webm),
        "-i",
        str(stu_webm),
    ]
    for p in stage_pngs:
        cmd.extend(["-loop", "1", "-i", str(p)])
    cmd.extend(
        [
            "-filter_complex",
            fc,
            "-map",
            "[out]",
            "-t",
            f"{duration:.3f}",
            "-c:v",
            "libx264",
            "-preset",
            "fast",
            "-crf",
            "14",
            "-pix_fmt",
            "yuv420p",
            str(out_mp4),
        ]
    )
    subprocess.run(cmd, check=True)
    print(f"[SCENE] Rendered split-screen scene -> {out_mp4.name} ({duration:.2f}s)")


def main() -> None:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    TMP_DIR.mkdir(parents=True, exist_ok=True)

    scene_files = [TMP_DIR / f"scene_{i:02d}.mp4" for i in range(1, 10)]

    # Exact 180.00s storyboard
    render_graphic_scene(graphics.render_opening_frame, 12.0, scene_files[0], fade_in=0.45, fade_out=0.35)
    render_graphic_scene(graphics.render_problem_frame, 15.0, scene_files[1], fade_in=0.35, fade_out=0.35)

    render_live_scene(
        RECORDINGS_DIR / "scene3_student.webm",
        25.0,
        scene_files[2],
        trim_start=0.5,
        zoom_window=(6.0, 14.0, 1.15, 0.52, 0.56),
    )

    render_live_scene(
        RECORDINGS_DIR / "scene4_driver.webm",
        25.0,
        scene_files[3],
        trim_start=0.5,
        zoom_window=(6.0, 14.0, 1.16, 0.50, 0.34),
    )

    render_split_screen_scene(25.0, scene_files[4])

    render_live_scene(
        RECORDINGS_DIR / "scene6_attendance.webm",
        20.0,
        scene_files[5],
        trim_start=2.5,
        zoom_window=(8.0, 16.0, 1.16, 0.56, 0.35),
    )

    render_live_scene(
        RECORDINGS_DIR / "scene7_admin.webm",
        20.0,
        scene_files[6],
        trim_start=2.0,
        zoom_window=(4.0, 12.0, 1.14, 0.50, 0.56),
    )

    render_graphic_scene(graphics.render_architecture_frame, 23.0, scene_files[7], fade_in=0.35, fade_out=0.35)
    render_graphic_scene(graphics.render_closing_frame, 15.0, scene_files[8], fade_in=0.35, fade_out=0.65)

    concat_list = TMP_DIR / "concat.txt"
    concat_list.write_text(
        "\n".join(f"file '{p.as_posix()}'" for p in scene_files),
        encoding="utf-8",
    )
    silent_mp4 = TMP_DIR / "_silent_master.mp4"
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-f",
            "concat",
            "-safe",
            "0",
            "-i",
            str(concat_list),
            "-c",
            "copy",
            str(silent_mp4),
        ],
        check=True,
    )

    mixed_wav = TMP_DIR / "_mixed_audio.wav"
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-i",
            str(VOICEOVER_WAV),
            "-i",
            str(MUSIC_WAV),
            "-filter_complex",
            (
                "[0:a]aresample=44100,aformat=channel_layouts=stereo,volume=1.15,asplit=2[vo_sc][vo_mix];"
                "[1:a]aresample=44100,aformat=channel_layouts=stereo,volume=0.35[mus];"
                "[mus][vo_sc]sidechaincompress=threshold=0.02:ratio=6:attack=80:release=450[mus_ducked];"
                "[vo_mix][mus_ducked]amix=inputs=2:duration=first:dropout_transition=0,"
                "alimiter=limit=0.95,atrim=0:180.0[aout]"
            ),
            "-map",
            "[aout]",
            "-t",
            "180",
            "-c:a",
            "pcm_s16le",
            str(mixed_wav),
        ],
        check=True,
    )

    ass_escaped = str(ASS_PATH).replace("\\", "/").replace(":", "\\:")
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-i",
            str(silent_mp4),
            "-i",
            str(mixed_wav),
            "-vf",
            f"tpad=stop_mode=clone:stop_duration=0.5,ass='{ass_escaped}',fps=30,scale=1920:1080",
            "-map",
            "0:v:0",
            "-map",
            "1:a:0",
            "-t",
            "180",
            "-c:v",
            "libx264",
            "-preset",
            "medium",
            "-crf",
            "18",
            "-pix_fmt",
            "yuv420p",
            "-c:a",
            "aac",
            "-b:a",
            "192k",
            "-ar",
            "44100",
            "-movflags",
            "+faststart",
            str(FINAL_MP4),
        ],
        check=True,
    )
    print(f"[DONE] Rendered revised 180.00s 1080p demo -> {FINAL_MP4}")


if __name__ == "__main__":
    main()
