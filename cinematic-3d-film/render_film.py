import json
import shutil
import subprocess
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE_DIR = Path(__file__).resolve().parent
ROOT_DIR = BASE_DIR.parent
AUDIO_DIR = BASE_DIR / "audio"
CAPTIONS_DIR = BASE_DIR / "captions"
FINAL_DIR = BASE_DIR / "final"
TMP_DIR = BASE_DIR / "_tmp_film"
REC_DIR = ROOT_DIR / "bus-demo-production" / "recordings"


def render_worker(worker_id: int, num_workers: int, total_frames: int, fps: int):
    frames_dir = TMP_DIR / "frames"
    frames_dir.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True, args=["--use-gl=angle", "--use-angle=swiftshader"])
        page = browser.new_page(viewport={"width": 1920, "height": 1080}, device_scale_factor=1)
        page.goto((BASE_DIR / "film.html").as_uri(), wait_until="networkidle")
        page.evaluate("document.fonts.ready")

        for fi in range(worker_id, total_frames, num_workers):
            out_jpg = frames_dir / f"f_{fi:05d}.jpg"
            if out_jpg.exists():
                continue
            t = fi / fps
            page.evaluate(f"window.__setTime({t:.6f})")
            page.screenshot(path=str(out_jpg), type="jpeg", quality=94)

        browser.close()
    print(f"Worker {worker_id} finished.")


def main():
    timeline = json.loads((AUDIO_DIR / "timeline.json").read_text(encoding="utf-8"))
    fps = timeline["fps"]
    total_frames = timeline["total_frames"]
    total_dur = timeline["total_duration"]

    if len(sys.argv) == 3 and sys.argv[1] == "--worker":
        wid, nwork = map(int, sys.argv[2].split("/"))
        render_worker(wid, nwork, total_frames, fps)
        return

    (TMP_DIR / "frames").mkdir(parents=True, exist_ok=True)
    FINAL_DIR.mkdir(parents=True, exist_ok=True)

    # Spawn 4 parallel Playwright WebGL workers
    num_workers = 4
    print(f"Launching {num_workers} parallel WebGL renderers for {total_frames} frames ({total_dur:.2f}s)...")
    procs = [
        subprocess.Popen([sys.executable, str(Path(__file__)), "--worker", f"{w}/{num_workers}"])
        for w in range(num_workers)
    ]
    for pr in procs:
        ret = pr.wait()
        if ret != 0:
            raise RuntimeError(f"Worker exited with code {ret}")

    print("Encoding raw 3D video...")
    raw_mp4 = TMP_DIR / "raw_3d.mp4"
    subprocess.run([
        "ffmpeg", "-y", "-framerate", str(fps),
        "-i", str(TMP_DIR / "frames" / "f_%05d.jpg"),
        "-c:v", "libx264", "-preset", "medium", "-crf", "17", "-pix_fmt", "yuv420p",
        str(raw_mp4),
    ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

    # Save thumbnail from Scene 04 (3D bus journey at t=60s)
    subprocess.run([
        "ffmpeg", "-y", "-ss", "60.0", "-i", str(raw_mp4),
        "-frames:v", "1", str(FINAL_DIR / "thumbnail.png"),
    ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

    # Composite real prototype recordings into Scene 05 (71.00..89.13), Scene 06 (89.13..108.33), Scene 07 (108.33..127.07)
    # Product frame inner area: x=1016, y=177, w=840, h=698
    ass_escaped = (CAPTIONS_DIR / "subtitles.ass").as_posix().replace(":", "\\:")
    final_mp4 = FINAL_DIR / "college-bus-tracking-product-film.mp4"
    print("Compositing prototype recordings, subtitles, and audio...")

    filter_complex = (
        "[1:v]fps=30,scale=840:698:force_original_aspect_ratio=increase,crop=840:698,setsar=1,setpts=PTS-STARTPTS+71.00/TB[s5];"
        "[2:v]fps=30,scale=840:698:force_original_aspect_ratio=increase,crop=840:698,setsar=1,setpts=PTS-STARTPTS+89.13/TB[s6];"
        "[3:v]fps=30,scale=840:698:force_original_aspect_ratio=increase,crop=840:698,setsar=1,setpts=PTS-STARTPTS+108.33/TB[s7];"
        "[0:v][s5]overlay=1016:177:enable='between(t,71.2,89.13)'[v1];"
        "[v1][s6]overlay=1016:177:enable='between(t,89.13,108.33)'[v2];"
        "[v2][s7]overlay=1016:177:enable='between(t,108.33,126.9)'[v3];"
        f"[v3]ass='{ass_escaped}'[vout]"
    )

    subprocess.run([
        "ffmpeg", "-y",
        "-i", str(raw_mp4),
        "-ss", "1.0", "-t", "18.13", "-i", str(REC_DIR / "scene3_student.webm"),
        "-ss", "1.5", "-t", "19.20", "-i", str(REC_DIR / "scene6_attendance.webm"),
        "-ss", "1.0", "-t", "18.74", "-i", str(REC_DIR / "scene7_admin.webm"),
        "-i", str(AUDIO_DIR / "mix_final.wav"),
        "-filter_complex", filter_complex,
        "-map", "[vout]", "-map", "4:a",
        "-t", f"{total_dur:.4f}",
        "-c:v", "libx264", "-preset", "slow", "-crf", "18", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart",
        str(final_mp4),
    ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

    shutil.rmtree(TMP_DIR, ignore_errors=True)
    print(f"FINAL FILM READY: {final_mp4}")


if __name__ == "__main__":
    main()
