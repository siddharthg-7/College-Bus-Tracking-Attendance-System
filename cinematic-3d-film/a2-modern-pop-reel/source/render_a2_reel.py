import json
import shutil
import subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE_DIR = Path(__file__).resolve().parent.parent
ROOT_DIR = BASE_DIR.parent.parent
AUDIO_DIR = BASE_DIR / "audio"
CAPTIONS_DIR = BASE_DIR / "captions"
ASSETS_DIR = BASE_DIR / "assets"
TMP_DIR = BASE_DIR / "_tmp"
REC_DIR = ROOT_DIR / "bus-demo-production" / "recordings"


def main():
    timeline = json.loads((AUDIO_DIR / "timeline.json").read_text(encoding="utf-8"))
    fps = timeline["fps"]
    total_frames = timeline["total_frames"]
    total_dur = timeline["total_duration"]
    scenes = timeline["scenes"]

    if TMP_DIR.exists():
        shutil.rmtree(TMP_DIR)
    TMP_DIR.mkdir(parents=True, exist_ok=True)
    ASSETS_DIR.mkdir(parents=True, exist_ok=True)

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page(viewport={"width": 1080, "height": 1920}, device_scale_factor=1)
        page.goto((BASE_DIR / "source" / "reel.html").as_uri(), wait_until="networkidle")
        page.evaluate("document.fonts.ready")
        page.evaluate(f"window.__setTimings({json.dumps(scenes)})")

        print(f"Rendering A2 Modern Pop 9:16 Reel ({total_frames} frames, {total_dur:.2f}s)...")
        for fi in range(total_frames):
            t = fi / fps
            page.evaluate(f"window.__setTime({t:.6f})")
            page.screenshot(path=str(TMP_DIR / f"f_{fi:05d}.jpg"), type="jpeg", quality=94)

        browser.close()

    raw_mp4 = TMP_DIR / "raw_a2.mp4"
    subprocess.run([
        "ffmpeg", "-y", "-framerate", str(fps),
        "-i", str(TMP_DIR / "f_%05d.jpg"),
        "-c:v", "libx264", "-preset", "medium", "-crf", "17", "-pix_fmt", "yuv420p",
        str(raw_mp4),
    ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

    # Thumbnail from Scene 03/07 hero
    subprocess.run([
        "ffmpeg", "-y", "-ss", f"{scenes[2]['start'] + 2.5:.2f}", "-i", str(raw_mp4),
        "-frames:v", "1", str(BASE_DIR / "thumbnail.png"),
    ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

    # Composite real prototype recordings into Phone Frame (x=140, y=540, w=800, h=960)
    # Scene 04 (Student), Scene 05 (Attendance), Scene 06 (Admin/Driver)
    s4_a, s4_b = scenes[3]["start"], scenes[3]["end"]
    s5_a, s5_b = scenes[4]["start"], scenes[4]["end"]
    s6_a, s6_b = scenes[5]["start"], scenes[5]["end"]

    ass_escaped = (CAPTIONS_DIR / "subtitles.ass").as_posix().replace(":", "\\:")
    final_mp4 = BASE_DIR / "college-bus-tracking-a2-reel.mp4"

    fc = (
        f"[1:v]fps=30,scale=800:960:force_original_aspect_ratio=increase,crop=800:960,setsar=1,setpts=PTS-STARTPTS+{s4_a:.2f}/TB[v_s4];"
        f"[2:v]fps=30,scale=800:960:force_original_aspect_ratio=increase,crop=800:960,setsar=1,setpts=PTS-STARTPTS+{s5_a:.2f}/TB[v_s5];"
        f"[3:v]fps=30,scale=800:960:force_original_aspect_ratio=increase,crop=800:960,setsar=1,setpts=PTS-STARTPTS+{s6_a:.2f}/TB[v_s6];"
        f"[0:v][v_s4]overlay=140:540:enable='between(t,{s4_a + 0.6:.2f},{s4_b:.2f})'[o1];"
        f"[o1][v_s5]overlay=140:540:enable='between(t,{s5_a:.2f},{s5_b:.2f})'[o2];"
        f"[o2][v_s6]overlay=140:540:enable='between(t,{s6_a:.2f},{s6_b - 0.15:.2f})'[o3];"
        f"[o3]ass='{ass_escaped}'[vout]"
    )

    subprocess.run([
        "ffmpeg", "-y",
        "-i", str(raw_mp4),
        "-ss", "2.0", "-t", f"{s4_b - s4_a:.2f}", "-i", str(REC_DIR / "scene3_student.webm"),
        "-ss", "1.5", "-t", f"{s5_b - s5_a:.2f}", "-i", str(REC_DIR / "scene6_attendance.webm"),
        "-ss", "1.0", "-t", f"{s6_b - s6_a:.2f}", "-i", str(REC_DIR / "scene7_admin.webm"),
        "-i", str(AUDIO_DIR / "mix_final.wav"),
        "-filter_complex", fc,
        "-map", "[vout]", "-map", "4:a",
        "-t", f"{total_dur:.4f}",
        "-c:v", "libx264", "-preset", "slow", "-crf", "18", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart",
        str(final_mp4),
    ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

    shutil.rmtree(TMP_DIR, ignore_errors=True)
    print(f"A2 REEL READY: {final_mp4}")


if __name__ == "__main__":
    main()
