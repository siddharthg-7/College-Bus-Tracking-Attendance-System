# External GPS Simulator

Simulates a moving college bus along a predefined VNR VJIET route (`R1: Patancheru to VNR VJIET`) using **Playwright browser geolocation emulation** (`BrowserContext.set_geolocation`).

## Why Browser Geolocation Emulation?
`DriverDashboard.jsx` reads coordinates from the standard browser `navigator.geolocation.watchPosition()` API, applies Kalman filtering, and emits `send-location-batch` over Socket.IO. Using Playwright geolocation emulation drives the **exact production workflow** (Driver Dashboard → Socket.IO → Backend Dijkstra/Haversine ETA & Redis cache → Student Dashboard) without modifying any source code or injecting fake database rows.

## Controls & Usage

```powershell
..\.venv\Scripts\python.exe gps_simulator.py --base-url http://localhost:5000 --speed 27 --interval 1.2
```

Interactive console commands while running:
- `p` — Pause GPS emission
- `r` — Resume GPS emission
- `s` — Restart route from Stop 1
- `q` — Stop simulation

## Output
- Real-time console status tagged `[SIMULATED GPS]`
- Coordinate audit log written to `simulation_log.jsonl`
