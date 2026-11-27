---
name: dunesday-motion-design
description: >-
  Code-driven motion graphics production skill for technical product explainer
  videos (1920x1080, 30 FPS) built using SVG, HTML/CSS keyframe choreography,
  headless Chromium deterministic frame capture, Python + Pillow/NumPy assets,
  FFmpeg compositing/transitions/audio mixing, and offline Piper TTS.
---

# DunesDay Motion Design Skill

A reusable Antigravity workspace skill for producing **art-directed, code-driven technical explainer videos** without proprietary SaaS tools, paid APIs, or generic slideshow templates.

> **Core Principle**: Every animation must explain a mechanism, state change, data flow, or spatial relationship. Motion exists to clarify—never to decorate.

---

## 1. Professional Motion Design Principles

- **Purposeful Choreography**: Lead the viewer's eye through one focal subject at a time (staggered reveals `120–240ms` apart rather than simultaneous explosions).
- **Hierarchy of Motion**:
  1. Primary subject enters cleanly with ease-out deceleration (`cubic-bezier(0.22, 1, 0.36, 1)`).
  2. Supporting vector paths / connectors trace continuously along the flow direction (`stroke-dashoffset`).
  3. Micro-state indicators pulse subtly (GPS beacons, live status dots, node locks) without distracting from reading.
- **Anti-Slop Guardrails**:
  - **No** emoji icons, cartoonish vectors, confetti particles, heavy neon glows, or generic SaaS gradient cards.
  - **No** duplicated copy across spoken narration captions and on-screen headings/cards.
  - **No** fabricated statistics, simulated dashboard metrics, or unverified AI claims.

---

## 2. Explainer-Video Storytelling Arc

Structure technical pitches around a clear causal narrative within a tight time budget (`≤ 180s`, target `165–175s`):

1. **Identity & Credibility (`0:00–0:18`)**: Authentic team photography or project identity with subtle Ken Burns camera drift and restrained typographic callouts.
2. **Visualized Friction (`0:18–0:48`)**: Animate the broken real-world workflow (route + bottleneck + static timetable + waiting riders) rather than listing paragraphs of text.
3. **System Overview + Authentic Product Proof (`0:48–1:22`)**: Role-based animated system overview that morphs/transitions seamlessly into genuine captured application footage.
4. **How It Works Under the Hood (`1:22–2:05`)**: Step-by-step animated architecture, real-time telemetry flow, cache lookup, shortest-path graph computation, automated state locks, and honest algorithmic/AI classification verified against repository code.
5. **Stakeholder Value & Operational Efficiency (`2:05–2:35`)**: Side-by-side visual comparisons and coordinated network maps (avoiding unmeasured environmental/cost numbers).
6. **Clean Sign-Off (`2:35–2:50`)**: Iconic logomark, tagline rhythm, and institutional identity.

---

## 3. Visual Hierarchy & Editorial Typography

- **Palette**: Deep slate/navy canvas (`#070B14`), elevated structural panels (`#0F172A`, `1px #1E293B` hairlines), crisp off-white primary copy (`#F8FAFC`), muted metadata (`#94A3B8`), and functional semantic accents only:
  - Transit Active / Route Path: `#38BDF8` (Sky) & `#2563EB` (Cobalt)
  - Verified / Unlocked / Online: `#10B981` (Emerald)
  - Warning / Bottleneck / Locked: `#F59E0B` (Amber) & `#F43F5E` (Rose)
- **Type Scale (`1920x1080`)**:
  - Eyebrow kicker: `16–18px` tracked uppercase (`letter-spacing: 0.14em`), semibold
  - Scene headline: `48–56px` bold, tight line-height (`1.08`), max 2 lines
  - Diagram / Node label: `18–22px` semibold; secondary code/metric sublabel: `14–16px`
  - Enforce a `>= 96px` outer safe margin left/right and keep primary visuals above `y = 920` so bottom captions (`y = 955–1050`) sit cleanly without overlap.

---

## 4. Animated SVG Diagrams

Use inline `<svg viewBox="0 0 1920 1080">` with crisp `vector-effect="non-scaling-stroke"` geometry:

- **Path Drawing**: Animate route polylines and architecture links using measured path lengths and `stroke-dashoffset` interpolation (`length -> 0`).
- **Node & Edge Highlighting**: For graph algorithms (e.g., Dijkstra), render weighted edges in muted slate (`#334155`), sweep candidate relaxations briefly, and lock the selected shortest path in Emerald (`#10B981`) with distance weight callouts cleanly offset from vertices.
- **Threshold & Decision Gates**: Represent numeric rules (e.g., `ETA <= 10 min`) with an animated gauge/countdown bar crossing a threshold line and triggering an immediate color/badge state flip (`UNLOCKED -> AUTO-LOCKED`).

---

## 5. Deterministic CSS & JS Frame Choreography (No Dropped Frames)

Do **not** rely on live screen recording of unpredictable CSS clocks (`requestAnimationFrame` jitter). Instead, drive every CSS animation, SVG `stroke-dashoffset`, transform, and canvas state **deterministically per frame** using Chromium + Playwright:

- Author each motion scene as an HTML5/CSS/SVG page exposing `window.setTime(tSeconds)` (or CSS custom property `--t` / Web Animations API `anim.currentTime = tMs` with `anim.pause()`).
- Step exact timestamps `t = frameIdx / 30.0` at `1920x1080` (`device_scale_factor=1`) and stream `page.screenshot(type="png")` or raw frames directly into FFmpeg at `30 FPS`.
- Benefit: **Zero dropped frames**, identical output on slow or fast CPUs, sub-pixel antialiasing, and razor-sharp Chromium SVG/text rendering.

---

## 6. Data-Flow, Map & Interface Animation

- **Data-Flow Pipelines**: Use animated dashed flow paths (`stroke-dasharray: 8 10`) paired with small travelling signal packets (`r = 4..5px` circles on `<animateMotion>` / `getPointAtLength(progress)`) moving smoothly between `Driver Device -> GPS Stream -> Express Backend -> Socket.IO + Redis -> Student Dashboard`.
- **Map & Route Visualization**: Layer a subtle street grid background under stylized arterial route corridors, named transit stops, moving vehicle markers aligned along route tangent angles, and radar ripple rings (`scale(0.6 -> 2.2)`, opacity `0.7 -> 0`) on incoming telemetry packets.
- **Interface & Authentic Demo Transitions**: When introducing real software capabilities, use clean browser/device frames with subtle focal zoom (`1.00 -> 1.05`) and cross-dissolve (`xfade`) into genuine captured 1080p application recordings—never mock fake dashboards where real captures exist.

---

## 7. Timing, Easing & Scene Transitions

- **Primary Easing Curves**:
  - Entrances & reveals: `cubic-bezier(0.22, 1, 0.36, 1)` (swift exit from rest, smooth settle)
  - Position & camera pans: `cubic-bezier(0.42, 0, 0.58, 1)` (smooth ease-in-out)
  - State flips & alerts: `cubic-bezier(0.16, 1, 0.3, 1)` with `180–260ms` snap
- **Rule against Mechanical Linear Motion**: Only continuous conveyor pulses (infinite data streams) may run linearly; every discrete object move, card reveal, and camera drift must ease in/out.
- **Transitions (`FFmpeg xfade`)**: Use exact frame-aligned overlaps at `30 FPS` (`0.30s = 9f` sub-cuts; `0.50s = 15f` major scenes), preferring clean directional wipes (`smoothleft`) when advancing workflow stages and `fade`/`dissolve` between conceptual chapters.

---

## 8. Caption Design, Accessibility & Contrast

- **Burned-In Style (`ASS`)**: Clean sans-serif (`Segoe UI Semibold` `34–36px` at `1080p`), warm off-white text (`#F8FAFC`), subtle dark pill backdrop (`~60%` opacity), `MarginV = 36`, concise 1–2 line balanced wraps (`<= 56` chars/line), smooth `\fad(130,110)` fades, paired with a standalone UTF-8 `.srt`.
- **Sync & Anti-Duplication**: Measure actual active voiceover energy windows per scene to derive cue timing; ensure captions carry spoken explanation while diagrams show concise visual labels (no full-sentence overlap).
- **Contrast**: Maintain `>= 4.5:1` contrast for all body/node labels and `>= 3:1` for vector connectors against `#070B14`.

---

## 9. Rendering Pipeline & Quality Control Checklist

1. **Pre-Flight Check**: Confirm Python (`Pillow`, `NumPy`, `Playwright` Chromium), `FFmpeg`/`FFprobe`, and offline TTS (`Piper`) without unapproved external installs. Prefer OSI-approved open-source tooling (note: Remotion is source-available, not OSI open source).
2. **Audio Mix (`48 kHz` Stereo AAC)**: Normalize speech (`-20 to -16 LUFS` target), sidechain-compress background underscore cleanly underneath speech (`mean_volume ~ -21 dB`, `max_volume < -2 dB`, zero clipping).
3. **Final Verification (Mandatory Before Delivery)**:
   - Run `ffprobe` to confirm exact resolution (`1920x1080`), frame rate (`30/1`), frame count (`<= 5400` frames / `<= 180s`), and synchronized video/audio durations.
   - Extract and visually inspect rendered frames from **every scene and sub-clip** (verifying caption legibility, spelling, zero trailing escapes, unobstructed faces, accurate repository behavior, and zero broken layouts).
   - Remove temporary frame/intermediate build directories while retaining editable SVG/HTML/CSS/Python source files, narration script, voiceover WAV, `.srt`, final `.mp4`, and `README.md`.
