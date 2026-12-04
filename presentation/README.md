# College Bus Tracking & Attendance System — Interactive 3D Experience

A standalone, touch-first interactive 3D campus presentation built with **Three.js** and **GSAP**, completely isolated from the production website (`backend/` and `frontend/`).

## Quick Start

```powershell
cd presentation
npm install
npm run dev
```

Open the local URL shown by Vite (default `http://localhost:5176`) and press **`F11`** for fullscreen.

## Touch, Mouse & Keyboard Controls

* **Tap / Click** on **Driver**, **Student**, **Bus**, **Bus Stop**, or **Admin / Campus Gate** to trigger their workflow.
* **Long-press (~500 ms)** on a selected 3D object to pause and inspect it.
* **One-finger drag / Mouse drag:** Orbit camera.
* **Two-finger pinch / Scroll wheel:** Zoom.
* **Keyboard Shortcuts:**
  * `1` Driver workflow · `2` Student boarding workflow · `3` Admin operations · `4` Connected finale / Overview
  * `B` Toggle World ↔ Blueprint mode · `Space` Pause / Resume · `A` Auto-story · `R` Reset · `H` Toggle HUD · `Esc` Return to Overview

## Recommended Live-Demo Sequence (2–3 Minutes)
1. Start at **Overview** (`0`), introduce the campus, bus stop, and entrance gate.
2. Tap **Driver** (`1`): watch the driver walk to the bus, open the door, sit in the cabin, activate the trip, and drive along the route.
3. Tap **Student** (`2`): watch the student check the simulated ETA, see the bus decelerate and stop, watch the door open, and see the student board and sit inside (via cutaway).
4. Tap **Admin / Campus** (`3`): show the elevated campus operations view connecting bus, route, and boarding state.
5. Toggle **Blueprint Mode (`B`)** / **Finale (`4`)** to explain the system architecture while holding the final campus-wide composition.
