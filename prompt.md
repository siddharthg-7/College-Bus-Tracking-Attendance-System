# MASTER TASK: COMPLETE THE OFFICIAL IEC41 IDEA SUBMISSION TEMPLATE

Project: DunesDay
Institution: VNR VJIET
Hackathon: 41st IEC Hackathon
Organizer: TEKSHETRA, iFocus Mission
Theme: Own Your Campus — Hack for a Sustainable Future

Your task is to create a complete, professionally designed, editable PowerPoint presentation by filling the official template:

`IEC41_Idea_Submission_Template.pdf`

This is an official hackathon submission. Treat the uploaded PDF as the primary design and structural reference.

This is NOT an ordinary college project PPT.

The final document must look like a carefully prepared professional innovation proposal that can be evaluated by a hackathon jury.

## PHASE 1 — UNDERSTAND THE TEMPLATE

Read every page of the original PDF, including its visual layouts.

The PDF contains 10 pages.

Important:
- Page 1: Cover page.
- Page 2: Instructions only. Do not include this instructional page in the final submission.
- Pages 3–10: Actual submission sections.

Create a final presentation containing:
1. Cover
2. The Problem
3. Goal & Solution
4. Solution Design
5. AI & Technology
6. Benefits & Sustainability Impact
7. Prototype / Proof of Concept
8. Team Video
9. Next Steps

Preserve the official section names and their intended meaning.

Do not omit any mandatory section.

## PHASE 2 — INSPECT ALL PROJECT MATERIALS

Inspect the following before writing:

1. Official IEC41 submission PDF.
2. Existing project repository.
3. Backend implementation.
4. Frontend implementation.
5. Existing architecture documentation.
6. Previous application demonstration video.
7. Existing DunesDay motion explainer and assets.
8. Actual team photograph.
9. Existing project screenshots.
10. Existing README files.

Use the repository as the source of truth for implementation details.

Use the previous demo video and screenshots as evidence of actual functionality.

Do not invent capabilities or claim that unfinished features are implemented.

Do not modify the actual application source code.

## PHASE 3 — TEAM AND PROJECT INFORMATION

Team name: DunesDay

Institution: VNR VJIET

Project title:
College Bus Tracking & Attendance Management System

Team Leader:
G. Siddharth

Team Members:
1. Gampa Sathwik
2. Vikram
3. Blessy Karen
4. Geethika
5. Vidhatri
6. Deeksha

Use the genuine team photograph.

Do not modify faces or generate artificial replacements.

Recommended theme: SMART CAMPUS.

Use this as the proposed selection, but flag it for confirmation before final export if the team has not already selected its official theme.

Registration number:
Do not invent this. Leave a clearly identified placeholder until the actual registration number is supplied.

## PHASE 4 — CONTENT FOR EACH SLIDE

### SLIDE 1 — PROJECT COVER

Follow the official cover-page structure.

Include:
- Own Your Campus.
- Hack for a Sustainable Future.
- 41st IEC Hackathon.
- Recommended theme: Smart Campus.
- Project title.
- VNR VJIET.
- DunesDay.
- All seven member names.
- Registration number placeholder.
- Actual group photograph.

Preserve the official hackathon branding and institutional identity.

Do not recreate or distort official logos.

### SLIDE 2 — THE PROBLEM

Target: 150–200 words.

Explain:

- Dependence on static bus schedules.
- Lack of real-time vehicle visibility.
- Unpredictable arrival times.
- Traffic-related delays.
- Uncertainty at student pickup points.
- Manual attendance limitations.
- Potential proxy or late attendance.
- Lack of centralized fleet monitoring.

Explain who is affected:
- Students.
- Drivers.
- Transport administrators.

IMPORTANT:

Do not invent measured campus statistics, queues, waiting times, breakdown frequencies or survey results.

If actual baseline evidence is unavailable, explicitly describe the observed operational challenge qualitatively rather than fabricating quantitative evidence.

Use a concise, visually strong problem illustration.

### SLIDE 3 — GOAL AND SOLUTION

Target: 300–400 words for the solution section, as suggested by the official template.

Goal:

Improve campus transportation visibility, arrival predictability, attendance accountability and fleet coordination.

Proposed solution:

A unified, role-based College Bus Tracking and Attendance Management System.

Explain how it improves on static schedules and manual attendance workflows.

Cover the three main user roles:

STUDENT:
- View active buses.
- Monitor live bus locations.
- View estimated arrival times.
- Access attendance information.

DRIVER:
- Manage active trips.
- Share live GPS coordinates.
- Manage stop-level attendance workflows.

ADMINISTRATOR:
- Monitor fleet activity.
- View vehicle and trip information.
- Access attendance and operational analytics.

Explain the main workflow:

1. Driver starts a trip and shares GPS location.
2. Backend receives and distributes location updates.
3. Students see updated bus positions and estimated arrivals.
4. Route algorithms calculate travel paths and ETA.
5. Attendance is automatically locked based on the configured ETA threshold.
6. Administrators monitor fleet and attendance information.

Verify every point against the actual implementation.

### SLIDE 4 — SOLUTION DESIGN

This slide is extremely important.

Create an accurate architecture diagram based on the repository.

Use a clean, professional, technically correct system architecture.

Suggested structure:

DRIVER DEVICE
GPS COORDINATES
      ↓
REACT / VITE FRONTEND
      ↓
NODE.JS / EXPRESS BACKEND
      ↓
SOCKET.IO REAL-TIME COMMUNICATION
      ↓
STUDENT DASHBOARD

Supporting components:

- Redis: active location caching.
- SQLite: persistent application data.
- Leaflet: map rendering.
- Dijkstra: shortest-path computation.
- Haversine: geographic distance calculations.
- GPS filtering and smoothing: only where implemented.

Show the three user roles and how data moves through the system.

Include:
- Inputs.
- Processing.
- Outputs.
- Beneficiaries.

Do not draw fictional services or claim that components communicate in ways not supported by the source code.

Use clean vector diagrams rather than screenshots of code.

### SLIDE 5 — AI AND TECHNOLOGY

Follow the four sections in the official template.

A. WHERE DOES AI HELP?

Inspect the repository for genuine AI/ML implementation.

If no standalone AI model exists, say so transparently.

Present existing capabilities as:
- Algorithm-driven route optimization.
- Real-time GPS processing.
- Automated ETA-based attendance workflows.
- Location filtering and smoothing, where verified.

Potential future AI extension:

Historical GPS and trip records could be analyzed to estimate delays under recurring traffic conditions.

Clearly label this as FUTURE SCOPE, not implemented functionality.

Explain that AI is not required for every intelligent software workflow.

B. TOOLS AND TECHNOLOGIES

Verify actual usage before including:

- React.
- Vite.
- Node.js.
- Express.
- Socket.IO.
- Redis.
- SQLite.
- Leaflet.
- Dijkstra's algorithm.
- Haversine distance.
- GPS telemetry.
- Other verified components.

C. DATA AND INPUTS

Explain the actual inputs:

- Driver GPS coordinates.
- Route and stop information.
- Vehicle and trip information.
- Student assignments.
- Attendance records.

Explain where the data originates and how it is stored or processed.

Do not expose real student personal information.

D. FEASIBILITY FOR 5 DECEMBER 2026

Clearly distinguish:
- Already implemented.
- Demonstrable in the existing prototype.
- Planned improvements.
- Future research or AI extensions.

Use repository and previous demo evidence.

Do not claim future features are already working.

### SLIDE 6 — BENEFITS AND SUSTAINABILITY IMPACT

Use the official template's five areas.

ENVIRONMENTAL:
- Potential reduction in unnecessary waiting and avoidable idle time.
- Better coordination of existing transport resources.
- Potential improvements in fleet utilization.

SOCIAL:
- Better student arrival visibility.
- Reduced uncertainty.
- Improved transport communication.
- More accountable attendance.

ECONOMIC / OPERATIONAL:
- Centralized fleet monitoring.
- Better trip visibility.
- Reduced manual attendance effort.
- Improved transport administration.

WHO BENEFITS MOST?

Primary:
Students and drivers.

Secondary:
Transport administrators and the institution.

ONE SUCCESS METRIC:

Recommend a measurable metric such as:

"Median ETA error (minutes), calculated by comparing predicted arrival time against actual arrival time across recorded trips."

Explain how this will be measured.

Do not invent a baseline or claim a percentage improvement without measurements.

Do not fabricate carbon savings, fuel savings or financial benefits.

### SLIDE 7 — PROTOTYPE / PROOF OF CONCEPT

Use authentic screenshots from the existing application.

Recommended visuals:

1. Student dashboard with live map and bus information.
2. Driver dashboard showing trip and GPS functionality.
3. Administrator dashboard showing fleet information.

Choose the clearest screenshots.

Explain:

WHAT DOES IT DEMONSTRATE?
- Working role-based interfaces.
- Live GPS location sharing.
- Real-time location updates.
- Route visualization and ETA functionality.
- Attendance workflow.
- Fleet monitoring.

CURRENT STAGE:

Verify against the actual repository and recorded demo.

If the features are working and demonstrable, identify the project as a WORKING PROTOTYPE.

List unfinished items separately.

Never use fake screenshots or mock interfaces when actual screenshots are available.

### SLIDE 8 — TEAM VIDEO

Follow the exact official requirement.

Include the shareable link to the DunesDay project pitch video.

The video must:
1. Introduce the team and institution.
2. Explain the campus problem.
3. Present the proposed solution.
4. Show where AI/technology fits.
5. Explain benefits and sustainability impact.

Maximum duration: 3 minutes.

If the final video URL is not yet available, leave a clearly marked placeholder.

Do not insert a local computer path.

Include the instruction to make the YouTube video Public/Unlisted or Google Drive link accessible to anyone with the link.

### SLIDE 9 — NEXT STEPS

List practical next steps:

1. Validate ETA accuracy using recorded trips and actual arrival times.
2. Pilot the system on selected campus routes with appropriate authorization.
3. Improve reliability, privacy, security and scalability based on pilot feedback.

WHAT SUPPORT WOULD HELP?

- Transport department coordination.
- Access to authorized route and stop information.
- Pilot deployment opportunity.
- Testing devices and network access.
- Faculty or technical mentorship.

CHALLENGES AND RISKS:

- GPS signal loss or inaccurate location data.
- Mobile network interruptions.
- Student data privacy.
- Device battery consumption.
- Driver adoption.
- Backend availability and security.
- Scaling across additional routes and users.

Include practical mitigation strategies.

Do not claim institutional approval or access to data unless verified.

## PHASE 5 — VISUAL DESIGN

The deck should follow the visual identity of the original IEC41 template.

Preserve:
- Navy institutional header.
- Gold accent elements.
- Light neutral background.
- Professional typography.
- Official footer treatment.
- Consistent slide numbering.
- Clean information hierarchy.

However, improve the visual execution.

Use:
- High-quality diagrams.
- Real product screenshots.
- Clean vector illustrations.
- Professional tables where appropriate.
- Consistent spacing.
- Readable typography.

Avoid:
- Generic AI-generated presentation templates.
- Excessive rounded cards.
- Random gradients.
- Excessive shadows.
- Decorative icons without meaning.
- Fake statistics.
- Dense paragraphs.
- Repeated content.
- Unnecessary animations.

This must look like an innovation proposal prepared by a serious engineering team.

## PHASE 6 — OUTPUT REQUIREMENTS

Create:

1. `DunesDay_IEC41_Idea_Submission.pptx`
2. `DunesDay_IEC41_Idea_Submission.pdf`
3. `content_verification_report.md`

The PowerPoint must be editable.

The PDF must be submission-ready and under 10 MB.

Use the original template's section order.

Do not include the instructional page as a final submission slide.

## PHASE 7 — QUALITY ASSURANCE

Before finalizing:

1. Check all nine submission sections.
2. Check the official word-count guidance.
3. Check every team member's name.
4. Check project and institution names.
5. Verify technical claims against source code.
6. Check architecture diagram accuracy.
7. Verify that AI claims are honest.
8. Verify prototype screenshots.
9. Verify the success metric is measurable.
10. Check spelling and grammar.
11. Check slide alignment and readability.
12. Check PDF export quality.
13. Verify final PDF is below 10 MB.
14. Ensure no placeholder remains except genuinely unavailable information.

FIRST, inspect all project material and produce a content gap report.

Do not invent missing information.

For information that cannot be verified, flag it and ask for confirmation before final export.

Do not modify application code, databases, previous demo videos, or original source material.

The final result must be an accurate, compelling, visually professional and submission-ready IEC41 idea proposal.