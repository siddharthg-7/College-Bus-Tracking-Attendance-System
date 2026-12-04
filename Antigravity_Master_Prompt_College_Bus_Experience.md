# Antigravity Master Build Prompt
## Premium Interactive 3D College Bus Tracking & Attendance Experience

> **Instruction for Antigravity:** Treat this document as the authoritative product, visual, interaction, and implementation brief. Read it completely before changing files. Do not start by generating a generic dashboard, slide deck, video, or static mock-up. Build the actual working interactive experience described below.

---

# 1. Your role and objective

Act as a senior creative technologist, real-time 3D interaction designer, Three.js engineer, motion designer, and product storyteller.

Your task is to transform the existing College Bus Tracking & Attendance System presentation prototype into a **premium, tactile, interactive 3D product experience** suitable for a live college hackathon judging presentation.

The result should feel like a carefully art-directed interactive product showcase: a small, believable, beautifully composed campus world in which judges can touch or click real objects and watch meaningful product workflows unfold.

This is **not**:
- a conventional PowerPoint presentation;
- a prerecorded video;
- a static 3D dashboard with floating cards;
- a collection of unrelated animations;
- a generic sci-fi HUD template;
- an AI-generated-looking collage of random 3D assets;
- a fake simulation presented as proof of real backend functionality.

The experience must communicate one coherent system through three connected perspectives:

1. **Driver** — begins a trip, shares location, and moves the bus along a route.
2. **Student** — checks the approaching bus, approaches the stop, boards, and sees the boarding state.
3. **Admin** — monitors fleet activity and the attendance state from a campus operations perspective.

The bus is the visual hero. The campus is the stage. The three human roles are the narrative anchors. Every interaction should help a judge understand how the system works.

## Primary success criterion

A judge should be able to walk up to the screen, tap a person, bus, campus gate, or clearly indicated control, and immediately understand what happened and why it matters.

A meaningful interaction must cause a visible and coherent consequence in the 3D world—not merely change a camera angle or update a decorative label.

---

# 2. Non-negotiable project boundaries

## 2.1 Keep the presentation separate from the real website

The existing College Bus Tracking & Attendance website must not be redesigned, overwritten, or otherwise modified as part of this task.

- Treat the presentation as a separate, standalone experience.
- Create a clearly named presentation folder or a new, isolated project directory in the existing workspace.
- Do not change the production website's routes, components, styles, backend, database, authentication, or deployment configuration.
- Do not rename, delete, or overwrite existing project files.
- Before making changes, inspect the workspace and identify the current presentation prototype and the actual website.
- If the workspace structure is unclear, inspect it first and choose a safe isolated location.
- Keep all new assets, scripts, documentation, and build output inside the presentation project.

The presentation can later be connected to real data if that is explicitly supported and requested. For now, it must run independently.

## 2.2 Inspect and understand the supplied prototype before rebuilding

An existing `index.html` prototype is available. It currently contains:

- a full-screen Three.js canvas;
- a dark cyan holographic visual style;
- a campus-like scene with a grid, star particles, road route, buildings, stop shelter, campus quad, and gate;
- three simple geometric human figures for driver, student, and admin;
- two geometric buses moving along a Catmull-Rom route;
- role-based camera positions;
- HUD cards, mission progress, labels, and telemetry;
- keyboard shortcuts and a basic auto-story mode.

The current prototype is a useful starting reference, but it is not the final product. In particular, the current human figures are primitive geometry, the buses are box-based holograms, and role selection mostly changes camera targets or mission flags. The current scene does not yet provide convincing character animation, door interaction, boarding, entering the driver cabin, sitting, or a meaningful end-to-end workflow.

**Do not mistake the existing prototype's current UI state for completed functionality.**

Inspect the existing file and reuse what is genuinely useful:
- the route concept and scene composition;
- the three-role structure;
- the overall/role camera concept;
- the existing project identity and registration reference, where appropriate;
- the idea of a compact information overlay.

You are free to substantially improve the scene, visual assets, layout, and interaction architecture. Preserve the useful intent, not the prototype's limitations.

## 2.3 Do not invent product capabilities

This is a presentation of a real project. It must remain truthful.

- Do not imply that demo GPS coordinates are live GPS if they are not connected to a real source.
- Do not imply that a demo boarding animation is real attendance verification.
- Do not claim biometric, QR, geofence, face-recognition, or other verification methods unless the actual project implements them.
- Do not show a 10-minute attendance lock as a verified product rule unless that rule is confirmed in the actual application/backend.
- Do not fabricate fleet counts, student counts, trip statistics, accuracy rates, response times, or performance metrics.
- Do not use fake values in a way that could be mistaken for production data.

Where the presentation needs values to make a scene legible, label them as **DEMO**, **SIMULATED**, or **ILLUSTRATIVE**. Prefer a small, unobtrusive but unambiguous demo indicator.

Before writing feature labels, inspect the available project source and distinguish:
1. implemented and verifiable features;
2. features that are only represented by this presentation simulation;
3. planned or unverified features.

If a capability cannot be verified, do not present it as a confirmed feature. Use neutral language or leave it out.

---

# 3. Creative direction: premium, believable, and art-directed

## 3.1 Overall visual concept

Create a **premium miniature campus world** with a cinematic, architectural-visualization quality.

The scene should combine:
- a believable, full-colour, carefully art-directed low-poly / stylized-realistic campus;
- a detailed, recognizable college bus;
- expressive, human-readable characters;
- subtle technical overlays that explain data flow;
- restrained interface panels that support, rather than compete with, the 3D world.

The default world should be full-colour and visually understandable. The holographic/blueprint language should be an accent and a deliberate presentation mode—not the only material applied to every object.

### Visual hierarchy

1. Campus and bus: dominant visual focus.
2. Driver, student, and admin: clear narrative focus.
3. Route, stop, gate, and interactions: immediately readable.
4. HUD and data overlays: secondary, quiet, and informative.
5. Decorative effects: minimal and never allowed to obscure the scene.

## 3.2 Art direction

Aim for the quality of a polished interactive product launch or architectural visualization—not a generic game demo.

Use:
- coherent low-poly or stylized-realistic 3D assets;
- physically plausible proportions;
- intentional lighting and shadows;
- well-composed camera angles;
- clean silhouettes;
- believable materials;
- subtle atmospheric depth;
- refined typography;
- consistent spacing and alignment;
- restrained motion and easing;
- a clear visual hierarchy.

A low-poly style is acceptable and preferred over inconsistent photorealistic assets. The key is consistency and art direction.

### Avoid these visual failures

- primitive stick-figure people;
- box-shaped buses that look like placeholders;
- random assets from unrelated art styles;
- overly glossy plastic materials;
- excessive cyan outlines on every object;
- giant glowing rings under every character;
- floating labels attached to every object at all times;
- excessive bloom, lens flare, particles, scanlines, or glitch effects;
- dozens of tiny unreadable HUD values;
- generic dashboard cards covering the campus;
- random floating icons with no product meaning;
- distorted human anatomy or uncanny asset combinations;
- overuse of gradients and glassmorphism;
- animations that feel like a game menu rather than a product workflow.

**Do not use AI-generated visual assets as a shortcut for core 3D people, buses, or campus architecture.** Prefer coherent, properly licensed 3D assets or carefully modelled geometry. If an asset is unavailable, create a deliberate, consistent low-poly model rather than inserting a visually mismatched placeholder.

## 3.3 Colour system

Use a refined palette based on the current cyan/navy identity, but introduce natural world colours.

Suggested direction:
- deep navy / midnight blue for the environment and interface foundation;
- natural greens for trees and landscaped campus areas;
- warm neutral concrete, stone, and road materials;
- a restrained institutional colour for the bus body;
- cyan for active route, GPS, selection, and data-flow accents;
- warm amber/yellow for student/attention/ETA cues;
- green for healthy/live/confirmed states;
- red only for a genuine warning or lock state.

Do not make everything cyan. Colour should communicate meaning consistently.

## 3.4 Lighting and atmosphere

Build a clear lighting setup:
- soft directional key light;
- subtle ambient fill;
- grounded contact shadows;
- warm or neutral environmental light;
- controlled highlights on the bus;
- restrained atmospheric fog only if it improves depth;
- optional subtle emissive accents for active technical elements.

The scene must remain readable on a normal laptop display in a brightly lit judging environment. Do not make the world so dark that people, bus details, or campus structures disappear.

## 3.5 Typography and UI

Use a modern, highly legible sans-serif typeface. Prefer a consistent family such as Inter, Manrope, or another locally available, reliably loaded font.

UI principles:
- short labels;
- clear hierarchy;
- restrained uppercase micro-labels;
- consistent padding and spacing;
- readable sizes at presentation distance;
- no unnecessary cards;
- no redundant labels;
- no fake numbers;
- no text walls.

Use a cinematic opening title and concise role-specific information. Keep the 3D scene visually dominant.

---

# 4. Experience structure and narrative

The experience should have a deliberate beginning, middle, and end. It must work both as a self-guided touchscreen experience and as a presenter-led demonstration.

## Scene 0 — Opening / establish the world

**Goal:** Make the first few seconds feel premium and intentional.

Sequence:
1. Start on a composed, attractive campus-wide camera angle.
2. Fade in the environment with a subtle lighting reveal.
3. Bring the campus architecture, road, stop, and bus into view in a controlled sequence.
4. Illuminate the bus route from one end to the other.
5. Introduce the product title and a concise subtitle.
6. Reveal three subtle role interaction cues: Driver, Student, Admin.

Possible title:
**College Bus Tracking & Attendance System**

Possible subtitle:
**One connected journey from driver to student to campus operations.**

Do not show a long intro that delays interaction. The opening should be brief and skippable. The judge must be able to interact immediately.

## Scene 1 — Driver activates the trip

**Trigger:** Tap/click the driver character or choose Driver from the role selector.

**Goal:** Show the driver as an actual person performing a meaningful action, then show the bus becoming active.

Required choreography:
1. Smoothly move the camera to a cinematic driver-focused angle.
2. Visually identify the driver with a restrained selection highlight.
3. The driver transitions from their starting position toward the bus.
4. The bus door opens.
5. The driver approaches and enters the driver's cabin.
6. The driver becomes visibly seated in the correct cabin position.
7. The door closes.
8. The dashboard / headlight / trip indicator activates.
9. A subtle GPS beacon or location signal appears.
10. The bus begins moving along the campus route.
11. The route line progressively illuminates or shows a moving location marker.
12. A subtle data-flow cue communicates that the driver's location is being shared with the system.

The animation must have coherent spatial continuity. The character must not teleport into the bus. The bus must not begin driving before the driver has entered and the trip activation sequence has completed.

**Important:** If the chosen bus model has no usable door rig or opening animation, implement a clean door animation with a separate door mesh or pivot. Do not fake the action with a camera cut.

Driver scene UI should show only relevant information, such as:
- Driver
- Trip status: Ready → Starting → Active
- Location sharing: Demo / Simulated unless truly connected
- Route progress: Demo if simulated

Do not claim a real GPS engine or algorithm unless the application source confirms it.

## Scene 2 — Student checks ETA and boards

**Trigger:** Tap/click the student character, bus stop, or choose Student.

**Goal:** Make the student journey visually understandable from waiting to boarding.

Required choreography:
1. Camera transitions to the student and bus-stop area.
2. Student is shown holding or checking a phone.
3. A compact phone UI or floating student panel shows the approaching bus and ETA.
4. The bus visibly approaches the stop along the route.
5. The bus decelerates and stops in a plausible position aligned with the stop.
6. The bus door opens.
7. The student walks toward the entrance.
8. The student boards through the door.
9. The student becomes visibly seated inside the bus, if the interior and camera make this readable.
10. The boarding state updates in the student UI.
11. The bus door closes.
12. The scene provides a short, clear confirmation of the resulting state.

The boarding sequence must be spatially believable. Do not teleport the student through the bus body. Do not let the bus depart while the student is halfway through the door.

If the interior cannot be shown from the main camera, use a deliberate brief cutaway or a transparent/sectioned demonstration view. Keep the bus body intact in the default view. Do not make the entire bus permanently transparent.

Possible status progression:
- Waiting at stop
- Bus approaching
- Arrived
- Boarding
- Boarded

All values and state transitions must be labelled as simulated unless driven by a verified real backend event.

### Attendance integrity

Do not represent the visual boarding event as proof of real attendance verification. The interface may say **Boarding demo completed** or **Demo attendance state: Boarded** if no real attendance event is connected.

Only show an attendance lock or countdown if the actual application has that rule and it has been verified. Otherwise, omit the lock or label it clearly as an illustrative workflow.

## Scene 3 — Admin monitors the fleet

**Trigger:** Tap/click the admin character, campus gate, operations building, or choose Admin.

**Goal:** Explain how the admin perspective connects the driver, bus, route, and student state.

Required choreography:
1. Camera moves to a wide, elevated operations view.
2. Admin character is visible at or near the campus operations location.
3. The campus route and buses are visible in a clean composition.
4. The selected bus is highlighted.
5. A restrained operations panel appears, anchored to the screen rather than floating randomly in world space.
6. Show only verified product concepts, for example:
   - bus / route identity if available;
   - current trip state;
   - location state (simulated if demo);
   - student boarding state (simulated if demo);
   - a clear distinction between live and demo data.
7. Show a subtle connection between the bus, student, and admin view using a route line, signal pulse, or data packet.
8. If the actual application supports attendance locking, demonstrate its real state and behavior. Otherwise, do not claim that it does.

The admin view must feel like an operations overview, not a generic analytics dashboard. The 3D campus remains the primary visual.

## Scene 4 — Connected system / final reveal

**Goal:** Bring the three roles together into one clear system story.

Sequence:
1. Camera pulls back to a composed campus-wide shot.
2. Driver, student, bus, stop, and admin are visually connected through the route.
3. Show the flow of information in a restrained way:
   - driver / trip activity;
   - bus location and route;
   - student ETA / boarding state;
   - admin monitoring.
4. Transition the visual treatment into a technical blueprint mode.
5. Keep the full-colour scene visible beneath the technical overlay, rather than replacing the world with unreadable wireframes.
6. Finish with a concise statement:

**ONE CAMPUS. THREE ROLES. ONE CONNECTED TRANSIT SYSTEM.**

The final state should hold long enough for a presenter to explain the architecture or answer questions. Provide a clear reset/replay control.

---

# 5. 3D world and asset requirements

## 5.1 Campus environment

Create a coherent, compact campus environment that reads as a real place.

Include:
- campus entrance/gate;
- a recognizable main academic building;
- internal road and route;
- bus stop/shelter;
- landscaped areas and a few trees;
- pedestrian paths;
- a small number of secondary campus details that improve scale and believability.

Avoid filling the scene with generic skyscrapers or unrelated city blocks. The setting is a college campus, not a futuristic city.

Architecture should be clean and stylized, with consistent scale and material treatment. Use a limited number of high-quality elements rather than many low-quality props.

## 5.2 Hero bus

The bus must be substantially more detailed than the current box-based prototype.

Requirements:
- recognizable college/school bus silhouette;
- correct vehicle proportions;
- front windshield and side windows;
- visible wheels and wheel wells;
- front lights;
- mirrors if practical;
- clear door location;
- visible interior seats if the camera needs to show boarding;
- a clean, coherent paint scheme;
- optional understated project/college branding only if accurate and approved.

The bus should be the most visually polished object in the scene.

Do not add fake text, garbled lettering, random logos, or fabricated institution branding. If no official logo or livery asset is available, use a clean unbranded bus design.

### Bus animation requirements

- wheels rotate in relation to travel speed;
- vehicle follows the route smoothly;
- bus orientation follows the route tangent;
- acceleration and deceleration are eased;
- the bus stops at the correct stop location;
- door opens and closes through a real pivot/animation;
- headlights and trip state activate at the correct moment;
- bus does not clip through road, buildings, people, or stop geometry.

## 5.3 Human characters

Use consistent, stylized-realistic human characters—not primitive cylinders and spheres.

Characters must have:
- coherent proportions;
- recognizable clothing silhouettes;
- clear head, torso, arms, and legs;
- natural colours;
- readable posture;
- consistent scale relative to the bus and buildings.

Role differentiation:
- Driver: professional driver appearance, clear association with the bus.
- Student: student appearance, backpack and/or phone as appropriate.
- Admin: professional campus operations appearance.

Do not rely on colour alone to distinguish roles. Use clothing, posture, location, and role labels.

### Character animation

At minimum, support:
- idle/standing;
- walk;
- enter/board transition;
- seated pose;
- driver seated pose;
- phone-checking pose for the student.

Use animation clips from a compatible rigged character asset where available. If the asset pack does not contain a required animation, create a restrained procedural animation or a clean custom transition. Avoid robotic limb movement.

Use AnimationMixer for imported clips where appropriate. Blend between animations rather than abruptly switching poses. Ensure foot placement and character orientation are plausible.

## 5.4 Asset sourcing and licensing

Prefer free, properly licensed assets with clear provenance.

Potential sources to evaluate:
- Quaternius Public Transport Pack for bus models;
- Quaternius character packs and animation libraries;
- Kenney assets for supporting props;
- Poly Pizza for suitable low-poly assets;
- Mixamo only if required animations are unavailable elsewhere.

Important:
- Verify the licence for each downloaded asset.
- Verify that the exact model includes the required rig, clips, and file format.
- Do not assume that a pack contains a specific door, walk, sit, or enter animation.
- Quaternius packs may provide FBX/OBJ/Blender formats rather than GLB; if needed, convert the chosen asset to GLB using Blender.
- Mixamo is not open source. Use it only if its current terms permit this use and document the source.
- Keep a simple `ASSET_CREDITS.md` with asset name, source, author if stated, licence, and any conversion performed.

Do not download dozens of assets just because they are available. Select a small, consistent set and art-direct them together.

---

# 6. Blueprint / full-colour visual mode

Provide a deliberate toggle between:

1. **World mode** — full-colour campus and bus with natural materials.
2. **Blueprint mode** — the same scene gains a restrained technical treatment.

Blueprint mode may use:
- cyan edge outlines;
- subtle wireframe overlays;
- route geometry;
- selected technical annotations;
- restrained grid accents;
- data-flow paths.

The world must remain recognizable and legible. Do not turn every object into a dense wireframe that destroys its shape.

The transition should be smooth and intentional:
- material blend or overlay fade;
- route illumination;
- selected edges appear;
- UI labels transition to technical labels.

This is a presentation mode, not a different unrelated scene. Maintain the same object positions and camera context.

---

# 7. Touch-first interaction design

This will be demonstrated on a touch-enabled laptop or touchscreen. Touch must be treated as a first-class input method, not an afterthought.

## 7.1 Object selection

Use Three.js `Raycaster` with normalized pointer coordinates to detect taps/clicks on selectable objects.

Selectable targets:
- driver;
- student;
- admin;
- hero bus;
- bus stop;
- campus gate / operations building.

Requirements:
- create explicit semantic interaction targets, even if the visible model has many child meshes;
- ensure taps on a character's body or nearby selection target activate the intended role;
- avoid requiring pixel-perfect tapping;
- provide a visible selection state;
- provide a small contextual hint when an object is interactable;
- do not make decorative background objects steal pointer events.

Use native Pointer Events (`pointerdown`, `pointermove`, `pointerup`, `pointercancel`) as the default. Avoid unnecessary input libraries.

## 7.2 Gesture model

Implement and test the following:

- **Tap/click:** select or activate an object.
- **Long-press (approximately 500 ms) on a selected object:** pause/inspect that object or its current animation.
- **Drag with one pointer:** orbit/rotate the camera when not dragging a UI element.
- **Pinch with two pointers:** zoom.
- **Two-finger drag:** pan, if practical and stable.
- **Dedicated pause button:** pause/resume the full experience.
- **Reset button:** return to the opening campus composition.

Do not use “hold anywhere to freeze” as the primary pause behavior. It conflicts with tap, drag, and pinch gestures and will cause accidental pauses.

Implement gesture thresholds so that:
- a tap does not become a drag;
- a long-press does not accidentally activate the object twice;
- touch gestures do not scroll the page;
- UI controls do not also trigger 3D picking;
- pointer cancellation is handled safely.

## 7.3 Desktop support

Also support:
- mouse click;
- mouse drag to orbit;
- scroll wheel to zoom;
- keyboard shortcuts for presenter convenience.

Suggested shortcuts:
- `1` Driver
- `2` Student
- `3` Admin
- `4` Overall
- `B` Blueprint toggle
- `Space` Pause / resume
- `R` Reset
- `A` Auto presentation
- `H` HUD toggle
- `Esc` Return to overview / close contextual panel

Keyboard shortcuts must not interfere with typing in UI fields.

## 7.4 Interaction feedback

Every selectable item should provide:
- subtle hover feedback on desktop;
- tap feedback on touch;
- selection outline or restrained glow;
- a brief contextual label;
- a clear active state;
- a smooth camera transition.

Do not use loud click sounds or excessive visual flashes. Optional sound should be muted by default and user-controllable.

---

# 8. Camera direction and cinematic movement

Camera work is essential to the experience.

Use deliberate, composed camera positions:
- campus overview;
- driver and bus side/front three-quarter view;
- student and bus-stop view;
- bus boarding cutaway;
- admin operations overview;
- final connected-system overview.

Requirements:
- smooth easing between camera positions;
- no sudden teleporting;
- avoid clipping through buildings or the bus;
- keep the subject in frame;
- preserve useful spatial context;
- avoid excessive camera shake;
- avoid constant movement when the user is trying to inspect something.

Use a small number of high-quality camera moves rather than many random camera modes.

A cinematic camera transition should feel purposeful:
1. identify the selected subject;
2. move to the target angle;
3. settle;
4. allow the workflow animation to play;
5. return to overview when requested.

The presenter must be able to interrupt auto-story and manually inspect any role.

---

# 9. Motion design and choreography

Use a real animation/timeline approach. GSAP is a suitable option for choreographed transitions and UI motion. Use Three.js AnimationMixer for rigged character clips. Do not add multiple animation libraries without a clear reason.

Motion principles:
- smooth ease-in/ease-out;
- realistic acceleration and deceleration;
- no abrupt position jumps;
- no simultaneous unrelated motion;
- clear anticipation and completion;
- meaningful pauses at important moments;
- motion should communicate cause and effect.

Examples:
- driver reaches the bus before the door opens;
- door opens before the driver enters;
- driver is seated before the trip activates;
- bus reaches the stop before student boarding starts;
- student reaches the entrance before the boarding state updates;
- admin overview appears after the system has a meaningful state to monitor.

Use a central sequence/state controller so that the animation cannot enter contradictory states.

---

# 10. Technical architecture

Use a maintainable implementation. Do not put the entire application into one giant inline script.

## 10.1 Preferred foundation

Use Three.js as the real-time 3D foundation.

Recommended capabilities:
- `THREE.Raycaster` for object picking;
- `GLTFLoader` for GLB assets;
- `AnimationMixer` for character animation;
- `Clock` / delta-time-based updates;
- `Group` and pivot objects for doors, wheels, and character hierarchy;
- `BufferGeometry` and instancing where appropriate;
- a controlled render loop;
- responsive renderer and camera sizing.

Use GSAP for choreography if useful. Use Theatre.js only if it materially improves the workflow and does not create unnecessary complexity. Theatre.js is not required. Rive is optional for small interface animations, not the core 3D scene.

Do not introduce React solely for the sake of using a gesture library. If the existing project is plain HTML/JavaScript, a well-structured Three.js implementation with native Pointer Events is acceptable.

## 10.2 Suggested file structure

Adapt this to the workspace, but keep responsibilities separated. For example:

```text
presentation/
├── index.html
├── package.json
├── README.md
├── ASSET_CREDITS.md
├── src/
│   ├── main.js
│   ├── app/
│   │   ├── Experience.js
│   │   ├── SceneManager.js
│   │   ├── CameraController.js
│   │   ├── InteractionManager.js
│   │   ├── InputManager.js
│   │   ├── PresentationController.js
│   │   └── StateMachine.js
│   ├── world/
│   │   ├── Campus.js
│   │   ├── RoadRoute.js
│   │   ├── BusStop.js
│   │   └── Lighting.js
│   ├── entities/
│   │   ├── Bus.js
│   │   ├── Character.js
│   │   ├── Driver.js
│   │   ├── Student.js
│   │   └── Admin.js
│   ├── sequences/
│   │   ├── DriverSequence.js
│   │   ├── StudentSequence.js
│   │   ├── AdminSequence.js
│   │   └── FinaleSequence.js
│   ├── ui/
│   │   ├── HUD.js
│   │   ├── RolePanel.js
│   │   └── Controls.js
│   └── styles/
│       └── main.css
├── public/
│   ├── models/
│   ├── textures/
│   └── audio/
└── docs/
    └── IMPLEMENTATION_NOTES.md
```

This is a suggested structure, not a mandate to over-engineer. Keep the code modular, understandable, and proportionate to the project.

## 10.3 State machine

Create explicit states for the experience and each workflow.

Example presentation states:
- `INTRO`
- `OVERVIEW`
- `DRIVER_SEQUENCE`
- `STUDENT_SEQUENCE`
- `ADMIN_OVERVIEW`
- `FINALE`
- `PAUSED`

Example bus states:
- `IDLE`
- `DOOR_OPENING`
- `DRIVER_ENTERING`
- `DRIVER_SEATED`
- `TRIP_STARTING`
- `MOVING`
- `APPROACHING_STOP`
- `STOPPED`
- `STUDENT_BOARDING`
- `DOOR_CLOSING`

The exact state model may be refined, but transitions must be explicit and valid. Prevent impossible transitions and repeated triggers.

## 10.4 Asset loading

- Load GLB assets asynchronously.
- Show a polished loading screen/progress state.
- Handle missing or failed assets gracefully.
- Do not leave a blank screen if one model fails.
- Use sensible texture sizes and compression where practical.
- Avoid loading huge models that degrade performance.
- Preload assets required for the first interaction.
- Keep the experience functional offline after local assets are present, if practical.

## 10.5 Performance

Target a smooth experience on a modern student laptop.

- Cap device pixel ratio sensibly.
- Avoid excessive draw calls and high-poly assets.
- Use instancing for repeated small props where useful.
- Dispose of unused geometries, materials, and textures.
- Avoid unnecessary allocations in the render loop.
- Use delta time rather than fixed per-frame movement.
- Avoid unbounded particle systems.
- Keep shadows and post-processing controlled.
- Test at the actual presentation resolution.
- Ensure the browser does not become unresponsive during sequences.

Do not sacrifice visual quality blindly for performance; profile and optimize the real bottlenecks.

---

# 11. UI layout

The interface should be minimal and presentation-grade.

## Opening state
- product title;
- one-line description;
- subtle “Tap a role or object to explore” instruction;
- compact role selector;
- unobtrusive demo-data indicator.

## During a role sequence
Show only the selected role's relevant information. Use a compact contextual panel that does not cover the main subject.

Examples:
- Driver: trip state and route activity.
- Student: ETA and boarding state.
- Admin: fleet/route state and student boarding status.

## Persistent controls
Keep a compact, unobtrusive control area:
- Overview
- Driver
- Student
- Admin
- Blueprint
- Pause
- Reset

Auto-story may be available, but it must not dominate the interface.

## Responsive behavior
- On wide screens, keep panels to the edges and the world central.
- On smaller screens, stack or collapse panels without obscuring the 3D scene.
- Touch targets should be comfortably sized.
- Text must remain readable.
- Avoid hover-only instructions.

Do not show every metric all the time. Do not retain the current prototype's large mission card and telemetry panel unchanged if they obstruct the world.

---

# 12. Demo mode, real data, and truthful labels

The presentation must have a clean boundary between visual simulation and actual application data.

Implement a simple data adapter or configuration layer that makes the data source explicit.

For example:
- `DEMO_MODE = true` by default;
- simulated route position and ETA are clearly marked;
- simulated boarding state is clearly marked;
- no attendance write is sent to the production backend;
- no production credentials or secrets are embedded in the presentation.

If a real API is already available and explicitly safe to use, do not assume it. Inspect the code and configuration first. Never create fake endpoints or pretend an integration exists.

A future real-data integration should be isolated behind a small adapter so the 3D scene does not depend directly on backend implementation details.

Do not write to a real attendance database during a judge demonstration unless explicitly authorized and implemented with safeguards.

---

# 13. Audio

Audio is optional. Visual storytelling is the priority.

If sound is implemented:
- keep it subtle;
- default to muted;
- provide a visible mute/unmute control;
- use only properly licensed audio;
- avoid repetitive sci-fi beeps;
- do not make essential information dependent on sound.

A quiet door sound, engine start, or soft transition cue may improve immersion, but only if it feels polished and does not distract.

---

# 14. Accessibility and live-demo reliability

- Ensure sufficient contrast.
- Keep labels readable.
- Do not communicate state by colour alone.
- Provide keyboard alternatives for touch interactions.
- Make all key workflows manually triggerable.
- Add a reset that reliably returns the experience to a known state.
- Add a pause that freezes all choreography and simulation consistently.
- Handle window resize and orientation changes.
- Handle repeated taps without duplicating animations.
- Prevent controls from becoming stuck after a cancelled pointer event.
- Ensure the app can recover from a failed asset load.
- Avoid dependence on internet connectivity after assets and libraries are available locally.

The presentation must be robust under live judging conditions.

---

# 15. Implementation sequence

Do not attempt to polish every detail before the core world works. Build in controlled milestones, but continue through all milestones without stopping at a plan or mock-up.

## Milestone 1 — Audit and project isolation
- Inspect workspace.
- Identify actual website versus presentation files.
- Create isolated presentation project.
- Document existing prototype features and limitations.
- Confirm the app can run locally.

## Milestone 2 — Art-directed campus and hero bus
- Build/import campus environment.
- Add road and route.
- Add detailed bus.
- Establish lighting, materials, and camera composition.
- Ensure correct scale and visual hierarchy.

## Milestone 3 — Characters and rigs
- Add driver, student, and admin characters.
- Confirm scale and placement.
- Load and test idle/walk/sit animations.
- Confirm no missing assets or broken rigs.

## Milestone 4 — Driver workflow
- Driver walks to bus.
- Door opens.
- Driver enters and sits.
- Door closes.
- Trip activates.
- Bus starts route movement.

## Milestone 5 — Student workflow
- Student checks ETA.
- Bus approaches and stops.
- Door opens.
- Student boards.
- Student becomes seated/boarding state updates.
- Door closes.

## Milestone 6 — Admin workflow
- Admin-focused camera.
- Fleet overview.
- Clear connection between bus, route, and student state.
- Only truthful, supported product information.

## Milestone 7 — Touch and camera controls
- Raycaster object selection.
- Pointer Events.
- Tap/long-press/drag/pinch.
- Pause and reset.
- Keyboard and mouse fallback.

## Milestone 8 — Blueprint transition and finale
- Full-colour/blueprint toggle.
- Connected system reveal.
- Final title and hold state.

## Milestone 9 — Polish and verification
- Timing and camera polish.
- Lighting and composition review.
- Responsive and touch testing.
- Performance testing.
- Verify all state transitions.
- Remove placeholder labels and unfinished elements.
- Verify that the production website remains untouched.

Do not stop after producing a plan. Implement the working experience.

---

# 16. Acceptance criteria — the definition of done

The work is not complete until all of the following are true.

## Visual quality
- [ ] The scene looks like a coherent, premium campus visualization.
- [ ] The bus is detailed and visually recognizable.
- [ ] Characters are proper rigged/stylized human models, not primitive stick figures.
- [ ] Lighting, materials, scale, and composition are consistent.
- [ ] The 3D world is the visual focus.
- [ ] HUD elements are restrained and readable.
- [ ] There are no obvious AI-slop visual artifacts or mismatched assets.

## Driver sequence
- [ ] Tapping the driver triggers the driver workflow.
- [ ] Camera moves smoothly to the driver/bus.
- [ ] Driver walks to the bus.
- [ ] Door opens.
- [ ] Driver enters and sits in the cabin.
- [ ] Door closes.
- [ ] Trip state activates.
- [ ] Bus moves smoothly along the route.
- [ ] Route/GPS visual feedback is understandable.

## Student sequence
- [ ] Tapping the student triggers the student workflow.
- [ ] Student checks the ETA.
- [ ] Bus approaches and stops.
- [ ] Door opens.
- [ ] Student walks to and boards the bus.
- [ ] Student is visibly seated or shown in a deliberate cutaway.
- [ ] Boarding state updates only after the boarding sequence completes.
- [ ] Door closes before the bus departs.

## Admin sequence
- [ ] Tapping admin or the campus operations target opens the admin view.
- [ ] Camera composition clearly shows the relevant campus/bus context.
- [ ] Bus, route, and student states are connected visually.
- [ ] The UI distinguishes demo data from real data.
- [ ] No unsupported feature claims are displayed.

## Interaction
- [ ] Touch tap selection works.
- [ ] Mouse click selection works.
- [ ] Long-press pause/inspect works without interfering with taps.
- [ ] Drag orbit works.
- [ ] Pinch zoom works.
- [ ] Two-finger pan works if implemented.
- [ ] Pause/resume works consistently.
- [ ] Reset returns to a known initial state.
- [ ] Keyboard shortcuts work.
- [ ] UI interactions do not accidentally trigger 3D object selection.

## Reliability
- [ ] No console errors during the full demo.
- [ ] No missing asset requests.
- [ ] No broken animation clips.
- [ ] No characters or buses teleport unexpectedly.
- [ ] No impossible workflow state transitions.
- [ ] The experience remains responsive.
- [ ] The actual website has not been modified.

## Delivery
- [ ] A clear README explains how to run the presentation.
- [ ] Asset credits and licences are documented.
- [ ] Demo/simulated data is clearly labelled.
- [ ] The final project folder is clean and self-contained.
- [ ] A short presenter guide explains the recommended live-demo sequence.

---

# 17. Final verification procedure

Before declaring completion, run the experience and test it as a judge would.

1. Open the presentation from a clean start.
2. Confirm the opening scene loads without errors.
3. Tap the driver and watch the entire sequence without skipping.
4. Reset.
5. Tap the student and watch the entire sequence.
6. Reset.
7. Tap the admin and inspect the fleet view.
8. Toggle blueprint mode on and off.
9. Pause and resume during an animation.
10. Test long-press, drag, pinch, and reset on a touchscreen or touch-emulation setup.
11. Test mouse and keyboard controls.
12. Resize the browser.
13. Confirm that no fake values are represented as live product data.
14. Inspect the production website's changed-file status and confirm it has not been modified.

Fix defects discovered during this procedure. Do not merely report them.

---

# 18. How to work

Follow these working rules:

1. **Inspect first.** Understand the existing workspace and prototype before editing.
2. **Protect the website.** The presentation is isolated.
3. **Prioritize the visual world.** Do not begin by building more dashboard cards.
4. **Use real assets and coherent art direction.** Avoid random AI-looking output.
5. **Make interactions consequential.** Tapping a person must trigger a real workflow.
6. **Preserve spatial continuity.** People and buses must move through the world believably.
7. **Keep claims truthful.** Label simulated states and do not invent capabilities.
8. **Build the actual product experience.** Do not stop at a proposal, storyboard, or static mock-up.
9. **Test before finishing.** Verify the complete experience and fix issues.
10. **Report honestly.** At the end, state what is implemented, what is simulated, what remains incomplete, and how to run it.

If an asset or technical feature is not available, make the best coherent alternative and explain the trade-off. Do not silently substitute a low-quality placeholder.

If a detail is ambiguous, inspect the repository and use evidence from the code. Do not invent product behavior. Ask a question only if a genuinely blocking decision cannot be resolved from the workspace.

---

# 19. Final creative north star

Build a **playable, interactive miniature version of the college transportation ecosystem**.

The judge should not feel that they are looking at a dashboard with a 3D background. They should feel that they are exploring a real, carefully designed campus system.

The driver should visibly start the journey.  
The bus should visibly travel.  
The student should visibly board.  
The admin should visibly understand the system state.  
The world should make the relationship between these actions obvious.

The experience should be memorable because of its clarity, art direction, choreography, and interaction—not because it contains the maximum number of effects.

**Premium does not mean more glow, more cards, more particles, or more animation. Premium means restraint, consistency, believable detail, excellent timing, and purposeful interaction.**

Build it to that standard.
