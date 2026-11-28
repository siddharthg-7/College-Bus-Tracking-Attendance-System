# College Bus Tracking and Attendance System

[![Status](https://img.shields.io/badge/Status-100%25%20Complete-brightgreen.svg)]()
[![Backend](https://img.shields.io/badge/Backend-Node.js%20%7C%20Express-blue.svg)]()
[![Frontend](https://img.shields.io/badge/Frontend-React%20%7C%20Vite-61dafb.svg)]()
[![Database](https://img.shields.io/badge/Database-SQLite%20%7C%20Redis-003b57.svg)]()
[![Real-time](https://img.shields.io/badge/Real--time-Socket.io-black.svg)]()

A production-grade, real-time bus tracking and attendance management system designed for modern educational institutions. The platform automates attendance using real-time ETA calculations powered by advanced data structures and algorithms.

---

## Product Demo Film & Social Reel

| Format | Duration & Specs | Preview | Files |
| :--- | :--- | :--- | :--- |
| **3D Product Film (`16:9`)** | `2m 24s` · `1920×1080` · 30 FPS | [![Watch 3D Product Film](cinematic-3d-film/final/thumbnail.png)](cinematic-3d-film/final/college-bus-tracking-product-film.mp4) | [MP4](cinematic-3d-film/final/college-bus-tracking-product-film.mp4) · [SRT](cinematic-3d-film/final/subtitles.srt) · [Storyboard](cinematic-3d-film/final/storyboard.md) |
| **A2 Modern Pop Reel (`9:16`)** | `1m 02s` · `1080×1920` · 30 FPS | [![Watch A2 Modern Pop Reel](cinematic-3d-film/a2-modern-pop-reel/thumbnail.png)](cinematic-3d-film/a2-modern-pop-reel/college-bus-tracking-a2-reel.mp4) | [MP4](cinematic-3d-film/a2-modern-pop-reel/college-bus-tracking-a2-reel.mp4) · [SRT](cinematic-3d-film/a2-modern-pop-reel/subtitles.srt) · [Storyboard](cinematic-3d-film/a2-modern-pop-reel/storyboard.md) |

<details>
<summary><strong>Film Chapters (0:00 – 2:24)</strong></summary>

| Time | Chapter | Focus |
| :--- | :--- | :--- |
| `0:00 – 0:15` | **01. Morning Hook** | Commuter waiting at the campus bus stop without arrival certainty |
| `0:15 – 0:34` | **02. Transportation Problems** | Missing live ETA, disconnected trips, and manual paper attendance |
| `0:34 – 0:52` | **03. Product Transformation** | Transition to the connected 3D college-city transit network |
| `0:52 – 1:11` | **04. 3D Bus Journey** | Kalman-filtered GPS telemetry and Dijkstra + Haversine stop ETAs |
| `1:11 – 1:29` | **05. Student Experience** | Live Student Dashboard with Leaflet map and real-time WebSocket updates |
| `1:29 – 1:48` | **06. Smart Attendance** | One-tap boarding confirmation and 10-minute SQLite auto-lock |
| `1:48 – 2:07` | **07. Connected College** | Redis-cached live coordinates and unified Admin Fleet Map |
| `2:07 – 2:24` | **08. Cinematic Closing** | Campus arrival and full-stack architecture summary |

</details>

---

## Features

### Real-Time GPS Tracking
- Live bus location updates via Socket.IO
- Smooth Marker Interpolation (LERP) for fluid vehicle movement
- Directional Bearing Rotation for realistic marker orientation
- Low-latency real-time communication between drivers, students, and admins

### Instant Map Loads
- Redis-powered caching for last known bus locations
- Zero-wait bus visibility upon user login
- High-performance state management for active trips

### ETA-Based Attendance Lock
- Attendance can only be marked if the bus is more than 10 minutes away
- Accurate ETA calculation using Dijkstra's Algorithm and Haversine Distance
- Prevents proxy or late attendance marking

### Role-Based Dashboards
- Student: View bus location, ETA, and mark attendance
- Driver: Share live GPS, manage trip lifecycle, view student list
- Admin: Monitor system, manage routes, buses, and analytics

---

## Data Structures and Algorithms

| Data Structure | Implementation | Purpose |
|---------------|---------------|---------|
| Graph | Adjacency List | Route and stop representation |
| Hash Map | Custom | O(1) lookups for users and sessions |
| Priority Queue | Min Heap | Optimized Dijkstra ETA calculation |
| Queue | FIFO | Notification and event processing |
| Key-Value Store | Redis | Real-time location caching |

### Algorithms Used
- Dijkstra's Algorithm (shortest path calculation)
- Haversine Formula (GPS distance calculation)
- Linear Interpolation (LERP) for smooth movement
- Dynamic attendance locking based on ETA

---

## Technical Stack

| Category | Technology |
|----------|------------|
| Frontend | React.js, Vite, Leaflet, Lucide React |
| Backend | Node.js, Express.js, Socket.IO |
| Database | SQLite (Primary), Redis (Cache) |
| Styling | Tailwind CSS / Vanilla CSS |

---

## Project Structure

.
├── backend/
│   ├── dataStructures/
│   ├── services/
│   ├── routes/
│   ├── database/
│   └── server.js
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── context/
│   │   └── services/
│   └── index.html
└── docs/

---

## Quick Start

For a detailed walkthrough, please see the SETUP_GUIDE.md.

### Environment Setup
1. Install dependencies: `npm install`
2. Initialize Database: `cd backend && npm run init-db && npm run seed`
3. Run Services: `npm run dev` (Backend) and `cd ../frontend && npm run dev` (Frontend)

---

## Demo Credentials

| Role | Username | Password |
|------|----------|----------|
| Admin | admin | password123 |
| Driver | driver1 | password123 |
| Student | student1 | password123 |

---

## Documentation
- ARCHITECTURE.md
- REDIS_SETUP.md
- SETUP_GUIDE.md
- PROJECT_SUMMARY.md

---

Built for college communities.
