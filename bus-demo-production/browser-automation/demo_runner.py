"""
Automated Playwright Demonstration Runner.

Launches/verifies the existing College Bus Tracking & Attendance Management System,
authenticates separate Driver, Student, and Admin browser contexts, drives the
external GPS simulator via Playwright geolocation emulation, and records 16:9
application footage + verification screenshots for all live scenes.
"""

from __future__ import annotations

import argparse
import asyncio
import json
import shutil
import subprocess
import sys
import time
import urllib.request
from pathlib import Path
from typing import Optional

from playwright.async_api import Browser, BrowserContext, Page, async_playwright

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "gps-simulator"))

from browser_config import (  # noqa: E402
    ACCOUNTS,
    APP_DIR,
    BASE_URL,
    FULL_VIEWPORT,
    RECORDINGS_DIR,
    ROUTE_CONFIG_PATH,
    SCREENSHOTS_DIR,
    SPLIT_VIEWPORT,
)
from gps_simulator import RouteGPSSimulator, attach_kinematics_shim  # noqa: E402


def is_server_healthy(base_url: str) -> bool:
    try:
        with urllib.request.urlopen(f"{base_url}/api/health", timeout=2) as resp:
            return resp.status == 200
    except Exception:
        return False


def ensure_backend_running(base_url: str) -> Optional[subprocess.Popen]:
    """Start backend/server.js if not already listening on port 5000."""
    if is_server_healthy(base_url):
        print(f"[APP] Backend already running at {base_url}")
        return None

    print("[APP] Starting existing backend server (backend/server.js)...")
    log_file = (RECORDINGS_DIR / "backend_demo.log").open("w", encoding="utf-8")
    proc = subprocess.Popen(
        ["node", "server.js"],
        cwd=str(APP_DIR / "backend"),
        stdout=log_file,
        stderr=subprocess.STDOUT,
        text=True,
    )

    for _ in range(30):
        if is_server_healthy(base_url):
            print(f"[APP] Backend is healthy at {base_url}")
            return proc
        if proc.poll() is not None:
            log_file.flush()
            out = (RECORDINGS_DIR / "backend_demo.log").read_text(encoding="utf-8", errors="ignore")
            raise RuntimeError(f"Backend exited unexpectedly:\n{out}")
        time.sleep(0.5)

    proc.terminate()
    raise TimeoutError("Backend did not become healthy within 15 seconds")


async def login_user(page: Page, username: str, password: str, expected_path: str, type_slow: bool = False) -> None:
    """Authenticate through the existing LoginPage UI."""
    await page.goto(f"{BASE_URL}/login", wait_until="domcontentloaded")
    await page.wait_for_selector('input[placeholder*="student1"]', timeout=15000)
    if type_slow:
        await page.click('input[placeholder*="student1"]')
        await page.type('input[placeholder*="student1"]', username, delay=45)
        await page.click('input[type="password"]')
        await page.type('input[type="password"]', password, delay=35)
    else:
        await page.fill('input[placeholder*="student1"]', username)
        await page.fill('input[type="password"]', password)
    await asyncio.sleep(0.4)
    await page.click('button[type="submit"]')
    await page.wait_for_url(f"**{expected_path}", timeout=20000)
    await page.wait_for_load_state("domcontentloaded")


async def ensure_driver_trip_stopped(driver_page: Page) -> None:
    """Use the Driver Dashboard's normal End Trip button if a pre-seeded trip is active."""
    await driver_page.wait_for_selector(
        "button:has-text('End Trip'), button:has-text('Start Trip')",
        timeout=15000,
    )
    end_btn = driver_page.locator("button:has-text('End Trip')")
    if await end_btn.count() > 0:
        await end_btn.click()
        await driver_page.wait_for_selector("button:has-text('Start Trip')", timeout=15000)
        await asyncio.sleep(0.8)


async def save_video_as(page: Page, context: BrowserContext, target_path: Path) -> Path:
    """Close context cleanly so Playwright finalizes WebM, then move to target_path."""
    video = page.video
    await context.close()
    if video is None:
        raise RuntimeError(f"No video recorded for {target_path.name}")
    raw_path = Path(await video.path())
    target_path.parent.mkdir(parents=True, exist_ok=True)
    if target_path.exists():
        target_path.unlink()
    shutil.move(str(raw_path), str(target_path))
    print(f"[REC] Saved {target_path}")
    return target_path


async def record_scene_student(browser: Browser, raw_dir: Path) -> Path:
    """Scene 3: Student Login -> Dashboard -> Route/Bus Info -> Live Map -> ETA."""
    ctx = await browser.new_context(
        viewport=FULL_VIEWPORT,
        record_video_dir=str(raw_dir),
        record_video_size=FULL_VIEWPORT,
    )
    page = await ctx.new_page()
    page.on("dialog", lambda d: asyncio.create_task(d.accept()))

    await login_user(
        page,
        ACCOUNTS["student"]["username"],
        ACCOUNTS["student"]["password"],
        "/student",
        type_slow=True,
    )
    await page.wait_for_selector(".bus-map-container .leaflet-container", timeout=15000)
    await asyncio.sleep(3.0)
    await page.screenshot(path=str(SCREENSHOTS_DIR / "03_student_dashboard_top.png"))

    # Smooth scroll to bring the live map & instructions cleanly into view
    await page.evaluate("window.scrollTo({ top: 430, behavior: 'smooth' })")
    await asyncio.sleep(3.5)
    await page.screenshot(path=str(SCREENSHOTS_DIR / "03_student_map.png"))

    # Click Fit Route so viewers see all stops on Route R1
    fit_btn = page.locator("button[title='Fit Route']")
    if await fit_btn.count() > 0:
        await fit_btn.click()
    await asyncio.sleep(4.0)

    # Scroll back up to show cards + ETA + Attendance panel
    await page.evaluate("window.scrollTo({ top: 0, behavior: 'smooth' })")
    await asyncio.sleep(2.5)

    return await save_video_as(page, ctx, RECORDINGS_DIR / "scene3_student.webm")


async def record_scene_driver(browser: Browser, raw_dir: Path, sim: RouteGPSSimulator) -> Path:
    """Scene 4: Driver Login -> Start Trip -> Geolocation Permission -> GPS Active."""
    # Pre-check outside recording so Start Trip button is visible when Driver logs in
    prep_ctx = await browser.new_context(viewport=FULL_VIEWPORT)
    prep_page = await prep_ctx.new_page()
    prep_page.on("dialog", lambda d: asyncio.create_task(d.accept()))
    await login_user(prep_page, ACCOUNTS["driver"]["username"], ACCOUNTS["driver"]["password"], "/driver")
    await ensure_driver_trip_stopped(prep_page)
    await prep_ctx.close()

    # Now record the clean Driver Login + Trip Initiation + GPS Activation
    ctx = await browser.new_context(
        viewport=FULL_VIEWPORT,
        permissions=["geolocation"],
        geolocation={
            "latitude": sim.stops[0]["latitude"],
            "longitude": sim.stops[0]["longitude"],
            "accuracy": sim.accuracy_meters,
        },
        record_video_dir=str(raw_dir),
        record_video_size=FULL_VIEWPORT,
    )
    await attach_kinematics_shim(ctx)
    page = await ctx.new_page()
    page.on("dialog", lambda d: asyncio.create_task(d.accept()))

    await login_user(
        page,
        ACCOUNTS["driver"]["username"],
        ACCOUNTS["driver"]["password"],
        "/driver",
        type_slow=True,
    )
    await page.wait_for_selector("button:has-text('Start Trip')", timeout=15000)
    await asyncio.sleep(2.0)
    await page.screenshot(path=str(SCREENSHOTS_DIR / "04_driver_before_start.png"))

    # Start Trip via Driver UI
    await page.click("button:has-text('Start Trip')")
    await page.wait_for_selector("button:has-text('End Trip')", timeout=15000)

    # Emit first simulated GPS updates so GPS Active indicator & coordinates light up
    await sim.run(ctx, start_index=0, max_steps=5)
    await asyncio.sleep(2.0)
    await page.screenshot(path=str(SCREENSHOTS_DIR / "04_driver_gps_active.png"))

    # Scroll to show Student Manifest then Route Map
    await page.evaluate("window.scrollTo({ top: 380, behavior: 'smooth' })")
    await asyncio.sleep(2.2)
    await page.locator(".map-section").scroll_into_view_if_needed()
    await asyncio.sleep(2.5)
    await page.screenshot(path=str(SCREENSHOTS_DIR / "04_driver_manifest_map.png"))

    return await save_video_as(page, ctx, RECORDINGS_DIR / "scene4_driver.webm")


async def record_scene_split_and_attendance(
    browser: Browser, raw_dir: Path, sim: RouteGPSSimulator
) -> tuple[Path, Path, Path]:
    """
    Scene 5 (Split-Screen Driver + Student Live GPS & ETA) AND
    Scene 6 (Attendance Workflow: Confirm -> Auto-Lock when ETA <= 10 min).
    """
    # Step A: Driver & Student simultaneously in split viewports for Scene 5
    driver_ctx = await browser.new_context(
        viewport=SPLIT_VIEWPORT,
        permissions=["geolocation"],
        geolocation={
            "latitude": sim.stops[0]["latitude"],
            "longitude": sim.stops[0]["longitude"],
            "accuracy": sim.accuracy_meters,
        },
        record_video_dir=str(raw_dir),
        record_video_size=SPLIT_VIEWPORT,
    )
    await attach_kinematics_shim(driver_ctx)
    student_ctx = await browser.new_context(
        viewport=SPLIT_VIEWPORT,
        record_video_dir=str(raw_dir),
        record_video_size=SPLIT_VIEWPORT,
    )

    driver_page = await driver_ctx.new_page()
    student_page = await student_ctx.new_page()
    driver_page.on("dialog", lambda d: asyncio.create_task(d.accept()))
    student_page.on("dialog", lambda d: asyncio.create_task(d.accept()))

    await asyncio.gather(
        login_user(driver_page, ACCOUNTS["driver"]["username"], ACCOUNTS["driver"]["password"], "/driver"),
        login_user(student_page, ACCOUNTS["student"]["username"], ACCOUNTS["student"]["password"], "/student"),
    )

    # Ensure trip is active
    await driver_page.wait_for_selector(
        "button:has-text('End Trip'), button:has-text('Start Trip')",
        timeout=15000,
    )
    start_btn = driver_page.locator("button:has-text('Start Trip')")
    if await start_btn.count() > 0:
        await start_btn.click()
        await driver_page.wait_for_selector("button:has-text('End Trip')", timeout=10000)

    # Position both pages so sticky telemetry header + KPIs/ETA + maps are cleanly framed
    await driver_page.locator(".map-section").scroll_into_view_if_needed()
    await student_page.evaluate("window.scrollTo(0, 0)")
    await asyncio.sleep(1.5)

    # Stream ~24 seconds of live movement from Patancheru toward Beeramguda Kaman
    await sim.run(driver_ctx, start_index=0, max_steps=20)
    await asyncio.sleep(2.0)

    await driver_page.screenshot(path=str(SCREENSHOTS_DIR / "05_split_driver.png"))
    await student_page.screenshot(path=str(SCREENSHOTS_DIR / "05_split_student.png"))

    driver_vid = await save_video_as(driver_page, driver_ctx, RECORDINGS_DIR / "scene5_driver_split.webm")
    student_vid = await save_video_as(student_page, student_ctx, RECORDINGS_DIR / "scene5_student_split.webm")

    # Step B: Scene 6 — Attendance Workflow (full 1920x1080 Student + background Driver GPS)
    beeramguda_idx = next(
        (i for i, pt in enumerate(sim.points) if pt.segment_from == "Beeramguda Kaman"),
        85,
    )
    bhel_idx = next(
        (i for i, pt in enumerate(sim.points) if pt.segment_from == "BHEL"),
        len(sim.points) // 2,
    )

    bg_driver_ctx_1 = await browser.new_context(
        viewport={"width": 1280, "height": 720},
        permissions=["geolocation"],
        geolocation={
            "latitude": sim.points[beeramguda_idx].latitude,
            "longitude": sim.points[beeramguda_idx].longitude,
            "accuracy": sim.accuracy_meters,
        },
    )
    await attach_kinematics_shim(bg_driver_ctx_1)
    bg_driver_page_1 = await bg_driver_ctx_1.new_page()
    bg_driver_page_1.on("dialog", lambda d: asyncio.create_task(d.accept()))

    att_ctx = await browser.new_context(
        viewport=FULL_VIEWPORT,
        record_video_dir=str(raw_dir),
        record_video_size=FULL_VIEWPORT,
    )
    att_page = await att_ctx.new_page()
    att_page.on("dialog", lambda d: asyncio.create_task(d.accept()))

    await asyncio.gather(
        login_user(bg_driver_page_1, ACCOUNTS["driver"]["username"], ACCOUNTS["driver"]["password"], "/driver"),
        login_user(att_page, ACCOUNTS["student"]["username"], ACCOUNTS["student"]["password"], "/student"),
    )

    # Emit updates at Beeramguda Kaman (ETA ~15 min > 10 min threshold -> UNLOCKED)
    await sim.run(bg_driver_ctx_1, start_index=beeramguda_idx, max_steps=3)
    await att_page.evaluate("window.scrollTo(0, 0)")
    await asyncio.sleep(2.0)
    await att_page.screenshot(path=str(SCREENSHOTS_DIR / "06_attendance_unlocked.png"))

    # Student clicks "I'm Coming" while ETA > 10 min
    come_btn = att_page.locator("button:has-text(\"I'm Coming\")")
    if await come_btn.count() > 0 and not await come_btn.is_disabled():
        await come_btn.click()
        await asyncio.sleep(2.5)
    await att_page.screenshot(path=str(SCREENSHOTS_DIR / "06_attendance_confirmed.png"))
    await bg_driver_ctx_1.close()

    # Fresh Driver context at BHEL (ETA ~9 min <= 10 min -> AUTO-LOCKS attendance)
    bg_driver_ctx_2 = await browser.new_context(
        viewport={"width": 1280, "height": 720},
        permissions=["geolocation"],
        geolocation={
            "latitude": sim.points[bhel_idx].latitude,
            "longitude": sim.points[bhel_idx].longitude,
            "accuracy": sim.accuracy_meters,
        },
    )
    await attach_kinematics_shim(bg_driver_ctx_2)
    bg_driver_page_2 = await bg_driver_ctx_2.new_page()
    bg_driver_page_2.on("dialog", lambda d: asyncio.create_task(d.accept()))
    await login_user(bg_driver_page_2, ACCOUNTS["driver"]["username"], ACCOUNTS["driver"]["password"], "/driver")

    await sim.run(bg_driver_ctx_2, start_index=bhel_idx, max_steps=5)
    try:
        await att_page.wait_for_selector("text=Attendance Locked", timeout=10000)
    except Exception:
        pass
    await asyncio.sleep(3.5)
    await att_page.screenshot(path=str(SCREENSHOTS_DIR / "06_attendance_locked.png"))

    await bg_driver_ctx_2.close()
    att_vid = await save_video_as(att_page, att_ctx, RECORDINGS_DIR / "scene6_attendance.webm")
    return driver_vid, student_vid, att_vid


async def record_scene_admin(browser: Browser, raw_dir: Path) -> Path:
    """Scene 7: Admin Login -> Live Fleet Monitor Map -> Fleet Status -> Logs -> Analytics."""
    ctx = await browser.new_context(
        viewport=FULL_VIEWPORT,
        record_video_dir=str(raw_dir),
        record_video_size=FULL_VIEWPORT,
    )
    page = await ctx.new_page()
    page.on("dialog", lambda d: asyncio.create_task(d.accept()))

    await login_user(page, ACCOUNTS["admin"]["username"], ACCOUNTS["admin"]["password"], "/admin")
    await page.wait_for_selector(".admin-map-container .leaflet-container", timeout=15000)
    await asyncio.sleep(3.5)
    await page.screenshot(path=str(SCREENSHOTS_DIR / "07_admin_fleet_map.png"))

    # Scroll to Fleet Status table
    await page.evaluate("window.scrollTo({ top: 580, behavior: 'smooth' })")
    await asyncio.sleep(3.5)
    await page.screenshot(path=str(SCREENSHOTS_DIR / "07_admin_fleet_table.png"))

    # Switch to Logs tab
    await page.evaluate("window.scrollTo({ top: 260, behavior: 'smooth' })")
    await page.click("button.tab-btn:has-text('Logs')")
    await asyncio.sleep(3.5)
    await page.screenshot(path=str(SCREENSHOTS_DIR / "07_admin_logs.png"))

    # Switch to Analytics tab
    await page.click("button.tab-btn:has-text('Analytics')")
    await asyncio.sleep(4.5)
    await page.screenshot(path=str(SCREENSHOTS_DIR / "07_admin_analytics.png"))

    return await save_video_as(page, ctx, RECORDINGS_DIR / "scene7_admin.webm")


async def run_all(headless: bool, scenes: Optional[list[int]] = None) -> None:
    RECORDINGS_DIR.mkdir(parents=True, exist_ok=True)
    SCREENSHOTS_DIR.mkdir(parents=True, exist_ok=True)
    raw_dir = RECORDINGS_DIR / "_raw"
    raw_dir.mkdir(parents=True, exist_ok=True)

    target_scenes = set(scenes or [3, 4, 5, 6, 7])
    sim = RouteGPSSimulator(ROUTE_CONFIG_PATH)
    proc = ensure_backend_running(BASE_URL)

    try:
        async with async_playwright() as p:
            browser = await p.chromium.launch(headless=headless)
            if 3 in target_scenes:
                print("[RUNNER] Recording Scene 3 (Student Dashboard)...")
                await record_scene_student(browser, raw_dir)

            if 4 in target_scenes:
                print("[RUNNER] Recording Scene 4 (Driver Dashboard)...")
                await record_scene_driver(browser, raw_dir, sim)

            if 5 in target_scenes or 6 in target_scenes:
                print("[RUNNER] Recording Scene 5 (Split Live GPS) & Scene 6 (Attendance)...")
                await record_scene_split_and_attendance(browser, raw_dir, sim)

            if 7 in target_scenes:
                print("[RUNNER] Recording Scene 7 (Admin Dashboard)...")
                await record_scene_admin(browser, raw_dir)

            await browser.close()

        shutil.rmtree(raw_dir, ignore_errors=True)
        print("[RUNNER] All application scenes recorded successfully.")
    finally:
        if proc is not None:
            print("[APP] Stopping spawned backend process...")
            proc.terminate()
            try:
                proc.wait(timeout=5)
            except subprocess.TimeoutExpired:
                proc.kill()


def main() -> None:
    parser = argparse.ArgumentParser(description="Automated Demo Runner & Recorder")
    parser.add_argument("--headless", action="store_true", help="Run Chromium in headless mode")
    parser.add_argument("--scenes", type=int, nargs="+", default=None, help="Subset of scene numbers (3 4 5 6 7)")
    args = parser.parse_args()
    asyncio.run(run_all(headless=args.headless, scenes=args.scenes))


if __name__ == "__main__":
    main()
