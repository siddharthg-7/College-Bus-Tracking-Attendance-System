# Team DunesDay — Motion Graphics Explainer (`dunesday-motion-explainer`)

Code-driven motion graphics product explainer for **College Bus Tracking & Attendance Management System** (**Team DunesDay, VNR VJIET**), produced using editable HTML5/CSS/SVG motion scenes driven deterministically in headless Chromium (`Playwright`) at `1920x1080`, `30 FPS`, paired with genuine application footage and offline `Piper TTS`.

## Deliverables (`output/`)

| File | Description |
| :--- | :--- |
| `output/DunesDay_Motion_Explainer.mp4` | Final `1920x1080` (16:9), `30 FPS`, `170.00s` (`2:50`) H.264/AAC explainer video |
| `output/DunesDay_Subtitles.srt` | Clean speech-aligned SubRip subtitle track (`40` cues) |
| `output/DunesDay_Voiceover.wav` | Full offline Piper TTS narration (`170.00s`) |
| `output/DunesDay_Narration_Script.txt` | Complete 6-scene script |
| `output/README.md` | Deliverable index |

## Directory Layout

```text
dunesday-motion-explainer/
  scenes/      # Editable HTML5 + CSS + SVG scenes driven by window.setTime(t)
  assets/      # Untouched team_photo.jpg, bus_logo.png, ambient_underscore.wav
  voiceover/   # Narration script, Piper generator, per-scene WAVs, master voiceover
  captions/    # Speech-aligned SRT + ASS caption builder and subtitle tracks
  project/     # Deterministic Chromium-to-FFmpeg pipeline (render_explainer.py)
  output/      # Final deliverable files
```

## Regenerating

```powershell
$py = "..\bus-demo-production\.venv\Scripts\python.exe"
& $py -u voiceover\generate_voiceover.py
& $py -u captions\build_captions.py
& $py -u project\render_explainer.py
```
