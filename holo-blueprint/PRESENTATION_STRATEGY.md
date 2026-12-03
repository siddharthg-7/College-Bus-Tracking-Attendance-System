# Winning Hackathon Presentation Strategy — Team DunesDay (41st IEC)

- **Registration No.:** `HK41-20261124-0009`
- **Theme:** Smart Campus
- **Venue:** Chanakya Seminar Complex, ESCI, Gachibowli (Reporting: 9:00 AM Sharp, Formal Attire)
- **Visual Preview:** See [preview_blueprint.png](preview_blueprint.png) (live interactive app: [index.html](index.html))

---

## 1. Chrome Tab Setup (Pre-Opened Before Going on Stage)
1. **Tab 1 (`F11` Fullscreen):** `holo-blueprint/index.html` — Iron-Man 3D Holographic Blueprint
2. **Tab 2:** `DriverDashboard` (logged in as `driver1`, ready to start trip)
3. **Tab 3:** `StudentDashboard` (logged in as `student1`, Chandanagar stop + Leaflet map)
4. **Tab 4:** `AdminDashboard` (logged in as `admin`, Live Multi-Bus Fleet Map)

---

## 2. Three-Minute Stage Flow
| Time | Active View | Spoken Pitch & Action |
| :--- | :--- | :--- |
| **0:00 – 0:25** | **A3 Poster + Tab 1** | **Hook:** *"Every morning, students wait at bus stops guessing where the bus is, while manual rosters invite proxy attendance."* |
| **0:25 – 0:55** | **Tab 1 (3D Blueprint)** | Press **`E`** (Explode) → **`P`** (Telemetry Pulse) → **`L`** (10-Min Lock): *"Driver GPS passes through Kalman+IMU filtering, streams over Socket.IO, computes Dijkstra ETAs, caches in Redis, and auto-locks attendance at 10 minutes."* |
| **0:55 – 1:45** | **Tab 2 + Tab 3 (Live App)** | Click **Start Trip** on Driver Console → show live moving bus, stop ETA, and attendance confirmation/lock on Student Dashboard *(optional QR code on poster for judges' phones)*. |
| **1:45 – 2:15** | **Tab 4 (Admin)** | Show all active buses on the **Admin Fleet Map** backed by Redis caching (`600s` TTL). |
| **2:15 – 2:45** | **Honest Tech & Metric** | Clarify deterministic algorithms today + planned ML delay prediction from historical logs. Target metric: **Median ETA Error ≤ 2 minutes**. |
| **2:45 – 3:00** | **Close** | *"College Bus Tracking & Attendance Management System — Team DunesDay, VNR VJIET."* Return to **Tab 1** for Q&A. |

---

## 3. Seven-Member Team Role Split
* **Lead Presenter (G. Siddharth):** Narrative, live demo walkthrough, closing.
* **Demo Co-Pilot (1 member):** Drives laptop tabs and triggers `E` / `P` / `L` cues on Tab 1.
* **Poster & QR Leads (2 members):** Present the A3 printed poster during table judging and manage mobile hotspot backup.
* **Technical Q&A Specialists (3 members):** Own (1) Kalman + Dijkstra routing, (2) Socket.IO + Redis 600s cache, and (3) SQLite 10-minute `is_locked = 1` enforcement.
