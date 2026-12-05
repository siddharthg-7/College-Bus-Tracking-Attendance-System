"""
Synchronized 3-Dashboard Hackathon Demo Video Generator
Architecture:
  PYTHON GPS SIMULATOR (1 single geolocation stream on driver1)
        -> DriverDashboard (watchPosition -> Socket.IO send-location-batch)
        -> Node.js Backend (Socket.IO broadcast receive-location & eta-update)
        -> DRIVER + STUDENT + ADMIN live desktop dashboards simultaneously
        -> Screen Recording -> 1920x1080 MP4 (demo_workflow_3roles.mp4)
"""

import json
import shutil
import sqlite3
import subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
DB_PATH = ROOT / "backend" / "database" / "bus_tracker.db"
TMP_VIDEO_DIR = ROOT / "_demo_rec_tmp"
OUT_MP4 = ROOT / "demo_workflow_3roles.mp4"


def get_driver_route_stops():
    conn = sqlite3.connect(str(DB_PATH))
    conn.row_factory = sqlite3.Row
    row = conn.execute(
        """
        SELECT b.id AS bus_id, b.route_id, b.bus_number
        FROM users u
        JOIN buses b ON b.driver_id = u.id
        WHERE u.username = 'driver1'
        """
    ).fetchone()
    if not row:
        raise RuntimeError("driver1 bus not found in SQLite database")
    stops = conn.execute(
        """
        SELECT id, name, latitude, longitude, sequence_order
        FROM stops
        WHERE route_id = ?
        ORDER BY sequence_order
        """,
        (row["route_id"],),
    ).fetchall()
    conn.close()
    return dict(row), [dict(s) for s in stops]


def reset_and_get_driver_token(req_ctx):
    """Authenticate as driver1 via Vite/API and reset any stale active trip."""
    login_res = req_ctx.request.post(
        "http://localhost:5173/api/auth/login",
        data={"username": "driver1", "password": "password123"},
    )
    if not login_res.ok:
        raise RuntimeError(f"Login failed: {login_res.status}")
    token = login_res.json()["data"]["token"]

    req_ctx.request.post(
        "http://localhost:5173/api/driver/trip/end",
        headers={"Authorization": f"Bearer {token}"},
    )
    return token


def push_gps_to_backend(req_ctx, token, lat, lng, speed=36):
    res = req_ctx.request.post(
        "http://localhost:5173/api/driver/location",
        headers={"Authorization": f"Bearer {token}"},
        data={"latitude": lat, "longitude": lng, "speed": speed},
    )
    return res.status


def build_waypoints(stops, steps_per_segment=4):
    pts = []
    for i in range(len(stops) - 1):
        a, b = stops[i], stops[i + 1]
        for s in range(steps_per_segment):
            t = s / steps_per_segment
            pts.append((
                a["latitude"] + (b["latitude"] - a["latitude"]) * t,
                a["longitude"] + (b["longitude"] - a["longitude"]) * t,
            ))
    pts.append((stops[-1]["latitude"], stops[-1]["longitude"]))
    return pts


def login_role(context, role_btn, expected_path):
    page = context.new_page()
    page.goto("http://localhost:5173/login", wait_until="networkidle")
    page.get_by_role("button", name=role_btn).click()
    page.locator("button[type='submit']").click()
    page.wait_for_url(f"**{expected_path}**", timeout=12000)
    page.wait_for_timeout(1200)
    return page


def main():
    bus_info, stops = get_driver_route_stops()
    waypoints = build_waypoints(stops, steps_per_segment=4)

    if TMP_VIDEO_DIR.exists():
        shutil.rmtree(TMP_VIDEO_DIR)
    for sub in ("driver", "student", "admin"):
        (TMP_VIDEO_DIR / sub).mkdir(parents=True, exist_ok=True)

    start_lat, start_lng = waypoints[0]

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        api_ctx = browser.new_context()
        driver_token = reset_and_get_driver_token(api_ctx)

        # Desktop viewports so maps + KPIs + stop lists render in full desktop mode
        driver_ctx = browser.new_context(
            viewport={"width": 1280, "height": 720},
            geolocation={"latitude": start_lat, "longitude": start_lng, "accuracy": 5},
            permissions=["geolocation"],
            record_video_dir=str(TMP_VIDEO_DIR / "driver"),
            record_video_size={"width": 1280, "height": 720},
        )
        student_ctx = browser.new_context(
            viewport={"width": 1280, "height": 720},
            geolocation={"latitude": stops[1]["latitude"], "longitude": stops[1]["longitude"], "accuracy": 10},
            permissions=["geolocation"],
            record_video_dir=str(TMP_VIDEO_DIR / "student"),
            record_video_size={"width": 1280, "height": 720},
        )
        admin_ctx = browser.new_context(
            viewport={"width": 1440, "height": 540},
            record_video_dir=str(TMP_VIDEO_DIR / "admin"),
            record_video_size={"width": 1440, "height": 540},
        )

        driver_page = login_role(driver_ctx, "driver", "/driver")
        student_page = login_role(student_ctx, "student", "/student")
        admin_page = login_role(admin_ctx, "admin", "/admin")

        # Student confirms attendance before bus arrives
        coming_btn = student_page.get_by_role("button", name="I'm Coming")
        if coming_btn.count() > 0 and coming_btn.first.is_enabled():
            coming_btn.first.click()
            student_page.wait_for_timeout(600)

        # Driver starts trip (begins watchPosition + Socket.IO stream)
        start_btn = driver_page.get_by_role("button", name="Start Trip")
        if start_btn.count() > 0:
            start_btn.first.click()
            driver_page.wait_for_timeout(1200)

        # Single Python GPS stream -> Node.js Backend -> Socket.IO -> Driver + Student + Admin
        sent_ok = 0
        for lat, lng in waypoints:
            status = push_gps_to_backend(api_ctx, driver_token, lat, lng, speed=36)
            if status == 200:
                sent_ok += 1
            driver_page.wait_for_timeout(650)

        print(f"GPS_POINTS_INGESTED: {sent_ok}/{len(waypoints)}")
        driver_page.wait_for_timeout(1500)

        d_vid = driver_page.video.path()
        s_vid = student_page.video.path()
        a_vid = admin_page.video.path()

        api_ctx.close()
        driver_ctx.close()
        student_ctx.close()
        admin_ctx.close()
        browser.close()

    # Composite into 1920x1080:
    # Top row: Driver (960x540) | Student (960x540)
    # Bottom row: Admin (1920x540)
    filter_complex = (
        "[0:v]scale=960:540,setpts=0.75*PTS,"
        "drawbox=x=0:y=0:w=960:h=30:color=0x0f172a@0.88:t=fill,"
        f"drawtext=text='DRIVER 1 ({bus_info['bus_number']}) - GPS Source':x=16:y=7:fontsize=15:fontcolor=white[v0];"
        "[1:v]scale=960:540,setpts=0.75*PTS,"
        "drawbox=x=0:y=0:w=960:h=30:color=0x1d4ed8@0.88:t=fill,"
        "drawtext=text='STUDENT (student1 - Route R1) - Live ETA & Lock':x=16:y=7:fontsize=15:fontcolor=white[v1];"
        "[2:v]scale=1920:540,setpts=0.75*PTS,"
        "drawbox=x=0:y=0:w=1920:h=30:color=0x065f46@0.88:t=fill,"
        "drawtext=text='ADMIN (Fleet Operations) - Live Multi-Bus Monitor':x=16:y=7:fontsize=15:fontcolor=white[v2];"
        "[v0][v1]hstack=inputs=2[top];"
        "[top][v2]vstack=inputs=2[out]"
    )
    ffmpeg_cmd = [
        "ffmpeg",
        "-y",
        "-i", str(d_vid),
        "-i", str(s_vid),
        "-i", str(a_vid),
        "-filter_complex", filter_complex,
        "-map", "[out]",
        "-c:v", "libx264",
        "-preset", "veryfast",
        "-crf", "22",
        "-pix_fmt", "yuv420p",
        str(OUT_MP4),
    ]
    subprocess.run(ffmpeg_cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    shutil.rmtree(TMP_VIDEO_DIR, ignore_errors=True)
    print(f"SYNCHRONIZED_VIDEO_READY: {OUT_MP4} ({OUT_MP4.stat().st_size // 1024} KB, bus={bus_info['bus_number']}, stops={len(stops)})")


if __name__ == "__main__":
    main()
