# Production Notes — College Bus Tracking & Attendance System Film

- **Output Resolution / FPS:** `1920 × 1080` (`16:9`), `30 FPS`, H.264 (`yuv420p`) + AAC (`192 kbps`)
- **Duration:** `144.27s` (`2m 24s`, `4,328` frames) across 8 continuous scenes
- **3D Engine:** Three.js (`r149` UMD) rendered deterministically in Headless Chromium (`SwiftShader` WebGL, `PCFSoftShadowMap`), parallelized across 4 worker processes
- **Authentic Product Footage:**
  - Scene 05 (`71.00s – 89.13s`): Real `StudentDashboard` recording (`scene3_student.webm`)
  - Scene 06 (`89.13s – 108.33s`): Real `Attendance` interaction recording (`scene6_attendance.webm`) paired with the 10-minute `OPEN → LOCKED` SQLite threshold
  - Scene 07 (`108.33s – 127.07s`): Real `AdminDashboard` Fleet Map recording (`scene7_admin.webm`)
- **Audio & Subtitles:**
  - Natural Indian English narration via `edge-tts` (`en-IN-PrabhatNeural`)
  - Custom synthesized cinematic underscore + scene-transition chimes (`numpy` + `wave`)
  - Synchronized captions (`subtitles.srt` and burned-in `Segoe UI` ASS subtitles)
