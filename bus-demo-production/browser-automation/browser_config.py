"""Configuration constants for Playwright demo automation and scene capture."""

from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
APP_DIR = ROOT_DIR.parent
ROUTE_CONFIG_PATH = ROOT_DIR / "gps-simulator" / "route_config.json"
RECORDINGS_DIR = ROOT_DIR / "recordings"
SCREENSHOTS_DIR = RECORDINGS_DIR / "screenshots"

BASE_URL = "http://localhost:5000"

# Landscape 16:9 full-screen recording viewport
FULL_VIEWPORT = {"width": 1920, "height": 1080}

# Side-by-side split-screen viewports (1280x1000 keeps 4 KPI cards in 1 row; scaled cleanly to 944x740)
SPLIT_VIEWPORT = {"width": 1280, "height": 1000}

ACCOUNTS = {
    "driver": {"username": "driver1", "password": "password123"},
    "student": {"username": "student52", "password": "password123"},
    "admin": {"username": "admin", "password": "password123"},
}
