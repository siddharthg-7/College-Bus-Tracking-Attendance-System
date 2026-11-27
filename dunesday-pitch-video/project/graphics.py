"""
High-Craft Editorial Motion Graphics for Team DunesDay Pitch Video (1920x1080, 16:9).

No generic AI-slop templates:
- Uses untouched team photograph with exact surgical leader-line pointers to all 7 members
- Clean minimal dark obsidian/slate editorial palette with crisp cobalt/emerald/amber accents
- Pure vector geometry (no emoji icons) & smooth cubic easing
- Zero sentence duplication against spoken captions
"""

from __future__ import annotations

import math
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT_DIR = Path(__file__).resolve().parent.parent
ASSETS_DIR = ROOT_DIR / "assets"
TEAM_PHOTO_PATH = ASSETS_DIR / "team_photo.jpg"
LOGO_PATH = ASSETS_DIR / "bus_logo.png"

WIDTH, HEIGHT = 1920, 1080

# Restrained Editorial Dark Palette
BG_BASE = (10, 13, 20)          # #0A0D14
SURFACE = (17, 22, 34)          # #111622
SURFACE_ALT = (23, 30, 46)      # #171E2E
HAIRLINE = (44, 55, 78)         # #2C374E
COBALT = (37, 99, 235)          # #2563EB
SKY = (56, 189, 248)            # #38BDF8
EMERALD = (16, 185, 129)        # #10B981
AMBER = (245, 158, 11)          # #F59E0B
CORAL = (244, 63, 94)           # #F43F5E
TEXT_WHITE = (248, 250, 252)    # #F8FAFC
TEXT_LIGHT = (203, 213, 225)    # #CBD5E1
TEXT_MUTED = (148, 163, 184)    # #94A3B8

_FONT_CACHE: Dict[Tuple[int, str], ImageFont.FreeTypeFont | ImageFont.ImageFont] = {}
_BG_CACHE: Optional[Image.Image] = None
_PHOTO_CACHE: Dict[Tuple[int, int], Image.Image] = {}
_LOGO_CACHE: Dict[int, Image.Image] = {}


def ease_out_cubic(x: float) -> float:
    x = max(0.0, min(1.0, x))
    return 1.0 - (1.0 - x) ** 3


def ease_in_out(x: float) -> float:
    x = max(0.0, min(1.0, x))
    return 0.5 * (1.0 - math.cos(math.pi * x))


def load_font(size: int, weight: str = "regular") -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    key = (size, weight)
    if key in _FONT_CACHE:
        return _FONT_CACHE[key]
    candidates = {
        "bold": ["C:/Windows/Fonts/segoeuib.ttf", "C:/Windows/Fonts/arialbd.ttf"],
        "semibold": ["C:/Windows/Fonts/seguisb.ttf", "C:/Windows/Fonts/segoeuib.ttf", "C:/Windows/Fonts/arialbd.ttf"],
        "regular": ["C:/Windows/Fonts/segoeui.ttf", "C:/Windows/Fonts/arial.ttf"],
    }.get(weight, ["C:/Windows/Fonts/segoeui.ttf"])
    for p in candidates:
        if Path(p).exists():
            f = ImageFont.truetype(p, size)
            _FONT_CACHE[key] = f
            return f
    f = ImageFont.load_default()
    _FONT_CACHE[key] = f
    return f


def make_base_canvas() -> Image.Image:
    global _BG_CACHE
    if _BG_CACHE is not None:
        return _BG_CACHE.copy()
    y_idx, x_idx = np.mgrid[0:HEIGHT, 0:WIDTH]
    d1 = np.sqrt(((x_idx - WIDTH * 0.5) / 1100.0) ** 2 + ((y_idx - HEIGHT * 0.25) / 680.0) ** 2)
    g1 = np.clip(1.0 - d1, 0.0, 1.0) ** 2.2
    arr = np.zeros((HEIGHT, WIDTH, 3), dtype=np.float32)
    arr[:, :, 0] = BG_BASE[0] + g1 * 12.0
    arr[:, :, 1] = BG_BASE[1] + g1 * 19.0
    arr[:, :, 2] = BG_BASE[2] + g1 * 38.0
    _BG_CACHE = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))
    return _BG_CACHE.copy()


def get_team_photo(w: int, h: int) -> Image.Image:
    key = (w, h)
    if key not in _PHOTO_CACHE:
        im = Image.open(TEAM_PHOTO_PATH).convert("RGBA")
        _PHOTO_CACHE[key] = im.resize((w, h), Image.Resampling.LANCZOS)
    return _PHOTO_CACHE[key].copy()


def get_logo(size: int) -> Image.Image:
    if size not in _LOGO_CACHE:
        im = Image.open(LOGO_PATH).convert("RGBA")
        _LOGO_CACHE[size] = im.resize((size, size), Image.Resampling.LANCZOS)
    return _LOGO_CACHE[size].copy()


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


def draw_pointer(
    draw: ImageDraw.ImageDraw,
    target_xy: Tuple[int, int],
    elbow_xy: Tuple[int, int],
    label_anchor_xy: Tuple[int, int],
    name: str,
    role_tag: Optional[str],
    align: str,  # "left", "right", "center_top", "center_bottom"
    reveal: float,
    accent: Tuple[int, int, int] = SKY,
) -> None:
    """Draw a clean architectural leader-line pointer + typographic name tag."""
    if reveal <= 0.02:
        return
    a = int(255 * min(1.0, reveal))
    tx, ty = target_xy
    ex, ey = elbow_xy
    lx, ly = label_anchor_xy

    # Animate line length from target -> elbow -> label
    p1 = min(1.0, reveal * 2.0)
    cx1 = int(tx + (ex - tx) * p1)
    cy1 = int(ty + (ey - ty) * p1)
    draw.line((tx, ty, cx1, cy1), fill=(*accent, a), width=2)

    if reveal > 0.45:
        p2 = min(1.0, (reveal - 0.45) / 0.55)
        cx2 = int(ex + (lx - ex) * p2)
        cy2 = int(ey + (ly - ey) * p2)
        draw.line((ex, ey, cx2, cy2), fill=(*accent, a), width=2)

    # Subtle target ring & dot (never obscures faces)
    draw.ellipse((tx - 9, ty - 9, tx + 9, ty + 9), fill=(*accent, int(a * 0.28)), outline=(*accent, a), width=2)
    draw.ellipse((tx - 4, ty - 4, tx + 4, ty + 4), fill=(*TEXT_WHITE, a))

    if reveal > 0.55:
        ta = int(255 * min(1.0, (reveal - 0.55) / 0.45))
        f_name = load_font(22, "semibold")
        f_role = load_font(15, "bold")
        nb = draw.textbbox((0, 0), name, font=f_name)
        nw, nh = nb[2] - nb[0], nb[3] - nb[1]

        pad_x, pad_y = 14, 8
        if role_tag:
            rb = draw.textbbox((0, 0), role_tag, font=f_role)
            rw, rh = rb[2] - rb[0], rb[3] - rb[1]
            box_w = max(nw, rw) + pad_x * 2
            box_h = nh + rh + pad_y * 2 + 6
        else:
            box_w = nw + pad_x * 2
            box_h = nh + pad_y * 2

        if align == "left":
            bx1, by1 = lx - box_w, ly - box_h // 2
        elif align == "right":
            bx1, by1 = lx, ly - box_h // 2
        elif align == "center_top":
            bx1, by1 = lx - box_w // 2, ly - box_h
        else:  # center_bottom
            bx1, by1 = lx - box_w // 2, ly

        bx2, by2 = bx1 + box_w, by1 + box_h
        draw.rounded_rectangle(
            (bx1, by1, bx2, by2),
            radius=8,
            fill=(14, 19, 30, int(ta * 0.92)),
            outline=(*accent, ta),
            width=1,
        )
        if role_tag:
            draw.text((bx1 + pad_x, by1 + pad_y - 2), role_tag, font=f_role, fill=(*accent, ta))
            draw.text((bx1 + pad_x, by1 + pad_y + rh + 4), name, font=f_name, fill=(*TEXT_WHITE, ta))
        else:
            draw.text((bx1 + pad_x, by1 + pad_y - 2), name, font=f_name, fill=(*TEXT_WHITE, ta))


def render_scene1_team(progress: float) -> Image.Image:
    """
    Scene 1 (0:00-0:16): Team DunesDay Introduction with exact pointer callouts.
    Untouched team photograph centered cleanly with 7 accurate leader lines.
    """
    img = make_base_canvas().convert("RGBA")
    overlay = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)

    f_eyebrow = load_font(17, "bold")
    f_brand = load_font(44, "bold")
    f_sub = load_font(22, "regular")

    t_hdr = ease_out_cubic(progress / 0.18)
    ah = int(255 * t_hdr)
    draw_centered_text(draw, "VNR VJIET  ·  COMPETITION PITCH", 26, f_eyebrow, (*SKY, ah))
    draw_centered_text(draw, "DUNESDAY", 50, f_brand, (*TEXT_WHITE, ah))
    draw_centered_text(draw, "College Bus Tracking & Attendance Management System", 104, f_sub, (*TEXT_LIGHT, ah))

    # Centered 4:3 group photograph (820 x 615 -> keeps top & bottom clear of captions)
    pw, ph = 820, 615
    px = (WIDTH - pw) // 2   # 550
    py = 205                 # 205..820

    t_photo = ease_out_cubic((progress - 0.06) / 0.20)
    if t_photo > 0.02:
        photo = get_team_photo(pw, ph)
        if t_photo < 1.0:
            a_p = photo.split()[3].point(lambda v: int(v * t_photo))
            photo.putalpha(a_p)
        img.paste(photo, (px, py), photo)
        draw.rounded_rectangle((px - 1, py - 1, px + pw + 1, py + ph + 1), radius=4, outline=(*HAIRLINE, int(255 * t_photo)), width=2)

    # Exact calibrated pointer targets on (820x615) photo at (550, 205):
    # (rel_x, rel_y) anchored at collar/shoulder/hairline edges so dots never cover faces/eyes/smiles
    pointers = [
        # (rel_x, rel_y, elbow_x, elbow_y, label_x, label_y, name, role, align, delay, accent)
        (0.495, 0.835, px + 406, py + ph + 16, WIDTH // 2, py + ph + 28, "G. Siddharth", "TEAM LEADER", "center_bottom", 0.22, AMBER),
        (0.065, 0.680, px - 36, py + 418, px - 68, py + 418, "Gampa Sathwik", None, "left", 0.34, SKY),
        (0.935, 0.675, px + pw + 36, py + 415, px + pw + 68, py + 415, "Vikram", None, "right", 0.40, SKY),
        (0.175, 0.255, px - 36, py + 157, px - 68, py + 157, "Blessy Karen", None, "left", 0.46, EMERALD),
        (0.440, 0.165, px + 340, py - 18, px + 260, py - 24, "Geethika", None, "center_top", 0.52, EMERALD),
        (0.625, 0.195, px + 545, py - 18, px + 600, py - 24, "Vidhatri", None, "center_top", 0.58, EMERALD),
        (0.875, 0.235, px + pw + 36, py + 145, px + pw + 68, py + 145, "Deeksha", None, "right", 0.64, EMERALD),
    ]

    for rx, ry, ex, ey, lx, ly, name, role, align, delay, accent in pointers:
        rev = ease_out_cubic((progress - delay) / 0.14)
        draw_pointer(
            draw,
            (int(px + rx * pw), int(py + ry * ph)),
            (ex, ey),
            (lx, ly),
            name,
            role,
            align,
            rev,
            accent=accent,
        )

    return Image.alpha_composite(img, overlay).convert("RGB")


def render_scene2_problem(progress: float) -> Image.Image:
    """
    Scene 2 (0:16-0:44): The Campus Problem -> Sharp Transition Visual into Live App.
    No generic boxed cards; editorial hierarchy + animated transit disconnect diagram.
    """
    img = make_base_canvas().convert("RGBA")
    overlay = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)

    f_eyebrow = load_font(18, "bold")
    f_title = load_font(52, "bold")
    f_item_t = load_font(27, "semibold")
    f_item_s = load_font(20, "regular")
    f_diag_h = load_font(17, "bold")
    f_node = load_font(21, "semibold")
    f_node_s = load_font(16, "regular")

    lx = 140
    draw.text((lx, 128), "THE CAMPUS PROBLEM", font=f_eyebrow, fill=(*CORAL, 255))
    draw.text((lx, 162), "Disconnected Transit", font=f_title, fill=(*TEXT_WHITE, 255))
    draw.text((lx, 224), "Hurts Daily Reliability", font=f_title, fill=(*TEXT_WHITE, 255))
    draw.line((lx, 304, lx + 110, 304), fill=(*CORAL, 255), width=3)

    challenges = [
        ("Blind Stop Waits", "No live bus location under traffic delays", CORAL, 0.08),
        ("Static Timetables", "Unpredictable arrival times across city routes", AMBER, 0.22),
        ("Manual Attendance", "Paper logs vulnerable to proxy or late entries", CORAL, 0.36),
        ("No Fleet Oversight", "Admins lack centralized trip & route visibility", SKY, 0.50),
    ]
    for idx, (head, sub, acc, delay) in enumerate(challenges):
        t = ease_out_cubic((progress - delay) / 0.14)
        a = int(255 * t)
        if a <= 4:
            continue
        cy = 348 + idx * 126 + int((1.0 - t) * 12)
        draw.rectangle((lx, cy + 4, lx + 4, cy + 68), fill=(*acc, a))
        draw.text((lx + 24, cy), head, font=f_item_t, fill=(*TEXT_WHITE, a))
        draw.text((lx + 24, cy + 38), sub, font=f_item_s, fill=(*TEXT_MUTED, a))

    # Right stage: Animated broken transit route -> real-time bridge
    rx1, rx2 = 910, 1780
    draw.rounded_rectangle((rx1, 136, rx2, 840), radius=16, fill=(15, 20, 32, 220), outline=(*HAIRLINE, 200), width=1)

    draw.text((rx1 + 42, 172), "CURRENT REALITY  ·  UNCONNECTED ROLES", font=f_diag_h, fill=(*CORAL, 255))
    draw.line((rx1 + 42, 204, rx2 - 42, 204), fill=(36, 46, 66, 255), width=1)

    # Disconnected route timeline with animated pulsing delay gap
    ty = 310
    nodes = [
        (rx1 + 140, "Bus Departed", "No GPS stream"),
        (rx1 + 435, "Traffic Delay", "? min ETA"),
        (rx1 + 730, "Stop Check-In", "Paper / Proxy"),
    ]
    for i in range(2):
        xa = nodes[i][0] + 90
        xb = nodes[i + 1][0] - 90
        for dx in range(xa, xb, 18):
            draw.line((dx, ty, min(dx + 9, xb), ty), fill=(110, 125, 150, 220), width=2)
    for nx, nt, ns in nodes:
        draw.rounded_rectangle((nx - 88, ty - 42, nx + 88, ty + 42), radius=10, fill=(24, 31, 48, 255), outline=(100, 116, 139, 220), width=1)
        draw_centered_text(draw, nt, ty - 26, f_node, TEXT_LIGHT, cx=nx)
        draw_centered_text(draw, ns, ty + 6, f_node_s, CORAL if "?" in ns or "Proxy" in ns else TEXT_MUTED, cx=nx)

    # Impact summary strip
    t_imp = ease_out_cubic((progress - 0.45) / 0.22)
    ai = int(255 * t_imp)
    if ai > 4:
        draw.line((rx1 + 42, 430, rx2 - 42, 430), fill=(36, 46, 66, ai), width=1)
        draw.text((rx1 + 42, 462), "CONSEQUENCES IF UNSOLVED", font=f_diag_h, fill=(*AMBER, ai))
        impacts = [
            ("Punctuality Loss", "Missed classes & long roadside waits"),
            ("Accountability Gap", "Inaccurate manifests for drivers"),
            ("Operational Blindness", "Delayed incident & breakdown response"),
        ]
        for idx, (ih, isub) in enumerate(impacts):
            iy = 512 + idx * 66
            draw.ellipse((rx1 + 46, iy + 9, rx1 + 54, iy + 17), fill=(*AMBER, ai))
            draw.text((rx1 + 72, iy), ih, font=f_node, fill=(*TEXT_WHITE, ai))
            draw.text((rx1 + 310, iy + 3), isub, font=f_node_s, fill=(*TEXT_MUTED, ai))

    # Transition bar into Live Solution (animates in final 25% of Scene 2)
    t_bridge = ease_out_cubic((progress - 0.72) / 0.24)
    if t_bridge > 0.04:
        ab = int(255 * t_bridge)
        draw.rounded_rectangle((rx1 + 42, 740, rx2 - 42, 804), radius=10, fill=(16, 44, 38, ab), outline=(*EMERALD, ab), width=2)
        draw_centered_text(
            draw,
            "LIVE SOLUTION  ->  REAL-TIME TRACKING & PROXIMITY LOCK",
            760,
            f_diag_h,
            (*TEXT_WHITE, ab),
            cx=(rx1 + rx2) // 2,
        )

    return Image.alpha_composite(img, overlay).convert("RGB")


def render_split_overlay(active_stage: int) -> Image.Image:
    """Clean Split-Screen header + bottom 5-stage pipeline for Scene 3 Live Proof."""
    overlay = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)

    f_role = load_font(17, "bold")
    f_sub = load_font(16, "regular")
    f_step = load_font(17, "semibold")

    draw.rectangle((0, 0, WIDTH, 64), fill=(10, 13, 20, 245))
    draw.line((0, 64, WIDTH, 64), fill=(*HAIRLINE, 255), width=1)
    draw.line((WIDTH // 2, 0, WIDTH // 2, 816), fill=(56, 189, 248, 175), width=3)

    draw.rounded_rectangle((28, 14, 128, 50), radius=8, fill=(37, 99, 235, 255))
    draw_centered_text(draw, "DRIVER", 20, f_role, TEXT_WHITE, cx=78)
    draw.text((146, 21), "Browser Geolocation Telemetry  ·  Route R1", font=f_sub, fill=TEXT_LIGHT)

    draw.rounded_rectangle((WIDTH // 2 + 28, 14, WIDTH // 2 + 148, 50), radius=8, fill=(16, 185, 129, 255))
    draw_centered_text(draw, "STUDENT", 20, f_role, TEXT_WHITE, cx=WIDTH // 2 + 88)
    draw.text((WIDTH // 2 + 166, 21), "Live Socket.IO Sync  ·  LERP & Dynamic ETA", font=f_sub, fill=TEXT_LIGHT)

    # Bottom technical pipeline callout (y = 824..898, cleanly above y = 960+ captions)
    bar_y1, bar_y2 = 824, 898
    draw.rounded_rectangle((120, bar_y1, WIDTH - 120, bar_y2), radius=12, fill=(14, 19, 32, 240), outline=(*HAIRLINE, 230), width=1)
    stages = ["DRIVER GPS", "BACKEND / EXPRESS", "SOCKET.IO + REDIS", "STUDENT DASHBOARD"]
    xs = [320, 730, 1170, 1600]
    cy = (bar_y1 + bar_y2) // 2
    for idx, (sx, label) in enumerate(zip(xs, stages)):
        is_active = idx == (active_stage % 4)
        bg = (37, 99, 235, 255) if is_active else (22, 29, 46, 235)
        border = (125, 211, 252, 255) if is_active else (55, 68, 94, 210)
        bb = draw.textbbox((0, 0), label, font=f_step)
        tw, th = bb[2] - bb[0], bb[3] - bb[1]
        px, py = 22, 9
        draw.rounded_rectangle((sx - tw // 2 - px, cy - th // 2 - py, sx + tw // 2 + px, cy + th // 2 + py), radius=8, fill=bg, outline=border, width=2 if is_active else 1)
        draw.text((sx - tw // 2, cy - th // 2 - 2), label, font=f_step, fill=TEXT_WHITE if is_active else TEXT_LIGHT)
        if idx < len(stages) - 1:
            ax1 = sx + tw // 2 + px + 14
            nb = draw.textbbox((0, 0), stages[idx + 1], font=f_step)
            ax2 = xs[idx + 1] - (nb[2] - nb[0]) // 2 - px - 14
            ac = (*SKY, 240) if idx <= (active_stage % 4) else (71, 85, 105, 200)
            draw.line((ax1, cy, ax2, cy), fill=ac, width=2)
            draw.polygon([(ax2, cy), (ax2 - 8, cy - 5), (ax2 - 8, cy + 5)], fill=ac)

    return overlay


def render_scene4_tech(progress: float) -> Image.Image:
    """
    Scene 4 (1:26-2:04, 38s): Technology & Honest Algorithmic Architecture.
    Phase A (0.0 -> 0.45): Real-time Data Flow (Driver GPS -> Express -> Socket.IO+Redis -> Student)
    Phase B (0.45 -> 1.0): Separate Route Calculation (Dijkstra + Min-Heap + Haversine) & Attendance Lock + Honest AI statement.
    """
    img = make_base_canvas().convert("RGBA")
    overlay = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)

    f_eye = load_font(18, "bold")
    f_title = load_font(46, "bold")
    f_card_h = load_font(22, "bold")
    f_item = load_font(22, "semibold")
    f_sub = load_font(17, "regular")
    f_tag = load_font(16, "bold")

    if progress < 0.45:
        p = progress / 0.45
        draw_centered_text(draw, "VERIFIED SYSTEM ARCHITECTURE  ·  PART 1 OF 2", 68, f_eye, (*SKY, 255))
        draw_centered_text(draw, "Real-Time Telemetry & Caching Data Flow", 102, f_title, (*TEXT_WHITE, 255))

        # Exact vertical/horizontal clean pipeline matching prompt.md Section 3 Scene 4:
        # Driver GPS -> Backend / Express -> Socket.IO + Redis -> Student Dashboard
        nodes = [
            (250, "Driver GPS", "watchPosition() + Kalman", COBALT),
            (690, "Backend / Express", "Node.js + JWT + SQLite", SKY),
            (1165, "Socket.IO + Redis", "send-location-batch & cache", EMERALD),
            (1640, "Student Dashboard", "React + Vite + Leaflet LERP", AMBER),
        ]
        ny = 370
        nw, nh = 340, 150
        active_node = min(3, int(p * 4.2))

        for i in range(3):
            x1 = nodes[i][0] + nw // 2 + 8
            x2 = nodes[i + 1][0] - nw // 2 - 8
            lit = i < active_node
            ac = (*SKY, 240) if lit else (*HAIRLINE, 200)
            draw.line((x1, ny, x2, ny), fill=ac, width=3)
            draw.polygon([(x2, ny), (x2 - 10, ny - 6), (x2 - 10, ny + 6)], fill=ac)

        for idx, (nx, title, sub, acc) in enumerate(nodes):
            is_act = idx <= active_node
            alpha = 255 if is_act else 120
            draw.rounded_rectangle((nx - nw // 2, ny - nh // 2, nx + nw // 2, ny + nh // 2), radius=14, fill=(17, 23, 37, 235), outline=(*acc, alpha), width=2 if idx == active_node else 1)
            draw_centered_text(draw, f"0{idx+1}", ny - 54, f_tag, (*acc, alpha), cx=nx)
            draw_centered_text(draw, title, ny - 18, f_card_h, (*TEXT_WHITE, alpha), cx=nx)
            draw_centered_text(draw, sub, ny + 26, f_sub, (*TEXT_MUTED, alpha), cx=nx)

        # Stack summary row below pipeline
        draw.rounded_rectangle((170, 565, 1750, 815), radius=16, fill=(14, 19, 32, 220), outline=(*HAIRLINE, 200), width=1)
        cols = [
            (230, "FRONTEND", "React 18 · Vite · Leaflet", "Smooth 60 FPS LERP marker rotation"),
            (740, "BACKEND", "Node.js · Express · Socket.IO", "Bidirectional rooms & trip lifecycle"),
            (1260, "PERSISTENCE & CACHE", "SQLite + Redis", "Instant last-known location map load"),
        ]
        for cx, ch, c1, c2 in cols:
            draw.text((cx, 608), ch, font=f_tag, fill=(*SKY, 255))
            draw.text((cx, 646), c1, font=f_item, fill=(*TEXT_WHITE, 255))
            draw.text((cx, 686), c2, font=f_sub, fill=(*TEXT_MUTED, 255))
    else:
        p = (progress - 0.45) / 0.55
        draw_centered_text(draw, "ALGORITHMIC ENGINE & HONEST AI POSITIONING  ·  PART 2 OF 2", 68, f_eye, (*EMERALD, 255))
        draw_centered_text(draw, "Route ETA Calculation & Automated Attendance Lock", 102, f_title, (*TEXT_WHITE, 255))

        # Left Panel: Separate Route Graph + Dijkstra + Min-Heap + Haversine
        draw.rounded_rectangle((110, 200, 930, 740), radius=16, fill=(15, 20, 32, 225), outline=(*HAIRLINE, 220), width=1)
        draw.text((150, 232), "ROUTE ETA ENGINE  ·  GRAPH + DIJKSTRA", font=f_tag, fill=(*SKY, 255))

        # Mini graph visualization
        g_nodes = [
            (230, 420, "Stop 1", "Patancheru"),
            (460, 340, "Stop 2", "Beeramguda"),
            (540, 490, "Stop 3", "BHEL"),
            (790, 410, "Stop 4", "Chandanagar"),
        ]
        edges = [
            (0, 1, "2.8 km", -18, -30),
            (1, 2, "3.3 km", 36, -12),
            (2, 3, "4.3 km", 14, 14),
            (0, 2, "5.9 km", -16, 18),
        ]
        lit_edge = min(3, int(p * 4.5))
        for ei, (a_i, b_i, lbl, ox, oy) in enumerate(edges):
            x1, y1 = g_nodes[a_i][0], g_nodes[a_i][1]
            x2, y2 = g_nodes[b_i][0], g_nodes[b_i][1]
            is_path = ei < 3 and ei <= lit_edge
            ec = (*EMERALD, 255) if is_path else (*HAIRLINE, 200)
            draw.line((x1, y1, x2, y2), fill=ec, width=3 if is_path else 2)
            draw_centered_text(draw, lbl, (y1 + y2) // 2 + oy, f_tag, TEXT_LIGHT if is_path else TEXT_MUTED, cx=(x1 + x2) // 2 + ox)

        for gx, gy, s_code, s_name in g_nodes:
            draw.ellipse((gx - 22, gy - 22, gx + 22, gy + 22), fill=(22, 31, 50, 255), outline=(*SKY, 255), width=2)
            draw_centered_text(draw, s_code.split()[1], gy - 11, f_tag, TEXT_WHITE, cx=gx)
            draw_centered_text(draw, s_name, gy + 28, f_sub, TEXT_LIGHT, cx=gx)

        draw.line((150, 575, 890, 575), fill=(36, 46, 68, 255), width=1)
        draw.text((150, 600), "Adjacency-List Graph  +  Min-Heap Priority Queue", font=f_item, fill=(*TEXT_WHITE, 255))
        draw.text((150, 642), "Haversine great-circle distance -> ETA = (dist / 30 km/h) * 60", font=f_sub, fill=(*TEXT_MUTED, 255))

        # Right Panel: Separate Attendance Lock Workflow + Honest Algorithmic Statement
        draw.rounded_rectangle((990, 200, 1810, 740), radius=16, fill=(15, 20, 32, 225), outline=(*HAIRLINE, 220), width=1)
        draw.text((1030, 232), "ATTENDANCE LOCK WORKFLOW", font=f_tag, fill=(*EMERALD, 255))

        # Open State
        draw.rounded_rectangle((1030, 286, 1770, 396), radius=12, fill=(17, 38, 34, 240), outline=(*EMERALD, 230), width=1)
        draw.text((1058, 304), "ETA > 10 Minutes  ->  UNLOCKED", font=f_item, fill=(*EMERALD, 255))
        draw.text((1058, 344), "Students confirm 'Present' or 'Absent'; driver manifest updates", font=f_sub, fill=(*TEXT_LIGHT, 255))

        # Locked State
        draw.rounded_rectangle((1030, 424, 1770, 534), radius=12, fill=(44, 22, 30, 240), outline=(*CORAL, 230), width=1)
        draw.text((1058, 442), "ETA <= 10 Minutes  ->  AUTO-LOCKED", font=f_item, fill=(*CORAL, 255))
        draw.text((1058, 482), "AttendanceLockService freezes stop records to stop proxy entries", font=f_sub, fill=(*TEXT_LIGHT, 255))

        # Honest AI clarity banner
        draw.rounded_rectangle((1030, 574, 1770, 704), radius=12, fill=(22, 29, 46, 255), outline=(*AMBER, 220), width=1)
        draw.text((1058, 594), "ALGORITHMIC TRANSPARENCY (NO FABRICATED AI)", font=f_tag, fill=(*AMBER, 255))
        draw.text((1058, 630), "Powered by deterministic Dijkstra routing, Haversine math,", font=f_sub, fill=(*TEXT_WHITE, 255))
        draw.text((1058, 660), "and Kalman GPS smoothing — no speculative ML/AI claims.", font=f_sub, fill=(*TEXT_MUTED, 255))

        draw_centered_text(
            draw,
            "Algorithm-Driven Real-Time Transit Management  ·  Verified Against Repository Code",
            792,
            f_sub,
            (*TEXT_LIGHT, 240),
        )

    return Image.alpha_composite(img, overlay).convert("RGB")


def draw_vector_icon(draw: ImageDraw.ImageDraw, kind: str, cx: int, cy: int, color: Tuple[int, int, int], alpha: int) -> None:
    """Clean minimalist geometric icons (no emojis)."""
    c = (*color, alpha)
    if kind == "student":
        # Graduation cap / pin outline
        draw.polygon([(cx, cy - 16), (cx + 22, cy - 6), (cx, cy + 4), (cx - 22, cy - 6)], outline=c, width=3)
        draw.line((cx - 12, cy + 2, cx - 12, cy + 14), fill=c, width=3)
        draw.line((cx + 12, cy + 2, cx + 12, cy + 14), fill=c, width=3)
        draw.line((cx - 12, cy + 14, cx + 12, cy + 14), fill=c, width=3)
    elif kind == "driver":
        # Steering wheel circle + spokes
        draw.ellipse((cx - 18, cy - 18, cx + 18, cy + 18), outline=c, width=3)
        draw.ellipse((cx - 5, cy - 5, cx + 5, cy + 5), fill=c)
        draw.line((cx - 16, cy, cx + 16, cy), fill=c, width=3)
        draw.line((cx, cy, cx, cy + 17), fill=c, width=3)
    elif kind == "admin":
        # 3-bar analytics chart
        draw.rectangle((cx - 16, cy + 2, cx - 8, cy + 16), fill=c)
        draw.rectangle((cx - 4, cy - 8, cx + 4, cy + 16), fill=c)
        draw.rectangle((cx + 8, cy - 16, cx + 16, cy + 16), fill=c)
    else:  # sustainability leaf/orbit
        draw.arc((cx - 18, cy - 16, cx + 18, cy + 16), 20, 290, fill=c, width=3)
        draw.polygon([(cx + 14, cy - 10), (cx + 22, cy - 14), (cx + 18, cy - 4)], fill=c)
        draw.ellipse((cx - 5, cy - 5, cx + 5, cy + 5), fill=c)


def render_scene5_benefits(progress: float) -> Image.Image:
    """Scene 5 (2:04-2:34, 30s): Benefits & Sustainability (4 crisp editorial pillars)."""
    img = make_base_canvas().convert("RGBA")
    overlay = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)

    f_eye = load_font(18, "bold")
    f_title = load_font(48, "bold")
    f_head = load_font(26, "bold")
    f_bul = load_font(20, "regular")
    f_foot = load_font(18, "regular")

    draw_centered_text(draw, "IMPACT & SUSTAINABILITY", 74, f_eye, (*EMERALD, 255))
    draw_centered_text(draw, "Measurable Value for Every Campus Stakeholder", 110, f_title, (*TEXT_WHITE, 255))

    pillars = [
        (
            "student",
            "FOR STUDENTS",
            SKY,
            ["Reduced stop uncertainty", "Clear real-time arrival ETA", "Smarter daily travel planning"],
            0.05,
        ),
        (
            "driver",
            "FOR DRIVERS",
            COBALT,
            ["Live stop-wise headcounts", "Accountable boarding lock", "Instant delay & SOS alerts"],
            0.20,
        ),
        (
            "admin",
            "FOR ADMINISTRATORS",
            AMBER,
            ["Centralized 13-bus fleet map", "Audit logs & trip status", "Daily attendance & route insights"],
            0.35,
        ),
        (
            "sustainability",
            "SUSTAINABILITY",
            EMERALD,
            ["Better fleet coordination", "Less avoidable bus idling", "Higher route utilization"],
            0.52,
        ),
    ]

    xs = [110, 545, 980, 1415]
    pw = 395
    for idx, (icon, head, acc, bullets, delay) in enumerate(pillars):
        t = ease_out_cubic((progress - delay) / 0.18)
        a = int(255 * t)
        if a <= 4:
            continue
        px = xs[idx]
        py = 235 + int((1.0 - t) * 16)
        draw.rounded_rectangle((px, py, px + pw, py + 520), radius=16, fill=(16, 22, 35, int(a * 0.92)), outline=(*HAIRLINE, a), width=1)
        draw.line((px + 28, py + 92, px + pw - 28, py + 92), fill=(36, 46, 68, a), width=1)

        draw_vector_icon(draw, icon, px + 52, py + 48, acc, a)
        draw.text((px + 92, py + 33), head, font=f_head, fill=(*acc, a))

        for bi, b_text in enumerate(bullets):
            by = py + 140 + bi * 115
            draw.rectangle((px + 30, by + 7, px + 34, by + 34), fill=(*acc, a))
            draw.text((px + 52, by + 3), b_text, font=f_bul, fill=(*TEXT_WHITE, a))

    draw_centered_text(
        draw,
        "Operational efficiency achieved through real-time coordination of existing campus transport resources",
        830,
        f_foot,
        (*TEXT_MUTED, 235),
    )

    return Image.alpha_composite(img, overlay).convert("RGB")


def render_scene6_closing(progress: float) -> Image.Image:
    """
    Scene 6 (2:34-2:50, 16s): Clean Memorable Closing with Team Photograph & Brand Identity.
    """
    img = make_base_canvas().convert("RGBA")
    overlay = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)

    f_brand = load_font(64, "bold")
    f_line = load_font(34, "semibold")
    f_inst = load_font(26, "bold")
    f_proj = load_font(20, "regular")

    t = ease_out_cubic(progress / 0.25)
    a = int(255 * t)

    lx = 150
    logo = get_logo(84)
    a_l = logo.split()[3].point(lambda v: int(v * (a / 255.0)))
    logo.putalpha(a_l)
    img.paste(logo, (lx, 185), logo)

    draw.text((lx + 106, 194), "DUNESDAY", font=f_brand, fill=(*TEXT_WHITE, a))
    draw.line((lx, 305, lx + 140, 305), fill=(*COBALT, a), width=3)

    draw.text((lx, 345), "Smarter Campus Mobility.", font=f_line, fill=(*TEXT_WHITE, a))
    draw.text((lx, 405), "Better Visibility.", font=f_line, fill=(*SKY, a))
    draw.text((lx, 465), "Accountable Transportation.", font=f_line, fill=(*EMERALD, a))

    draw.text((lx, 580), "VNR VJIET", font=f_inst, fill=(*AMBER, a))
    draw.text((lx, 622), "College Bus Tracking & Attendance Management System", font=f_proj, fill=(*TEXT_MUTED, a))

    # Untouched team photograph framed cleanly on the right
    pw, ph = 780, 585
    px, py = 990, 185
    photo = get_team_photo(pw, ph)
    if t < 1.0:
        ap = photo.split()[3].point(lambda v: int(v * t))
        photo.putalpha(ap)
    img.paste(photo, (px, py), photo)
    draw.rounded_rectangle((px - 1, py - 1, px + pw + 1, py + ph + 1), radius=6, outline=(*HAIRLINE, a), width=2)
    draw_centered_text(draw, "Team DunesDay  ·  G. Siddharth & Team", py + ph + 18, f_proj, (*TEXT_LIGHT, a), cx=px + pw // 2)

    return Image.alpha_composite(img, overlay).convert("RGB")


if __name__ == "__main__":
    # Save Scene 1 pointer preview for exact coordinate verification
    preview_dir = ROOT_DIR / "project" / "_preview"
    preview_dir.mkdir(parents=True, exist_ok=True)
    render_scene1_team(1.0).save(preview_dir / "scene1_pointers.png")
    render_scene2_problem(0.85).save(preview_dir / "scene2_problem.png")
    render_scene4_tech(0.25).save(preview_dir / "scene4_tech_a.png")
    render_scene4_tech(0.75).save(preview_dir / "scene4_tech_b.png")
    render_scene5_benefits(0.95).save(preview_dir / "scene5_benefits.png")
    render_scene6_closing(0.95).save(preview_dir / "scene6_closing.png")
    print("[PREVIEW] Saved all scene previews to", preview_dir)
