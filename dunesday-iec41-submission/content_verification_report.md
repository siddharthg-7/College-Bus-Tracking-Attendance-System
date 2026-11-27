# IEC41 Idea Submission — Content Verification & Gap Report

**Prepared For:** Team DunesDay (VNR VJIET)  
**Registration No.:** `HK41-20261124-0009`  
**Selected Theme:** `Smart Campus` (confirmed)  
**Project Title:** `College Bus Tracking & Attendance Management System`  
**Deliverables Drafted:**
- Editable Deck: `dunesday-iec41-submission/DunesDay_IEC41_Idea_Submission.pptx`
- Draft PDF Export Check: `dunesday-iec41-submission/DunesDay_IEC41_Idea_Submission.pdf`

---

## 1. Template Compliance & Word Count Audit

| Official PDF Page | Submission Slide | Section Title | Status |
| :--- | :--- | :--- | :--- |
| Page 1 | Slide 1 | Project Cover | Preserved logos (`41st IEC / IEI`, `iFocus / TEKSHETRA`), selected theme (`Smart Campus`), registration no., team list & untouched `team_photo.jpg` |
| Page 2 | *(Excluded)* | Instructions Only | Properly omitted from final 9-slide submission per template rule |
| Page 3 | Slide 2 | **1. The Problem** | **~175 words** (target `150–200`); frames proxy risk as potential manual register vulnerability; zero fabricated queues/stats |
| Page 4 | Slide 3 | **2. Your Goal & Solution** | **~335 words** (target `300–400`); covers Student, Driver, Administrator & 6-step implemented workflow |
| Page 5 | Slide 4 | **3. Solution Design** | Clean vector architecture built strictly from verified repo flow (`Driver -> Kalman -> Socket.IO -> Express -> Redis/SQLite -> Dijkstra/Haversine -> AttendanceLock -> Dashboards`) |
| Page 6 | Slide 5 | **4. AI & Technology** | Separates verified deterministic algorithms from proposed Future Scope AI (`trip_history` delay forecasting) |
| Page 7 | Slide 6 | **5. Benefits & Sustainability** | Focuses on waiting/idle coordination without fabricated CO2/fuel claims; **Success Metric = `Median ETA Error (minutes)`** |
| Page 8 | Slide 7 | **6. Prototype / Proof of Concept** | Authentic 1080p screenshots from Student (`9 min` Attendance Locked), Driver (`GPS Active`), Admin (`13 Buses`) |
| Page 9 | Slide 8 | **7. Team Video** | Includes all 5 required coverage items + live shareable link (`2:50 / 170s <= 3 min`) |
| Page 10 | Slide 9 | **8. Next Steps** | Milestones (`Median ETA Error` validation, scoped campus pilot, scale hardening), required support & risk mitigations |

---

## 2. Repository Verification (Every Technical Claim Checked Against Source)

| Claim in Presentation | Repository Source Proof | Verified Result |
| :--- | :--- | :--- |
| Browser GPS Kalman Filtering | `frontend/src/pages/DriverDashboard.jsx` (`lines 147, 393`) + `frontend/src/services/location.service.js` (`EnhancedKalmanFilter`, `isValidGPSUpdate maxSpeed=30 m/s`) | **Verified Active** |
| Real-Time Streaming | `backend/server.js` (`send-location`, `send-location-batch`, `receive-location`, `eta-update`) + Socket.IO client | **Verified Active** |
| Redis Caching | `backend/services/cache.service.js` (`bus_location:${busId}`, `BUS_EXPIRY = 600s`, Upstash REST -> Local Redis -> Memory fallback) | **Verified Active** |
| Shortest-Path ETA & Haversine | `backend/dataStructures/Graph.js` (Adjacency list, binary `MinPriorityQueue` `dijkstra()`, Haversine `R = 6371 km`, `avgSpeed = 30 km/h`) | **Verified Active** |
| Attendance Auto-Lock (`OPEN -> LOCKED`) | `backend/services/attendanceLock.service.js` (`lockThreshold = 10` min, `eta <= 10`, `UPDATE attendance SET is_locked = 1`) + `StudentDashboard.jsx` | **Verified Active** |
| 13 Routes / Buses Fleet Seed | `bus-demo-production/recordings/screenshots/07_admin_fleet_map.png` (`TOTAL BUSES: 13`, `TOTAL STUDENTS: 1300`) | **Verified Active** |
| Standalone AI / ML Models | Repo audit across `backend/` & `frontend/src/` | **None Implemented** (explicitly noted; predictive delay analysis placed in Future Scope only) |

---

## 3. Final Confirmation Status Before Portal Upload

1. **Shareable Video URL (`Slide 1` & `Slide 8`)**: Updated to `https://drive.google.com/file/d/1hWD0KJgMkx3IHlQe28zjXVr9LC6G4nCF/view?usp=sharing` with clickable hyperlinks in both `.pptx` and exported `.pdf`. Please ensure Google Drive sharing remains set to **"Anyone with the link"**.
2. **Registration Number (`Slide 1`)**: `HK41-20261124-0009` — matches confirmed submission ID.
3. **Team Member Names (`Slide 1`)**: `G. Siddharth` (Team Leader), `Gampa Sathwik`, `Vikram`, `Blessy Karen`, `Geethika`, `Vidhatri`, `Deeksha`.
4. **Selected Theme (`Slide 1`)**: `Smart Campus` — confirm this matches your 41iec.org portal dropdown selection.
5. **Upload Constraint (`<= 10 MB`)**: Verified exported `DunesDay_IEC41_Idea_Submission.pdf` is `< 0.5 MB` (video stays hosted externally via the Google Drive link).
