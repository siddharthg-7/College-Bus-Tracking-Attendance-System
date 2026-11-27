"""
Polished Editorial Motion Graphics & Technical Overlays (1920x1080, 16:9).

Designed for a clean SaaS product-demonstration aesthetic:
- Restrained dark-slate gradient canvas with soft ambient lighting (no busy grids)
- Clean typographic hierarchy with zero boxed-card clutter
- Minimalist animated route & architecture signal vectors
- Zero sentence duplication against spoken narration captions
"""

from __future__ import annotations

import math
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT_DIR = Path(__file__).resolve().parent.parent
ASSETS_DIR = ROOT_DIR / "assets"
LOGO_DIR = ASSETS_DIR / "logo"
BG_DIR = ASSETS_DIR / "backgrounds"

WIDTH, HEIGHT = 1920, 1080

# Refined SaaS dark palette
BG_BASE = (9, 13, 22)          # #090D16
SURFACE = (17, 24, 39)          # #111827
HAIRLINE = (42, 54, 78)         # #2A364E
BLUE = (37, 99, 235)            # #2563EB
SKY = (96, 165, 250)            # #60A5FA
INDIGO = (99, 102, 241)         # #6366F1
EMERALD = (16, 185, 129)        # #10B981
AMBER = (245, 158, 11)          # #F59E0B
ROSE = (244, 63, 94)            # #F43F5E
TEXT_WHITE = (248, 250, 252)    # #F8FAFC
TEXT_LIGHT = (203, 213, 225)    # #CBD5E1
TEXT_MUTED = (148, 163, 184)    # #94A3B8

_FONT_CACHE: Dict[Tuple[int, str], ImageFont.FreeTypeFont | ImageFont.ImageFont] = {}
_LOGO_CACHE: Dict[int, Image.Image] = {}
_BG_CACHE: Optional[Image.Image] = None


def ease_out_cubic(x: float) -> float:
    x = max(0.0, min(1.0, x))
    return 1.0 - (1.0 - x) ** 3


def load_font(size: int, weight: str = "regular") -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    key = (size, weight)
    if key in _FONT_CACHE:
        return _FONT_CACHE[key]
    candidates_map = {
        "bold": ["C:/Windows/Fonts/segoeuib.ttf", "C:/Windows/Fonts/arialbd.ttf"],
        "semibold": ["C:/Windows/Fonts/seguisb.ttf", "C:/Windows/Fonts/segoeuib.ttf", "C:/Windows/Fonts/arialbd.ttf"],
        "regular": ["C:/Windows/Fonts/segoeui.ttf", "C:/Windows/Fonts/arial.ttf"],
        "light": ["C:/Windows/Fonts/segoeuil.ttf", "C:/Windows/Fonts/segoeui.ttf"],
    }
    for path in candidates_map.get(weight, candidates_map["regular"]):
        if Path(path).exists():
            font = ImageFont.truetype(path, size)
            _FONT_CACHE[key] = font
            return font
    font = ImageFont.load_default()
    _FONT_CACHE[key] = font
    return font


def make_base_canvas() -> Image.Image:
    """Create (and cache) a smooth 1920x1080 dark editorial gradient canvas."""
    global _BG_CACHE
    if _BG_CACHE is not None:
        return _BG_CACHE.copy()

    y_idx, x_idx = np.mgrid[0:HEIGHT, 0:WIDTH]
    # Dual subtle radial ambient lighting (top-center cool blue + lower-right subtle indigo)
    d1 = np.sqrt(((x_idx - WIDTH * 0.48) / 1050.0) ** 2 + ((y_idx - HEIGHT * 0.28) / 620.0) ** 2)
    g1 = np.clip(1.0 - d1, 0.0, 1.0) ** 2.2
    d2 = np.sqrt(((x_idx - WIDTH * 0.82) / 760.0) ** 2 + ((y_idx - HEIGHT * 0.78) / 540.0) ** 2)
    g2 = np.clip(1.0 - d2, 0.0, 1.0) ** 2.4

    arr = np.zeros((HEIGHT, WIDTH, 3), dtype=np.float32)
    arr[:, :, 0] = BG_BASE[0] + g1 * 14.0 + g2 * 10.0
    arr[:, :, 1] = BG_BASE[1] + g1 * 26.0 + g2 * 15.0
    arr[:, :, 2] = BG_BASE[2] + g1 * 56.0 + g2 * 38.0

    _BG_CACHE = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))
    return _BG_CACHE.copy()


def draw_bus_logo(size: int = 128) -> Image.Image:
    """Render (and cache) a clean product emblem matching the app's icon."""
    if size in _LOGO_CACHE:
        return _LOGO_CACHE[size].copy()

    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    pad = 6
    r = int(size * 0.24)
    draw.rounded_rectangle((pad, pad, size - pad, size - pad), radius=r, fill=(37, 99, 235, 255))
    draw.rounded_rectangle(
        (pad + 2, pad + 2, size - pad - 2, size - pad - 2),
        radius=max(4, r - 2),
        outline=(147, 197, 253, 105),
        width=2,
    )

    bx1, by1 = int(size * 0.26), int(size * 0.25)
    bx2, by2 = int(size * 0.74), int(size * 0.69)
    draw.rounded_rectangle((bx1, by1, bx2, by2), radius=12, outline=(255, 255, 255, 255), width=5)
    draw.rounded_rectangle(
        (bx1 + 9, by1 + 9, bx2 - 9, int(size * 0.48)),
        radius=5,
        fill=(219, 234, 254, 240),
    )
    wl = max(3, int(size * 0.05))
    draw.ellipse((bx1 + 9, by2 - 16, bx1 + 9 + wl * 2, by2 - 16 + wl * 2), fill=(255, 255, 255, 255))
    draw.ellipse((bx2 - 9 - wl * 2, by2 - 16, bx2 - 9, by2 - 16 + wl * 2), fill=(255, 255, 255, 255))
    draw.rounded_rectangle((bx1 + 7, by2 - 2, bx1 + 21, by2 + 10), radius=3, fill=(255, 255, 255, 255))
    draw.rounded_rectangle((bx2 - 21, by2 - 2, bx2 - 7, by2 + 10), radius=3, fill=(255, 255, 255, 255))

    _LOGO_CACHE[size] = img
    return img.copy()


def draw_centered_text(
    draw: ImageDraw.ImageDraw,
    text: str,
    y: int,
    font: ImageFont.FreeTypeFont | ImageFont.ImageFont,
    fill: Tuple[int, ...],
    cx: int = WIDTH // 2,
) -> None:
    bbox = draw.textbbox((0, 0), text, font=font)
    tw = bbox[2] - bbox[0]
    draw.text((cx - tw // 2, y), text, font=font, fill=fill)


def render_opening_frame(progress: float) -> Image.Image:
    """
    Scene 1 (0:00-0:12): Editorial SaaS Title Reveal.
    Clean typographic hierarchy, animated hairline & live route vector, zero boxes.
    """
    img = make_base_canvas().convert("RGBA")
    overlay = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)

    f_eyebrow = load_font(20, "semibold")
    f_title = load_font(68, "bold")
    f_sub = load_font(28, "regular")
    f_stop = load_font(17, "semibold")

    # Gentle vertical settle for title lockup
    t_logo = ease_out_cubic(progress / 0.25)
    t_text = ease_out_cubic((progress - 0.08) / 0.28)
    t_line = ease_out_cubic((progress - 0.20) / 0.55)

    a_logo = int(255 * t_logo)
    a_text = int(255 * t_text)
    y_shift = int((1.0 - t_text) * 18)

    # Product mark
    if a_logo > 4:
        logo = draw_bus_logo(112)
        alpha = logo.split()[3].point(lambda p: int(p * (a_logo / 255.0)))
        logo.putalpha(alpha)
        img.paste(logo, (WIDTH // 2 - 56, 200 + int((1.0 - t_logo) * 14)), logo)

    # Eyebrow + Display Title (no sentence duplication with voiceover)
    draw_centered_text(draw, "VNR VJIET  ·  CAMPUS TRANSIT PLATFORM", 352 + y_shift, f_eyebrow, (*SKY, a_text))
    draw_centered_text(draw, "College Bus Tracking &", 402 + y_shift, f_title, (*TEXT_WHITE, a_text))
    draw_centered_text(draw, "Attendance Management System", 482 + y_shift, f_title, (*SKY, a_text))

    # Thin divider rule
    rule_w = int(220 * t_text)
    if rule_w > 4:
        draw.line((WIDTH // 2 - rule_w // 2, 588 + y_shift, WIDTH // 2 + rule_w // 2, 588 + y_shift), fill=(*HAIRLINE, a_text), width=2)

    draw_centered_text(draw, "Product Architecture & Live Demonstration", 616 + y_shift, f_sub, (*TEXT_MUTED, a_text))

    # Restrained minimalist route progress vector (no loud pills)
    lx1, lx2, ly = 440, 1480, 748
    a_route = int(255 * min(1.0, max(0.0, (progress - 0.16) / 0.22)))
    if a_route > 4:
        draw.line((lx1, ly, lx2, ly), fill=(36, 48, 74, a_route), width=3)
        cur_x = int(lx1 + (lx2 - lx1) * t_line)
        if cur_x > lx1:
            draw.line((lx1, ly, cur_x, ly), fill=(*BLUE, a_route), width=4)

        stops = [(0.0, "Patancheru"), (0.33, "BHEL"), (0.67, "Chandanagar"), (1.0, "VNR VJIET")]
        for frac, name in stops:
            sx = int(lx1 + (lx2 - lx1) * frac)
            reached = t_line >= frac - 0.01
            node_c = (*EMERALD, a_route) if reached else (*HAIRLINE, a_route)
            draw.ellipse((sx - 6, ly - 6, sx + 6, ly + 6), fill=node_c, outline=(*TEXT_WHITE, a_route), width=2)
            draw_centered_text(draw, name, ly + 18, f_stop, (*(TEXT_LIGHT if reached else TEXT_MUTED), a_route), cx=sx)

        # Moving live pulse marker
        draw.ellipse((cur_x - 12, ly - 12, cur_x + 12, ly + 12), fill=(37, 99, 235, int(a_route * 0.35)))
        draw.ellipse((cur_x - 7, ly - 7, cur_x + 7, ly + 7), fill=(*SKY, a_route), outline=(*TEXT_WHITE, a_route), width=2)

    return Image.alpha_composite(img, overlay).convert("RGB")


def render_problem_frame(progress: float) -> Image.Image:
    """
    Scene 2 (0:12-0:27): Asymmetric Editorial Problem -> Solution Visual.
    Left: Clean typographic problem anchors (no heavy cards/boxes).
    Right: Animated Before vs. Unified Flow visual diagram.
    """
    img = make_base_canvas().convert("RGBA")
    overlay = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)

    f_eyebrow = load_font(19, "semibold")
    f_title = load_font(54, "bold")
    f_item_t = load_font(28, "semibold")
    f_item_s = load_font(21, "regular")
    f_diag_lbl = load_font(18, "semibold")
    f_node = load_font(21, "semibold")
    f_node_s = load_font(16, "regular")

    # Left column editorial typography
    lx = 150
    draw.text((lx, 150), "THE TRANSIT GAP", font=f_eyebrow, fill=(*SKY, 255))
    draw.text((lx, 186), "Why Campus Transit", font=f_title, fill=(*TEXT_WHITE, 255))
    draw.text((lx, 250), "Needs Real-Time Sync", font=f_title, fill=(*TEXT_WHITE, 255))
    draw.line((lx, 336, lx + 120, 336), fill=(*BLUE, 255), width=3)

    pillars = [
        ("Blind Wait Times", "Students lack live bus position on route", ROSE, 0.08),
        ("Uncertain ETAs", "Static schedules fail under road delays", AMBER, 0.24),
        ("Unverified Check-Ins", "Manual attendance invites proxy entries", ROSE, 0.40),
    ]
    for idx, (heading, sub, accent, delay) in enumerate(pillars):
        t = ease_out_cubic((progress - delay) / 0.18)
        a = int(255 * t)
        if a <= 4:
            continue
        py = 385 + idx * 145 + int((1.0 - t) * 14)
        # Clean vertical accent bar only — zero box clutter
        draw.rectangle((lx, py + 4, lx + 4, py + 72), fill=(*accent, a))
        draw.text((lx + 24, py), heading, font=f_item_t, fill=(*TEXT_WHITE, a))
        draw.text((lx + 24, py + 40), sub, font=f_item_s, fill=(*TEXT_MUTED, a))

    # Right column visual Before -> After comparison (x=900..1770)
    rx1, rx2 = 910, 1760
    # Subtle glass panel for diagram stage
    draw.rounded_rectangle((rx1, 160, rx2, 830), radius=20, fill=(15, 22, 38, 200), outline=(*HAIRLINE, 210), width=1)

    # Top half: BEFORE (Fragmented)
    t_before = ease_out_cubic((progress - 0.05) / 0.22)
    ab = int(255 * t_before)
    draw.text((rx1 + 44, 196), "TRADITIONAL WORKFLOW", font=f_diag_lbl, fill=(*ROSE, ab))
    draw.line((rx1 + 44, 232, rx2 - 44, 232), fill=(35, 46, 68, ab), width=1)

    # Dashed disconnected nodes
    bx_nodes = [(rx1 + 140, "Bus En Route", "No telemetry"), (rx1 + 425, "Stop Wait", "? min ETA"), (rx1 + 710, "Paper Roll", "Manual / Proxy")]
    for i in range(2):
        x_a = bx_nodes[i][0] + 82
        x_b = bx_nodes[i + 1][0] - 82
        for dx in range(x_a, x_b, 18):
            draw.line((dx, 326, min(dx + 9, x_b), 326), fill=(100, 116, 139, ab), width=2)
    for nx, nt, ns in bx_nodes:
        draw.rounded_rectangle((nx - 82, 286, nx + 82, 366), radius=12, fill=(24, 33, 52, ab), outline=(100, 116, 139, ab), width=1)
        draw_centered_text(draw, nt, 300, f_node, (*TEXT_LIGHT, ab), cx=nx)
        draw_centered_text(draw, ns, 332, f_node_s, (*TEXT_MUTED, ab), cx=nx)

    # Divider between Before & After
    draw.line((rx1 + 44, 445, rx2 - 44, 445), fill=(35, 46, 68, 220), width=1)

    # Bottom half: UNIFIED REAL-TIME PIPELINE (illuminates from progress 0.45 -> 0.85)
    t_after = ease_out_cubic((progress - 0.44) / 0.25)
    aa = int(255 * max(0.22, t_after))
    draw.text((rx1 + 44, 480), "UNIFIED PLATFORM", font=f_diag_lbl, fill=(*EMERALD, aa))

    ax_nodes = [
        (rx1 + 135, "Driver GPS", "Live stream", BLUE),
        (rx1 + 375, "Backend", "Socket.IO + Redis", INDIGO),
        (rx1 + 615, "Student Map", "Dijkstra ETA", EMERALD),
        (rx1 + 760, "Admin", "Fleet view", SKY),
    ]
    # 3 evenly spaced nodes looks even cleaner!
    ax_nodes = [
        (rx1 + 140, "Driver App", "Live GPS stream", BLUE),
        (rx1 + 425, "Real-Time Core", "Socket.IO · Dijkstra", EMERALD),
        (rx1 + 710, "Student & Admin", "ETA & Lock Sync", SKY),
    ]
    flow_prog = ease_out_cubic((progress - 0.52) / 0.35)
    for i in range(2):
        x_a = ax_nodes[i][0] + 92
        x_b = ax_nodes[i + 1][0] - 92
        draw.line((x_a, 608, x_b, 608), fill=(40, 56, 86, aa), width=3)
        if flow_prog > 0.05:
            px = int(x_a + (x_b - x_a) * min(1.0, flow_prog * 1.4))
            draw.line((x_a, 608, px, 608), fill=(*EMERALD, aa), width=3)
            draw.polygon([(x_b, 608), (x_b - 10, 602), (x_b - 10, 614)], fill=(*EMERALD, aa))

    for nx, nt, ns, acc in ax_nodes:
        draw.rounded_rectangle((nx - 92, 560, nx + 92, 656), radius=14, fill=(20, 32, 54, aa), outline=(*acc, aa), width=2)
        draw_centered_text(draw, nt, 578, f_node, (*TEXT_WHITE, aa), cx=nx)
        draw_centered_text(draw, ns, 614, f_node_s, (*TEXT_MUTED, aa), cx=nx)

    # Concise bottom role strip inside panel
    draw_centered_text(
        draw,
        "4 Roles Connected  ·  13 Routes  ·  10-Minute ETA Attendance Lock",
        742,
        f_node_s,
        (*TEXT_LIGHT, aa),
        cx=(rx1 + rx2) // 2,
    )

    return Image.alpha_composite(img, overlay).convert("RGB")


def render_split_overlay(active_stage: int) -> Image.Image:
    """
    Scene 5 (1:17-1:42): Clean Split-Screen Frame + 5-Stage Socket.IO Pipeline.
    Bottom pipeline sits cleanly at y=826..908, well clear of y=960..1045 captions.
    """
    overlay = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)

    f_role = load_font(18, "bold")
    f_sub = load_font(17, "regular")
    f_step = load_font(18, "semibold")

    # Top bar (height 68)
    draw.rectangle((0, 0, WIDTH, 68), fill=(9, 13, 22, 245))
    draw.line((0, 68, WIDTH, 68), fill=(*HAIRLINE, 255), width=1)
    draw.line((WIDTH // 2, 0, WIDTH // 2, 818), fill=(59, 130, 246, 175), width=3)

    draw.rounded_rectangle((28, 16, 132, 52), radius=8, fill=(37, 99, 235, 255))
    draw_centered_text(draw, "DRIVER", 22, f_role, TEXT_WHITE, cx=80)
    draw.text((152, 23), "Simulated Browser Geolocation  ·  Route R1", font=f_sub, fill=TEXT_LIGHT)

    draw.rounded_rectangle((WIDTH // 2 + 28, 16, WIDTH // 2 + 150, 52), radius=8, fill=(16, 185, 129, 255))
    draw_centered_text(draw, "STUDENT", 22, f_role, TEXT_WHITE, cx=WIDTH // 2 + 89)
    draw.text((WIDTH // 2 + 170, 23), "Live Socket.IO Sync  ·  LERP & Dynamic ETA", font=f_sub, fill=TEXT_LIGHT)

    # Bottom technical pipeline callout (y = 826..906)
    bar_y1, bar_y2 = 828, 906
    draw.rounded_rectangle(
        (110, bar_y1, WIDTH - 110, bar_y2),
        radius=14,
        fill=(13, 19, 34, 240),
        outline=(*HAIRLINE, 230),
        width=1,
    )

    stages = [
        "GPS COORDINATES",
        "DRIVER DASHBOARD",
        "SOCKET.IO",
        "BACKEND + REDIS",
        "STUDENT DASHBOARD",
    ]
    xs = [270, 595, 920, 1260, 1625]
    cy = (bar_y1 + bar_y2) // 2
    for idx, (sx, label) in enumerate(zip(xs, stages)):
        is_active = idx == active_stage
        bg = (37, 99, 235, 255) if is_active else (22, 31, 50, 230)
        border = (147, 197, 253, 255) if is_active else (51, 65, 85, 210)
        bbox = draw.textbbox((0, 0), label, font=f_step)
        tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
        px, py = 20, 9
        draw.rounded_rectangle(
            (sx - tw // 2 - px, cy - th // 2 - py, sx + tw // 2 + px, cy + th // 2 + py),
            radius=10,
            fill=bg,
            outline=border,
            width=2 if is_active else 1,
        )
        draw.text((sx - tw // 2, cy - th // 2 - 2), label, font=f_step, fill=TEXT_WHITE if is_active else TEXT_LIGHT)

        if idx < len(stages) - 1:
            ax1 = sx + tw // 2 + px + 10
            next_bbox = draw.textbbox((0, 0), stages[idx + 1], font=f_step)
            ax2 = xs[idx + 1] - (next_bbox[2] - next_bbox[0]) // 2 - px - 10
            arrow_c = (*SKY, 240) if idx <= active_stage else (71, 85, 105, 200)
            draw.line((ax1, cy, ax2, cy), fill=arrow_c, width=2)
            draw.polygon([(ax2, cy), (ax2 - 8, cy - 5), (ax2 - 8, cy + 5)], fill=arrow_c)

    return overlay


def render_architecture_frame(progress: float) -> Image.Image:
    """
    Scene 8 (2:22-2:45): Clean Horizontal 4-Tier Architecture Flow.
    No nested box-in-box clutter; crisp typographic rows with animated signal flow.
    """
    img = make_base_canvas().convert("RGBA")
    overlay = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)

    f_eyebrow = load_font(19, "semibold")
    f_title = load_font(48, "bold")
    f_tier = load_font(18, "bold")
    f_item = load_font(24, "semibold")
    f_sub = load_font(18, "regular")
    f_foot = load_font(19, "regular")

    draw_centered_text(draw, "VERIFIED SYSTEM ARCHITECTURE", 78, f_eyebrow, (*SKY, 255))
    draw_centered_text(draw, "End-to-End Real-Time Stack & Algorithms", 112, f_title, (*TEXT_WHITE, 255))

    tiers = [
        (
            120,
            "01  CLIENT",
            BLUE,
            [
                ("React 18 + Vite", "Student, Driver & Admin UI"),
                ("Leaflet + LERP", "60 FPS marker interpolation"),
                ("Kalman & Geofence", "GPS smoothing & proximity"),
            ],
        ),
        (
            545,
            "02  TRANSPORT",
            SKY,
            [
                ("Node.js + Express", "REST APIs & JWT auth"),
                ("Socket.IO", "send-location-batch"),
                ("Broadcast Sync", "receive-location / eta-update"),
            ],
        ),
        (
            970,
            "03  STORAGE",
            EMERALD,
            [
                ("Redis Cache", "Instant last-known location"),
                ("SQLite DB", "better-sqlite3 persistence"),
                ("Trip Telemetry", "Routes, stops & audit logs"),
            ],
        ),
        (
            1395,
            "04  ALGORITHMS",
            INDIGO,
            [
                ("Dijkstra Shortest Path", "Adjacency-list route graph"),
                ("Min-Heap PQ", "O((V + E) log V) ETA"),
                ("Haversine + Lock", "Auto-lock at ETA <= 10 min"),
            ],
        ),
    ]

    tier_w = 385
    active_tier = min(3, int(progress * 4.2))

    # Connecting horizontal flow arrows between the 4 columns
    for i in range(3):
        x_start = tiers[i][0] + tier_w + 8
        x_end = tiers[i + 1][0] - 8
        lit = i < active_tier
        c = (*SKY, 240) if lit else (*HAIRLINE, 180)
        for ay in (350, 505, 660):
            draw.line((x_start, ay, x_end, ay), fill=c, width=2)
            draw.polygon([(x_end, ay), (x_end - 8, ay - 5), (x_end - 8, ay + 5)], fill=c)

    for idx, (tx, tier_name, accent, rows) in enumerate(tiers):
        is_lit = idx <= active_tier
        alpha = 255 if is_lit else 125
        # Clean subtle single panel per tier (no nested inner boxes!)
        draw.rounded_rectangle(
            (tx, 215, tx + tier_w, 775),
            radius=18,
            fill=(16, 23, 39, 220),
            outline=(*accent, alpha),
            width=2 if idx == active_tier else 1,
        )
        draw.text((tx + 28, 242), tier_name, font=f_tier, fill=(*accent, alpha))
        draw.line((tx + 28, 276, tx + tier_w - 28, 276), fill=(36, 48, 72, alpha), width=1)

        for r_idx, (r_title, r_sub) in enumerate(rows):
            ry = 315 + r_idx * 150
            draw.rectangle((tx + 28, ry + 6, tx + 31, ry + 56), fill=(*accent, alpha))
            draw.text((tx + 46, ry), r_title, font=f_item, fill=(*TEXT_WHITE, alpha))
            draw.text((tx + 46, ry + 36), r_sub, font=f_sub, fill=(*TEXT_MUTED, alpha))

    draw_centered_text(
        draw,
        "Data Flow: Browser Geolocation  ->  Socket.IO  ->  Redis + SQLite  ->  Dijkstra ETA Engine",
        832,
        f_foot,
        (*TEXT_LIGHT, 235),
    )

    return Image.alpha_composite(img, overlay).convert("RGB")


def render_closing_frame(progress: float) -> Image.Image:
    """
    Scene 9 (2:45-3:00): Clean Minimalist Closing Frame.
    Zero pill-box clutter and zero sentence duplication with voiceover.
    """
    img = make_base_canvas().convert("RGBA")
    overlay = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)

    f_title = load_font(60, "bold")
    f_stack = load_font(24, "semibold")
    f_repo = load_font(21, "regular")

    t = ease_out_cubic(progress / 0.25)
    a = int(255 * t)

    logo = draw_bus_logo(108)
    alpha = logo.split()[3].point(lambda p: int(p * (a / 255.0)))
    logo.putalpha(alpha)
    img.paste(logo, (WIDTH // 2 - 54, 240), logo)

    draw_centered_text(draw, "College Bus Tracking &", 386, f_title, (*TEXT_WHITE, a))
    draw_centered_text(draw, "Attendance Management System", 460, f_title, (*SKY, a))

    draw.line((WIDTH // 2 - 140, 562, WIDTH // 2 + 140, 562), fill=(*HAIRLINE, a), width=2)

    draw_centered_text(
        draw,
        "React 18   ·   Vite   ·   Leaflet   ·   Node.js   ·   Express   ·   Socket.IO   ·   Redis   ·   SQLite",
        598,
        f_stack,
        (*TEXT_LIGHT, a),
    )
    draw_centered_text(
        draw,
        "github.com/siddharthg-7/College-Bus-Tracking-Attendance-System",
        670,
        f_repo,
        (*TEXT_MUTED, a),
    )

    return Image.alpha_composite(img, overlay).convert("RGB")


def generate_static_assets() -> Dict[str, Path]:
    LOGO_DIR.mkdir(parents=True, exist_ok=True)
    BG_DIR.mkdir(parents=True, exist_ok=True)

    logo_path = LOGO_DIR / "bus_logo.png"
    draw_bus_logo(256).save(logo_path)

    bg_path = BG_DIR / "slate_gradient_1080p.png"
    make_base_canvas().save(bg_path)

    return {"logo": logo_path, "background": bg_path}


if __name__ == "__main__":
    paths = generate_static_assets()
    print("[GRAPHICS] Generated logo and base gradient:", paths)
