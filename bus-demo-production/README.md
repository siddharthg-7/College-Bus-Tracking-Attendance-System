# College Bus Tracking & Attendance Management System — Demo Production

External, non-intrusive product demonstration pipeline producing an **exact 180-second (3:00), 1920×1080 (16:9), 30 FPS H.264/AAC MP4** showcase without modifying any application source code.

## Final Project Structure

```text
bus-demo-production/
├── output/
│   ├── college_bus_tracking_demo.mp4   # Final 180.00s 1080p H.264/AAC video
│   └── college_bus_tracking_demo.srt   # Final synchronized English SRT subtitles
├── captions/
│   ├── build_captions.py               # RMS speech-aligned SRT & ASS caption builder
│   ├── subtitles.srt                   # Master SRT cues
│   └── subtitles.ass                   # Styled 1080p ASS track with restrained fade
├── voiceover/
│   ├── script.txt                      # Exact 180s timed narration script
│   ├── generate_voiceover.py           # Offline Piper TTS voiceover generator
│   ├── segments_meta.json              # Scene timing metadata
│   ├── segments/scene_01.wav..09.wav   # Per-scene narration segments
│   ├── models/                         # Offline Piper en_US-ryan-medium model
│   └── narration.wav                   # Master 180.00s narration track
├── assets/
│   ├── logo/bus_logo.png               # Product emblem
│   ├── backgrounds/slate_gradient_1080p.png
│   └── music/
│       ├── generate_music.py           # Procedural royalty-free underscore generator
│       └── ambient_underscore.wav      # 180.00s stereo background music
├── recordings/
│   ├── scene3_student.webm             # Raw 1080p Student Dashboard capture
│   ├── scene4_driver.webm              # Raw 1080p Driver Dashboard capture
│   ├── scene5_driver_split.webm        # Raw Driver split-screen capture
│   ├── scene5_student_split.webm       # Raw Student split-screen capture
│   ├── scene6_attendance.webm          # Raw 1080p Attendance confirm + auto-lock capture
│   ├── scene7_admin.webm               # Raw 1080p Admin Console capture
│   └── screenshots/                    # Reference verification screenshots
├── gps-simulator/
│   ├── gps_simulator.py                # Playwright browser geolocation route simulator
│   ├── route_config.json               # Route R1 (Patancheru -> VNR VJIET) stop coordinates
│   └── README.md
├── browser-automation/
│   ├── browser_config.py               # Viewports & demo account config
│   └── demo_runner.py                  # Multi-context Playwright recorder
└── editing/
    ├── graphics.py                     # Editorial opening, problem, split, architecture & closing graphics
    └── edit_video.py                   # FFmpeg pipeline compositor, ducked audio & caption burn-in
```

## Regenerating Outputs

```powershell
# 1. Regenerate voiceover (optional) and speech-aligned SRT/ASS captions
.\.venv\Scripts\python.exe .\captions\build_captions.py

# 2. Re-render the final 180.00s 1080p MP4
.\.venv\Scripts\python.exe .\editing\edit_video.py
```
