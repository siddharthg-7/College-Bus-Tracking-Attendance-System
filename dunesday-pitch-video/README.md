# Team DunesDay — Competition Pitch Video (`dunesday-pitch-video`)

Standalone competition pitch production folder for **College Bus Tracking & Attendance Management System** (**Team DunesDay, VNR VJIET**), created cleanly alongside the untouched application repository (`backend/`, `frontend/`) and earlier demo archive (`bus-demo-production/`).

## Deliverables (`output/`)

| File | Description |
| :--- | :--- |
| `output/DunesDay_Project_Pitch.mp4` | Final `1920x1080` (16:9), `30 FPS`, `170.00s` (`2:50`) H.264/AAC pitch video with burned-in captions |
| `output/DunesDay_Subtitles.srt` | Clean speech-aligned SubRip subtitle track (`47` cues) |
| `output/DunesDay_Voiceover.wav` | Full offline Piper TTS narration mix (`170.00s`) |
| `output/DunesDay_Narration_Script.txt` | Complete 6-scene pitch script with timestamps |
| `output/README.md` | Deliverable index and verification notes |

## Workspace Structure

```text
dunesday-pitch-video/
  assets/         # Untouched uploaded team_photo.jpg, ambient_underscore.wav, bus_logo.png
  voiceover/      # Narration script, offline Piper TTS generator, per-scene WAVs, master voiceover WAV
  captions/       # Speech-aligned SRT + broadcast ASS caption builder & subtitle files
  project/        # Vector-crisp editorial Pillow motion graphics (graphics.py) & master FFmpeg renderer (render_pitch.py)
  output/         # Final competition deliverables
```

## Timeline (`2:50` / `170.0s`)

1. `0:00 – 0:16` — **Team Introduction**: Team DunesDay (VNR VJIET) with animated pointer callouts to all 7 members (`G. Siddharth` Team Leader; `Gampa Sathwik`, `Vikram`, `Blessy Karen`, `Geethika`, `Vidhatri`, `Deeksha`) on the original group photo.
2. `0:16 – 0:44` — **The Campus Problem**: Blind waits, static schedules, manual/proxy paper logs, and lack of centralized visibility.
3. `0:44 – 1:26` — **Our Proposed Solution (Live Application Proof)**: Authentic 1080p application footage covering Student Dashboard -> Driver Trip & Manifest -> Synchronized Driver/Student Split-Screen -> 10-Minute Proximity Attendance Lock -> Admin Fleet Monitor (`13 Buses`, logs & analytics).
4. `1:26 – 2:04` — **Technology & Honest Algorithmic Engine**: React/Vite + Leaflet, Node/Express + Socket.IO, SQLite + Redis; deterministic Dijkstra routing (`MinPriorityQueue`), Haversine distance, 10-minute attendance lock, LERP smoothing, and Kalman GPS filtering—clearly distinguishing deterministic algorithms from speculative AI/ML claims.
5. `2:04 – 2:34` — **Benefits & Sustainability**: Impact across students, drivers, administrators, and campus fleet efficiency.
6. `2:34 – 2:50` — **Closing**: Team DunesDay · VNR VJIET sign-off.

## Regenerating

Using the existing virtual environment (no extra installs required):

```powershell
& "..\bus-demo-production\.venv\Scripts\python.exe" -u voiceover\generate_voiceover.py
& "..\bus-demo-production\.venv\Scripts\python.exe" -u captions\build_captions.py
& "..\bus-demo-production\.venv\Scripts\python.exe" -u project\render_pitch.py
```
