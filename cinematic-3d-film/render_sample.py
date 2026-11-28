import asyncio
import shutil
import subprocess
from pathlib import Path

import edge_tts
from playwright.sync_api import sync_playwright

BASE_DIR = Path(__file__).resolve().parent
ROOT_DIR = BASE_DIR.parent
TMP_DIR = BASE_DIR / "_tmp_sample"
OUT_DIR = BASE_DIR / "sample_output"
REC_DIR = ROOT_DIR / "bus-demo-production" / "recordings"

SAMPLE_DUR = 18.0
FPS = 30
TOTAL_FRAMES = int(SAMPLE_DUR * FPS)

SAMPLE_TEXT = (
    "Every morning starts at the stop, waiting without certainty. "
    "Connected in real time, the bus streams live GPS across the campus map—bringing "
    "accurate arrival times straight to the student's live app."
)


async def build_sample_audio(out_wav: Path):
    mp3 = TMP_DIR / "sample_tts.mp3"
    comm = edge_tts.Communicate(SAMPLE_TEXT, "en-US-AndrewNeural", rate="+4%")
    await comm.save(str(mp3))
    subprocess.run(
        ["ffmpeg", "-y", "-i", str(mp3), "-ar", "48000", "-ac", "2", str(out_wav)],
        check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )


def main():
    if TMP_DIR.exists():
        shutil.rmtree(TMP_DIR)
    TMP_DIR.mkdir(parents=True, exist_ok=True)
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    tts_wav = TMP_DIR / "tts.wav"
    asyncio.run(build_sample_audio(tts_wav))

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True, args=["--use-gl=angle", "--use-angle=swiftshader"])
        page = browser.new_page(viewport={"width": 1920, "height": 1080}, device_scale_factor=1)
        page.goto((BASE_DIR / "sample_preview.html").as_uri(), wait_until="networkidle")
        page.evaluate("document.fonts.ready")

        print(f"Rendering 18s 3D sample ({TOTAL_FRAMES} frames)...")
        for fi in range(TOTAL_FRAMES):
            t = fi / FPS
            page.evaluate(f"window.__setTime({t:.6f})")
            page.screenshot(path=str(TMP_DIR / f"f_{fi:05d}.jpg"), type="jpeg", quality=95)
        browser.close()

    raw_mp4 = TMP_DIR / "raw_3d.mp4"
    subprocess.run([
        "ffmpeg", "-y", "-framerate", str(FPS),
        "-i", str(TMP_DIR / "f_%05d.jpg"),
        "-c:v", "libx264", "-preset", "medium", "-crf", "17", "-pix_fmt", "yuv420p",
        str(raw_mp4),
    ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

    # Composite real Student Dashboard recording into World 3 (t = 12.2s..18.0s)
    # Product frame inner area: x=1016 (1920-64-840), y=177 (135+42), w=840, h=698
    sample_out = OUT_DIR / "Sample_18s_3D_Worlds.mp4"
    subprocess.run([
        "ffmpeg", "-y",
        "-i", str(raw_mp4),
        "-ss", "3.0", "-t", "5.8", "-i", str(REC_DIR / "scene3_student.webm"),
        "-i", str(tts_wav),
        "-filter_complex",
        (
            "[1:v]fps=30,scale=840:698:force_original_aspect_ratio=increase,"
            "crop=840:698,setsar=1,setpts=PTS-STARTPTS+12.2/TB[app];"
            "[0:v][app]overlay=1016:177:enable='gte(t,12.8)'[vout];"
            "[2:a]adelay=500|500,apad=whole_dur=18[aout]"
        ),
        "-map", "[vout]", "-map", "[aout]",
        "-t", "18.0",
        "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart",
        str(sample_out),
    ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

    shutil.rmtree(TMP_DIR, ignore_errors=True)
    print(f"Sample ready: {sample_out}")


if __name__ == "__main__":
    main()
