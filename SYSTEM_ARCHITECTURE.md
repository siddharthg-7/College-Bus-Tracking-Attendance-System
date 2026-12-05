# College Bus Tracker — System Architecture

## End-to-End Real-Time & AI Trust Architecture

```mermaid
flowchart TB
    subgraph Clients["Client Dashboards (React 18 + Vite)"]
        D["Driver Operations\n(GPS / Route Simulator / Signal-Loss Trigger)"]
        S["Student Mobility\n(Live ETA / Attendance + Location / Crowd GPS)"]
        A["Admin Fleet Console\n(Live Map / Analytics / Trust Flags)"]
    end

    subgraph Realtime["Node.js + Express + Socket.IO (backend/server.js)"]
        API["REST API\n/api/auth, /api/driver, /api/student, /api/admin"]
        WS["Authenticated Socket.IO Hub\n(emitToAuthenticated)"]
        ETA["ETA & Graph Engine\n(Graph.js Dijkstra + Traffic + Haversine)"]
        GEO["Geofencing Engine\n(stopVerification.service.js - 40m)"]
        RES["3-Tier Location Resilience\n(crowdLocation.service.js)"]
        TRUST["AI Attendance Trust Engine\n(attendanceTrust.service.js)"]
    end

    subgraph Storage["Data & Cache Layer"]
        DB[("SQLite WAL\nbus_tracker.db")]
        CACHE[("Redis / Upstash / Memory\n600s Hot Cache")]
    end

    D -- "GPS / HTTP /api/driver/location" --> WS
    D -- "Simulate Signal Loss" --> API
    S -- "POST /api/student/attendance\n(status + GPS)" --> API
    S -- "crowd-location (Tier 2)" --> WS
    A -- "REST + Socket.IO" --> API

    API --> TRUST
    WS --> GEO
    WS --> ETA
    WS --> RES

    TRUST --> DB
    GEO --> DB
    ETA --> DB
    WS --> CACHE

    WS -- "receive-location, eta-update,\nstops-visited, sos-alert" --> Clients
```

---

## Core Subsystems

1. **Multi-Source Location Resilience ("Where Is My Train" Model)**
   - **Tier 1 (`driver_gps`):** Primary driver GPS via Socket.IO (`send-location-batch`) or `POST /api/driver/location`.
   - **Tier 2 (`crowd_gps`):** Activates automatically if Driver GPS is stale (`> 20s`). Collects opt-in student rider pings (`crowd-location`), rejects outliers `> 500m` from route stops, and broadcasts the spatial median.
   - **Tier 3 (`cell_tower` / `schedule_estimate`):** Resolves mapped `cell_towers` (`MCC/MNC/LAC/CellID`) or interpolates along route stops at `30 km/h`, backed by a `localStorage` offline route bundle on `StudentDashboard`.

2. **AI Attendance Trust & Anti-Spoofing (`attendanceTrust.service.js`)**
   - Evaluates every `present` confirmation via a logistic risk model (`0–100` Trust Score) using:
     - **Physical Reachability:** Haversine distance from student to assigned stop vs. live bus `ETA` (`~350 m/min` approach budget).
     - **GPS Spoofing Anomaly:** Flags synthetic zero-variance accuracy (`<= 1.0m` on web).
     - **Behavioral History:** Prior flagged / no-show rate in `attendance_trust_logs`.
   - Verdicts (`verified` / `review` / `flagged`) are logged in `attendance_trust_logs`, flagged to **Admin Analytics** (`trustFlags`), and surfaced per stop on the **Driver Manifest** (`flagged_count`).

3. **Persistence & Real-Time Caching**
   - **SQLite (`WAL` mode, `busy_timeout = 5000`):** `users`, `routes`, `stops`, `buses`, `student_stops`, `attendance`, `trips`, `trip_history`, `stop_visits`, `cell_towers`, `attendance_trust_logs`, `notifications`, `logs`.
   - **Redis / Upstash + Memory Fallback:** Stores `bus_location:<busId>` (`600s` TTL, evicted on trip end).
