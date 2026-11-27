"""
External GPS Simulator for College Bus Tracking & Attendance Management System.

Uses Playwright's browser geolocation emulation (BrowserContext.set_geolocation)
so the existing DriverDashboard receives coordinates through the standard
navigator.geolocation.watchPosition() API without modifying any application code.

Includes an external Playwright init-script kinematics shim so Chromium's
emulated GeolocationCoordinates populate realistic `speed` and `heading`
(matching mobile GNSS hardware, since desktop DevTools geolocation sets them to null).
"""

from __future__ import annotations

import argparse
import asyncio
import json
import math
import sys
import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import Callable, Optional

from playwright.async_api import BrowserContext, Page, async_playwright

KINEMATICS_INIT_SCRIPT = r"""
(() => {
    if (!navigator.geolocation) return;
    const origWatch = navigator.geolocation.watchPosition.bind(navigator.geolocation);
    const origGet = navigator.geolocation.getCurrentPosition.bind(navigator.geolocation);

    let prev = null;
    function toRad(d) { return d * Math.PI / 180; }
    function enrich(pos) {
        const c = pos.coords;
        const now = pos.timestamp || Date.now();
        let speed = c.speed;
        let heading = c.heading;

        if ((speed === null || speed === undefined) && prev) {
            const dt = (now - prev.ts) / 1000;
            if (dt > 0.1) {
                const R = 6371000;
                const dLat = toRad(c.latitude - prev.lat);
                const dLon = toRad(c.longitude - prev.lng);
                const a = Math.sin(dLat / 2) ** 2 +
                    Math.cos(toRad(prev.lat)) * Math.cos(toRad(c.latitude)) *
                    Math.sin(dLon / 2) ** 2;
                const dist = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
                speed = Math.min(28.0, dist / dt);

                const y = Math.sin(dLon) * Math.cos(toRad(c.latitude));
                const x = Math.cos(toRad(prev.lat)) * Math.sin(toRad(c.latitude)) -
                    Math.sin(toRad(prev.lat)) * Math.cos(toRad(c.latitude)) * Math.cos(dLon);
                heading = (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
            }
        }
        prev = { lat: c.latitude, lng: c.longitude, ts: now };

        return {
            timestamp: now,
            coords: {
                latitude: c.latitude,
                longitude: c.longitude,
                accuracy: c.accuracy,
                altitude: c.altitude,
                altitudeAccuracy: c.altitudeAccuracy,
                heading: heading ?? 0,
                speed: speed ?? 0,
            }
        };
    }

    navigator.geolocation.watchPosition = (success, error, options) => {
        return origWatch((pos) => success(enrich(pos)), error, options);
    };
    navigator.geolocation.getCurrentPosition = (success, error, options) => {
        return origGet((pos) => success(enrich(pos)), error, options);
    };
})();
"""


async def attach_kinematics_shim(context: BrowserContext) -> None:
    """Attach external GNSS speed/heading enrichment to a Playwright BrowserContext."""
    await context.add_init_script(KINEMATICS_INIT_SCRIPT)


def haversine_meters(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Return great-circle distance between two WGS-84 points in meters."""
    earth_radius_m = 6_371_000.0
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lambda = math.radians(lon2 - lon1)
    a = (
        math.sin(d_phi / 2.0) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(d_lambda / 2.0) ** 2
    )
    return earth_radius_m * 2.0 * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))


def compute_bearing_deg(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Return forward azimuth bearing in degrees (0..360)."""
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    d_lambda = math.radians(lon2 - lon1)
    y = math.sin(d_lambda) * math.cos(phi2)
    x = math.cos(phi1) * math.sin(phi2) - math.sin(phi1) * math.cos(phi2) * math.cos(d_lambda)
    return (math.degrees(math.atan2(y, x)) + 360.0) % 360.0


@dataclass
class GPSPoint:
    """Single interpolated GPS sample along the simulated route."""

    latitude: float
    longitude: float
    heading: float
    speed_mps: float
    segment_from: str
    segment_to: str
    progress_pct: float
    accuracy: float = 4.0


@dataclass
class SimulationState:
    """Mutable runtime state for pause/resume/restart control."""

    status: str = "idle"  # idle | running | paused | completed | stopped
    current_index: int = 0
    total_points: int = 0
    current_point: Optional[GPSPoint] = None
    pause_event: asyncio.Event = field(default_factory=asyncio.Event)
    stop_requested: bool = False
    restart_requested: bool = False

    def __post_init__(self) -> None:
        self.pause_event.set()


class RouteGPSSimulator:
    """Generates and feeds sequential browser geolocation updates along a route."""

    def __init__(
        self,
        config_path: Path | str,
        speed_mps: Optional[float] = None,
        update_interval_sec: Optional[float] = None,
        log_path: Optional[Path | str] = None,
    ) -> None:
        self.config_path = Path(config_path)
        self.config = json.loads(self.config_path.read_text(encoding="utf-8"))
        defaults = self.config.get("simulation_defaults", {})

        self.speed_mps = float(speed_mps if speed_mps is not None else defaults.get("speed_mps", 27.0))
        self.update_interval_sec = float(
            update_interval_sec if update_interval_sec is not None else defaults.get("update_interval_sec", 1.2)
        )
        self.accuracy_meters = float(defaults.get("accuracy_meters", 4.0))
        self.stops = self.config["stops"]
        self.points = self._build_route_points()
        self.state = SimulationState(total_points=len(self.points))
        self.log_path = Path(log_path) if log_path else self.config_path.parent / "simulation_log.jsonl"

    def _build_route_points(self) -> list[GPSPoint]:
        """Interpolate dense sequential coordinates across all route segments."""
        step_distance_m = max(5.0, self.speed_mps * self.update_interval_sec)
        segment_lengths = []
        for i in range(len(self.stops) - 1):
            a, b = self.stops[i], self.stops[i + 1]
            segment_lengths.append(haversine_meters(a["latitude"], a["longitude"], b["latitude"], b["longitude"]))

        total_route_m = sum(segment_lengths) or 1.0
        traveled_m = 0.0
        points: list[GPSPoint] = []

        for i, seg_len in enumerate(segment_lengths):
            a, b = self.stops[i], self.stops[i + 1]
            heading = compute_bearing_deg(a["latitude"], a["longitude"], b["latitude"], b["longitude"])
            n_steps = max(1, int(math.ceil(seg_len / step_distance_m)))

            for step in range(n_steps):
                t = step / n_steps
                lat = a["latitude"] + (b["latitude"] - a["latitude"]) * t
                lng = a["longitude"] + (b["longitude"] - a["longitude"]) * t
                dist_done = traveled_m + seg_len * t
                points.append(
                    GPSPoint(
                        latitude=round(lat, 6),
                        longitude=round(lng, 6),
                        heading=round(heading, 1),
                        speed_mps=self.speed_mps,
                        segment_from=a["name"],
                        segment_to=b["name"],
                        progress_pct=round((dist_done / total_route_m) * 100.0, 1),
                        accuracy=self.accuracy_meters,
                    )
                )
            traveled_m += seg_len

        last = self.stops[-1]
        prev = self.stops[-2]
        points.append(
            GPSPoint(
                latitude=last["latitude"],
                longitude=last["longitude"],
                heading=round(compute_bearing_deg(prev["latitude"], prev["longitude"], last["latitude"], last["longitude"]), 1),
                speed_mps=0.0,
                segment_from=prev["name"],
                segment_to=last["name"],
                progress_pct=100.0,
                accuracy=self.accuracy_meters,
            )
        )
        return points

    def pause(self) -> None:
        self.state.pause_event.clear()
        self.state.status = "paused"
        print("[SIMULATED GPS] Status: PAUSED")

    def resume(self) -> None:
        self.state.pause_event.set()
        self.state.status = "running"
        print("[SIMULATED GPS] Status: RUNNING (resumed)")

    def restart(self) -> None:
        self.state.restart_requested = True
        self.state.pause_event.set()
        print("[SIMULATED GPS] Status: RESTART REQUESTED")

    def stop(self) -> None:
        self.state.stop_requested = True
        self.state.pause_event.set()
        self.state.status = "stopped"

    def status_summary(self) -> str:
        pt = self.state.current_point
        if not pt:
            return f"[SIMULATED GPS] state={self.state.status} step=0/{self.state.total_points}"
        return (
            f"[SIMULATED GPS] state={self.state.status} "
            f"step={self.state.current_index + 1}/{self.state.total_points} "
            f"({pt.progress_pct:.1f}%) "
            f"segment='{pt.segment_from} -> {pt.segment_to}' "
            f"coords=({pt.latitude:.6f}, {pt.longitude:.6f}) "
            f"speed={pt.speed_mps * 3.6:.1f} km/h"
        )

    def _log_point(self, pt: GPSPoint, index: int) -> None:
        entry = {
            "source": "SIMULATED_GPS",
            "route_id": self.config["route_id"],
            "step": index + 1,
            "total_steps": len(self.points),
            "latitude": pt.latitude,
            "longitude": pt.longitude,
            "speed_mps": pt.speed_mps,
            "heading": pt.heading,
            "segment": f"{pt.segment_from} -> {pt.segment_to}",
            "progress_pct": pt.progress_pct,
            "timestamp": time.time(),
        }
        with self.log_path.open("a", encoding="utf-8") as fh:
            fh.write(json.dumps(entry) + "\n")

    async def set_initial_position(self, context: BrowserContext, stop_index: int = 0) -> GPSPoint:
        """Position the browser geolocation at a specific stop before starting movement."""
        stop = self.stops[stop_index]
        pt = GPSPoint(
            latitude=stop["latitude"],
            longitude=stop["longitude"],
            heading=0.0,
            speed_mps=self.speed_mps,
            segment_from=stop["name"],
            segment_to=self.stops[min(stop_index + 1, len(self.stops) - 1)]["name"],
            progress_pct=0.0,
            accuracy=self.accuracy_meters,
        )
        await context.set_geolocation(
            {
                "latitude": pt.latitude,
                "longitude": pt.longitude,
                "accuracy": pt.accuracy,
            }
        )
        self.state.current_point = pt
        return pt

    async def run(
        self,
        context: BrowserContext,
        start_index: int = 0,
        max_steps: Optional[int] = None,
        on_point: Optional[Callable[[int, GPSPoint], None]] = None,
    ) -> None:
        """Stream sequential geolocation updates into the Playwright BrowserContext."""
        if self.log_path.exists():
            self.log_path.unlink()

        self.state.status = "running"
        self.state.stop_requested = False
        idx = start_index
        emitted = 0

        while idx < len(self.points):
            if self.state.stop_requested:
                self.state.status = "stopped"
                break

            if self.state.restart_requested:
                self.state.restart_requested = False
                idx = 0
                emitted = 0
                self.state.status = "running"

            await self.state.pause_event.wait()
            if self.state.stop_requested:
                break

            pt = self.points[idx]
            self.state.current_index = idx
            self.state.current_point = pt

            await context.set_geolocation(
                {
                    "latitude": pt.latitude,
                    "longitude": pt.longitude,
                    "accuracy": pt.accuracy,
                }
            )
            self._log_point(pt, idx)
            print(self.status_summary(), flush=True)

            if on_point:
                on_point(idx, pt)

            idx += 1
            emitted += 1
            if max_steps is not None and emitted >= max_steps:
                break

            await asyncio.sleep(self.update_interval_sec)

        if not self.state.stop_requested and idx >= len(self.points):
            self.state.status = "completed"
            print("[SIMULATED GPS] Route simulation completed.")


async def run_standalone_cli(args: argparse.Namespace) -> None:
    """Launch Driver & Student browser contexts and run interactive GPS simulation."""
    sim = RouteGPSSimulator(
        config_path=args.config,
        speed_mps=args.speed,
        update_interval_sec=args.interval,
    )
    driver_creds = sim.config["demo_driver"]
    student_creds = sim.config["demo_student"]

    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=args.headless)

        driver_ctx = await browser.new_context(
            viewport={"width": 1280, "height": 720},
            permissions=["geolocation"],
            geolocation={
                "latitude": sim.stops[0]["latitude"],
                "longitude": sim.stops[0]["longitude"],
                "accuracy": sim.accuracy_meters,
            },
        )
        await attach_kinematics_shim(driver_ctx)
        driver_page: Page = await driver_ctx.new_page()
        driver_page.on("dialog", lambda d: asyncio.create_task(d.accept()))

        student_ctx = await browser.new_context(viewport={"width": 1280, "height": 720})
        student_page: Page = await student_ctx.new_page()
        student_page.on("dialog", lambda d: asyncio.create_task(d.accept()))

        await driver_page.goto(f"{args.base_url}/login", wait_until="networkidle")
        await driver_page.fill('input[placeholder*="student1"]', driver_creds["username"])
        await driver_page.fill('input[type="password"]', driver_creds["password"])
        await driver_page.click('button[type="submit"]')
        await driver_page.wait_for_url("**/driver", timeout=15000)

        start_btn = driver_page.locator("button:has-text('Start Trip')")
        if await start_btn.count() > 0:
            await start_btn.click()
            await driver_page.wait_for_selector("button:has-text('End Trip')", timeout=10000)

        await student_page.goto(f"{args.base_url}/login", wait_until="networkidle")
        await student_page.fill('input[placeholder*="student1"]', student_creds["username"])
        await student_page.fill('input[type="password"]', student_creds["password"])
        await student_page.click('button[type="submit"]')
        await student_page.wait_for_url("**/student", timeout=15000)

        print("[SIMULATED GPS] Both Driver and Student dashboards authenticated. Streaming coordinates...")
        print("[SIMULATED GPS] Commands: p=pause, r=resume, s=restart, q=quit")

        async def keyboard_listener() -> None:
            loop = asyncio.get_running_loop()
            while sim.state.status not in ("completed", "stopped"):
                cmd = await loop.run_in_executor(None, sys.stdin.readline)
                cmd = cmd.strip().lower()
                if cmd == "p":
                    sim.pause()
                elif cmd == "r":
                    sim.resume()
                elif cmd == "s":
                    sim.restart()
                elif cmd == "q":
                    sim.stop()
                    break

        tasks = [asyncio.create_task(sim.run(driver_ctx, max_steps=args.max_steps))]
        if sys.stdin and sys.stdin.isatty():
            tasks.append(asyncio.create_task(keyboard_listener()))

        await tasks[0]
        for t in tasks[1:]:
            t.cancel()

        await driver_ctx.close()
        await student_ctx.close()
        await browser.close()


def main() -> None:
    parser = argparse.ArgumentParser(description="External GPS Simulator (Playwright Geolocation)")
    parser.add_argument(
        "--config",
        default=str(Path(__file__).parent / "route_config.json"),
        help="Path to route_config.json",
    )
    parser.add_argument("--base-url", default="http://localhost:5000", help="App base URL")
    parser.add_argument("--speed", type=float, default=None, help="Simulated speed in m/s (<= 29 recommended)")
    parser.add_argument("--interval", type=float, default=None, help="Update interval in seconds")
    parser.add_argument("--max-steps", type=int, default=None, help="Optional cap on emitted points")
    parser.add_argument("--headless", action="store_true", help="Run browsers headless")
    args = parser.parse_args()
    asyncio.run(run_standalone_cli(args))


if __name__ == "__main__":
    main()
