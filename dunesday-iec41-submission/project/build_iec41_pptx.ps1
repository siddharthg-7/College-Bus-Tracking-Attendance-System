param(
    [string]$VideoLink = "https://drive.google.com/file/d/1hWD0KJgMkx3IHlQe28zjXVr9LC6G4nCF/view?usp=sharing",
    [string]$OutputDir = "c:\project-self-1\real-time-bustracker\dunesday-iec41-submission"
)

$ErrorActionPreference = "Stop"
$AssetsDir = Join-Path $OutputDir "assets"
$PreviewDir = Join-Path $OutputDir "_preview"
New-Item -ItemType Directory -Force -Path $PreviewDir | Out-Null

$PptxPath = Join-Path $OutputDir "DunesDay_IEC41_Idea_Submission.pptx"
$PdfPath  = Join-Path $OutputDir "DunesDay_IEC41_Idea_Submission.pdf"

function RGB($r, $g, $b) { return [int]($r + ($g * 256) + ($b * 65536)) }

$C_NAVY    = RGB 22 36 71
$C_GOLD    = RGB 168 124 45
$C_SAND    = RGB 244 239 230
$C_BG      = RGB 248 250 252
$C_WHITE   = RGB 255 255 255
$C_BORDER  = RGB 214 222 234
$C_DARK    = RGB 15 23 42
$C_BODY    = RGB 51 65 85
$C_MUTED   = RGB 100 116 139
$C_BLUE    = RGB 29 78 216
$C_BLUE_BG = RGB 239 246 255
$C_EMERALD = RGB 5 150 105
$C_EM_BG   = RGB 236 253 245
$C_ROSE    = RGB 190 18 60
$C_ROSE_BG = RGB 255 241 242

function Set-NoLine($shape) { $shape.Line.Visible = 0 }

function Add-Rect($slide, [single]$x, [single]$y, [single]$w, [single]$h, $fillColor, $borderColor = $null, $rounded = $false) {
    $type = if ($rounded) { 5 } else { 1 } # msoShapeRoundedRectangle=5, msoShapeRectangle=1
    $s = $slide.Shapes.AddShape($type, $x, $y, $w, $h)
    $s.Fill.Visible = -1
    $s.Fill.Solid()
    $s.Fill.ForeColor.RGB = $fillColor
    if ($null -ne $borderColor) {
        $s.Line.Visible = -1
        $s.Line.ForeColor.RGB = $borderColor
        $s.Line.Weight = [single]1
    } else {
        $s.Line.Visible = 0
    }
    if ($rounded) { try { $s.Adjustments.Item(1) = [single]0.03 } catch {} }
    return $s
}

function Add-Text($slide, [single]$x, [single]$y, [single]$w, [single]$h, $text, [single]$size = 11, $color = $C_BODY, $bold = $false, $italic = $false, $align = 1, $font = "Segoe UI") {
    $tb = $slide.Shapes.AddTextbox(1, $x, $y, $w, $h)
    $tf = $tb.TextFrame2
    $tf.WordWrap = -1
    $tf.MarginLeft = [single]2; $tf.MarginRight = [single]2; $tf.MarginTop = [single]1; $tf.MarginBottom = [single]1
    $tr = $tf.TextRange
    $tr.Text = $text
    $tr.Font.Name = $font
    $tr.Font.Size = [single]$size
    $tr.Font.Fill.Solid()
    $tr.Font.Fill.ForeColor.RGB = $color
    $tr.Font.Bold = if ($bold) { -1 } else { 0 }
    $tr.Font.Italic = if ($italic) { -1 } else { 0 }
    $tr.ParagraphFormat.Alignment = $align # 1=Left, 2=Center, 3=Right
    return $tb
}

function Add-CardHeader($slide, [single]$x, [single]$y, [single]$w, [single]$h, $heading, $bodyText, $headColor = $C_NAVY, [single]$bodySize = 10, $fill = $C_WHITE, $border = $C_BORDER) {
    $card = Add-Rect $slide $x $y $w $h $fill $border $true
    $null = Add-Text $slide ($x + 12) ($y + 8) ($w - 24) 16 $heading ([single]9.5) $headColor $true
    $tb = $slide.Shapes.AddTextbox(1, [single]($x + 12), [single]($y + 26), [single]($w - 24), [single]($h - 32))
    $tf = $tb.TextFrame2
    $tf.WordWrap = -1
    $tf.MarginLeft = [single]0; $tf.MarginRight = [single]0; $tf.MarginTop = [single]0; $tf.MarginBottom = [single]0
    $tr = $tf.TextRange
    $tr.Text = $bodyText
    $tr.Font.Name = "Segoe UI"
    $tr.Font.Size = [single]$bodySize
    $tr.Font.Fill.Solid()
    $tr.Font.Fill.ForeColor.RGB = $C_BODY
    $tr.ParagraphFormat.SpaceAfter = [single]3
    return $card
}

function Add-Arrow($slide, [single]$x1, [single]$y1, [single]$x2, [single]$y2, $color = $C_BLUE, [single]$weight = 1.75) {
    $conn = $slide.Shapes.AddConnector(1, $x1, $y1, $x2, $y2)
    $conn.Line.ForeColor.RGB = $color
    $conn.Line.Weight = [single]$weight
    $conn.Line.EndArrowheadStyle = 2
    return $conn
}

function Add-TemplateFrame($slide, $kicker, $title, $pageNum) {
    # Background canvas + Top Navy bar + Left Gold bar + Footer
    $null = Add-Rect $slide 0 0 960 540 $C_BG $null $false
    $null = Add-Rect $slide 0 0 960 6 $C_NAVY $null $false
    $null = Add-Rect $slide 0 0 9 540 $C_GOLD $null $false
    $null = Add-Text $slide 30 14 700 15 $kicker 9 $C_GOLD $true
    $null = Add-Text $slide 30 30 900 30 $title 20 $C_NAVY $true
    $null = Add-Rect $slide 30 512 900 1 $C_GOLD $null $false
    $null = Add-Text $slide 30 516 620 18 "OWN YOUR CAMPUS  ·  41st IEC Hackathon  ·  TEKSHETRA, iFocus Mission" 8.5 $C_MUTED $false
    $null = Add-Text $slide 840 516 90 18 "$pageNum / 9" 8.5 $C_BODY $true $false 3
    $null = Add-Rect $slide 0 534 960 6 $C_NAVY $null $false
}

$ppt = New-Object -ComObject PowerPoint.Application
try {
    $pres = $ppt.Presentations.Add(0) # msoFalse = build silently
    $pres.PageSetup.SlideWidth = 960
    $pres.PageSetup.SlideHeight = 540

    # =========================================================================
    # SLIDE 1 - PROJECT COVER (Original PDF Page 1)
    # =========================================================================
    $s1 = $pres.Slides.Add(1, 12) # ppLayoutBlank
    $null = Add-Rect $s1 0 0 960 540 $C_BG $null $false
    $null = Add-Rect $s1 0 0 960 8 $C_NAVY $null $false
    $null = Add-Rect $s1 0 532 960 8 $C_GOLD $null $false

    $null = $s1.Shapes.AddPicture((Join-Path $AssetsDir "logo_iec_left.png"), 0, -1, 16, 14, 162, 54)
    $null = $s1.Shapes.AddPicture((Join-Path $AssetsDir "logo_ifocus_right.png"), 0, -1, 832, 14, 112, 54)

    $null = Add-Text $s1 210 12 540 30 "OWN YOUR CAMPUS" 26 $C_NAVY $true $false 2
    $null = Add-Text $s1 210 42 540 18 "Hack for a Sustainable Future" 12.5 $C_GOLD $false $true 2
    $null = Add-Rect $s1 290 64 380 20 (RGB 230 236 245) $null $true
    $null = Add-Text $s1 290 66 380 16 "Overarching Theme: AI for Sustainable Development" 9.5 $C_NAVY $true $false 2
    $null = Add-Text $s1 200 88 560 16 "41st IEC Hackathon  ·  Organized by TEKSHETRA, iFocus Mission  ·  Idea Submission" 9 $C_BODY $false $false 2

    # Metadata Grid
    $null = Add-Rect $s1 34 114 438 58 $C_WHITE $C_BORDER $true
    $null = Add-Text $s1 46 121 414 15 "THEME  (SELECTED THEME)" 9 $C_NAVY $true
    $null = Add-Text $s1 46 138 414 28 "Selected: SMART CAMPUS`nOptions: Green Campus  ·  [Smart Campus]  ·  Secure  ·  Healthy  ·  Innovative  ·  Incubation" 9 $C_BODY $false

    $null = Add-CardHeader $s1 488 114 438 58 "PROJECT TITLE" "College Bus Tracking & Attendance Management System" $C_NAVY 13
    $null = Add-CardHeader $s1 34 180 438 64 "COLLEGE / INSTITUTION" "VNR VJIET (VNR Vignana Jyothi Institute of Engineering & Technology)" $C_NAVY 10.5
    $null = Add-CardHeader $s1 488 180 438 64 "TEAM NAME & MEMBERS  -  TEAM DUNESDAY" "Team Leader: G. Siddharth`nMembers: Gampa Sathwik, Vikram, Blessy Karen, Geethika, Vidhatri, Deeksha" $C_NAVY 9.5

    $null = Add-CardHeader $s1 34 250 438 58 "REGISTRATION NO." "HK41-20261124-0009" $C_NAVY 13
    $null = Add-Rect $s1 488 250 438 58 $C_SAND $C_GOLD $true
    $null = Add-Text $s1 500 256 414 14 "HOW TO SUBMIT  &  PITCH VIDEO LINK" 9 $C_GOLD $true
    $null = Add-Text $s1 500 271 414 15 "Submit PPTX/PDF (<= 10 MB) at https://41iec.org/hackathon" 8.5 $C_BODY $false
    $tbS1Vid = Add-Text $s1 500 286 414 20 "Video: $VideoLink" 8 $C_BLUE $true
    if ($VideoLink -match "^https?://") { try { $tbS1Vid.TextFrame.TextRange.ActionSettings.Item(1).Hyperlink.Address = $VideoLink } catch {} }

    # Group Photo Card
    $null = Add-Rect $s1 34 316 892 190 $C_WHITE $C_BORDER $true
    $null = Add-Text $s1 48 323 400 16 "GROUP PHOTO  ·  TEAM DUNESDAY (VNR VJIET)" 9.5 $C_GOLD $true
    $null = $s1.Shapes.AddPicture((Join-Path $AssetsDir "team_photo.jpg"), 0, -1, 372, 338, 218, 164)
    $null = Add-Text $s1 48 356 290 120 "VNR VJIET Student Innovation Team`nLeader: G. Siddharth`nTeam: Gampa Sathwik, Vikram, Blessy Karen, Geethika, Vidhatri, Deeksha" 9.5 $C_BODY $false
    $null = Add-Text $s1 620 356 290 120 "Theme Alignment: Smart Campus`nFocus: Live campus transit visibility, route-aware ETA estimation, and proximity-locked attendance accountability." 9.5 $C_BODY $false

    $null = Add-Rect $s1 34 510 892 1 $C_GOLD $null $false
    $null = Add-Text $s1 34 514 620 16 "OWN YOUR CAMPUS  ·  41st IEC Hackathon  ·  TEKSHETRA, iFocus Mission" 8.5 $C_MUTED $false
    $null = Add-Text $s1 836 514 90 16 "1 / 9" 8.5 $C_BODY $true $false 3

    # =========================================================================
    # SLIDE 2 - 1. THE PROBLEM (Original Page 3) ~175 words
    # =========================================================================
    $s2 = $pres.Slides.Add(2, 12)
    Add-TemplateFrame $s2 "1.  THE PROBLEM" "What is happening on your campus?" 2
    $null = Add-Rect $s2 30 66 900 22 $C_SAND $null $true
    $null = Add-Text $s2 42 69 876 16 "Campus Baseline (~175 words): Qualitative operational challenge observed without inventing unverified metrics." 9 $C_BODY $false $true

    $probIdentified = "Daily campus bus commuting depends on static timetables and disconnected manual attendance registers. Because buses travel along urban and highway corridors without live GPS sharing to students, traffic congestion breaks fixed arrival assumptions and leaves riders unsure when their bus will arrive at pickup points.`n`nMeanwhile, paper attendance registers cannot verify whether a bus was near a stop when an entry was recorded, leaving manual processes potentially vulnerable to proxy or delayed logging. With trip status, boarding counts, and fleet visibility separated across routes, operations stay reactive."
    $null = Add-CardHeader $s2 30 96 528 206 "WHAT PROBLEM HAVE YOU IDENTIFIED?  (QUALITATIVE BASELINE)" $probIdentified $C_NAVY 10

    # Right Visual: Problem Flow Diagram (editable vector shapes)
    $null = Add-Rect $s2 572 96 358 206 $C_WHITE $C_BORDER $true
    $null = Add-Text $s2 584 104 334 16 "OPERATIONAL DISCONNECT ILLUSTRATION" 9.5 $C_GOLD $true
    $null = Add-CardHeader $s2 590 126 146 54 "1. Static Schedule" "Fixed times break under urban traffic" $C_NAVY 8.5 $C_BG $C_BORDER
    $null = Add-CardHeader $s2 768 126 146 54 "2. Unseen Location" "Students wait without live ETA feedback" $C_ROSE 8.5 $C_ROSE_BG $C_ROSE
    $null = Add-Arrow $s2 736 153 768 153 $C_ROSE
    $null = Add-CardHeader $s2 590 212 146 70 "3. Manual Register" "Unlinked to proximity; potential proxy risk" $C_ROSE 8.5 $C_ROSE_BG $C_ROSE
    $null = Add-CardHeader $s2 768 212 146 70 "4. Blind Oversight" "Admins lack single live fleet console" $C_NAVY 8.5 $C_BG $C_BORDER
    $null = Add-Arrow $s2 736 247 768 247 $C_MUTED

    $whoAffected = "• Students: Wait at pickup stops without real-time visibility, risking missed mornings or long uncertainty when traffic delays buses.`n• Drivers: Begin trips without reliable pre-stop boarding headcounts or integrated digital delay and SOS alerts.`n• Transport Administrators: Lack a centralized live dashboard across routes to monitor active trips, attendance logs, and delays.`n`nIf nothing changes: Daily commuting stays unpredictable, attendance records retain vulnerability to manual discrepancies, and incident coordination remains slow."
    $null = Add-CardHeader $s2 30 312 900 192 "WHO IS AFFECTED AND WHY DOES IT MATTER?  (STUDENTS  ·  DRIVERS  ·  ADMINISTRATORS)" $whoAffected $C_NAVY 10.5

    # =========================================================================
    # SLIDE 3 - 2. GOAL & SOLUTION (Original Page 4) ~335 words
    # =========================================================================
    $s3 = $pres.Slides.Add(3, 12)
    Add-TemplateFrame $s3 "2.  YOUR GOAL & SOLUTION" "What change do you want to create?" 3
    $null = Add-Rect $s3 30 66 900 22 $C_SAND $null $true
    $null = Add-Text $s3 42 69 876 16 "Solution Scope (~335 words): Real-time visibility, deterministic ETA routing, and proximity-locked attendance." 9 $C_BODY $false $true

    $goalTxt = "Unify students, drivers, and campus transport administrators on a single real-time platform so pickup arrivals become transparent, drivers know expected headcounts before reaching stops, and attendance integrity is enforced automatically without manual paper delays.`n`nSuccess on campus means accurate live bus visibility on every active route, verifiable attendance rules, and centralized operational monitoring."
    $null = Add-CardHeader $s3 30 96 364 198 "WHAT IS YOUR GOAL?" $goalTxt $C_NAVY 9.5

    $solTxt = "A unified, role-based College Bus Tracking and Attendance Management System connecting Student, Driver, and Administrator web interfaces over live WebSockets. Unlike static schedules and paper registers, drivers stream Kalman-filtered GPS telemetry, riders inspect dynamic ETAs on interactive Leaflet maps, and stop attendance automatically locks 10 minutes before bus arrival.`n• Student: Track active buses, inspect dynamic ETA, and confirm Present/Absent status.`n• Driver: Start/end trips, share GPS coordinates, monitor stop manifests, report delays/SOS.`n• Administrator: Monitor 13 seeded buses centrally, audit logs, and inspect attendance analytics."
    $null = Add-CardHeader $s3 406 96 524 198 "YOUR PROPOSED SOLUTION  &  ADVANTAGES" $solTxt $C_NAVY 9.5

    # Bottom Card: 6-step workflow with visual step tiles
    $null = Add-Rect $s3 30 302 900 202 $C_WHITE $C_BORDER $true
    $null = Add-Text $s3 42 310 600 16 "HOW WILL IT WORK?  (END-TO-END WORKFLOW)" 9.5 $C_NAVY $true
    $steps = @(
        @("1. Start Trip & GPS", "Driver starts trip; client validates <= 30 m/s speed & applies EnhancedKalmanFilter."),
        @("2. Realtime Relay", "Socket.IO sends batches to Express; SQLite logs history & Redis caches live coordinates."),
        @("3. Graph ETA Engine", "Directed Graph runs Dijkstra (MinPriorityQueue) + Haversine at 30 km/h baseline."),
        @("4. Live Map Render", "Students view moving bus markers (smooth LERP) and dynamic stop ETAs on Leaflet."),
        @("5. 10-Min Auto-Lock", "Attendance is OPEN when ETA > 10 min; AttendanceLockService locks stop once ETA <= 10."),
        @("6. Fleet Oversight", "Administrators track all buses on Live Fleet Monitor with system logs & analytics.")
    )
    for ($i = 0; $i -lt 6; $i++) {
        $col = $i % 3
        $row = [math]::Floor($i / 3)
        $bx = 44 + ($col * 294)
        $by = 334 + ($row * 82)
        $null = Add-CardHeader $s3 $bx $by 278 72 $steps[$i][0] $steps[$i][1] $C_BLUE 8.5 $C_BG $C_BORDER
        if ($col -lt 2) { $null = Add-Arrow $s3 ($bx + 278) ($by + 36) ($bx + 294) ($by + 36) $C_BLUE 1.5 }
    }

    # =========================================================================
    # SLIDE 4 - 3. SOLUTION DESIGN (Original Page 5)
    # =========================================================================
    $s4 = $pres.Slides.Add(4, 12)
    Add-TemplateFrame $s4 "3.  SOLUTION DESIGN" "Show the main parts of your idea and how they connect" 4
    $null = Add-Rect $s4 30 68 900 434 $C_WHITE $C_BORDER $true
    $null = Add-Text $s4 44 76 870 18 "VERIFIED SYSTEM ARCHITECTURE  ·  USERS  ->  INPUTS  ->  PROCESSING  ->  OUTPUTS  ->  BENEFICIARIES" 9.5 $C_GOLD $true

    # Column 1: Users & Inputs
    $null = Add-CardHeader $s4 44 102 204 114 "1A. DRIVER CLIENT (INPUTS)" "• geolocation.watchPosition()`n• Speed gate (<= 30 m/s)`n• EnhancedKalmanFilter.filterWithIMU()`n• Trip, Delay & SOS triggers" $C_BLUE 9 $C_BLUE_BG $C_BLUE
    $null = Add-CardHeader $s4 44 226 204 100 "1B. STUDENT & ADMIN INPUTS" "• Present / Absent confirmation`n• Preferred stop selection`n• Admin fleet & log queries`n• JWT role-authenticated sessions" $C_NAVY 9 $C_BG $C_BORDER

    # Column 2: Frontend & Backend Gateway
    $null = Add-CardHeader $s4 276 102 214 224 "2. REAL-TIME TRANSPORT & API" "React 18 + Vite + Leaflet UI`n↕ HTTP (Axios) & WebSockets`n`nNode.js + Express + Socket.IO`n• send-location / batch`n• Cache write + DB update`n• Emits receive-location & eta-update to connected dashboards" $C_NAVY 9 $C_WHITE $C_NAVY

    # Column 3: Processing & Storage
    $null = Add-CardHeader $s4 514 102 202 106 "3A. GRAPH & ETA ENGINE" "• Route Graph (Graph.js)`n• Dijkstra + MinPriorityQueue`n• Haversine km distance`n• 30 km/h speed ETA estimate" $C_EMERALD 9 $C_EM_BG $C_EMERALD
    $null = Add-CardHeader $s4 514 218 202 108 "3B. CACHE, LOCK & STORAGE" "• Redis Cache: bus_location:{id} (600s TTL; local/Upstash/mem)`n• AttendanceLockService (<=10m)`n• SQLite DB persistence" $C_GOLD 8.5 $C_SAND $C_GOLD

    # Column 4: Outputs & Beneficiaries
    $null = Add-CardHeader $s4 738 102 176 224 "4. OUTPUTS & IMPACT" "STUDENTS`nLive Leaflet map, dynamic stop ETA, Open/Locked attendance.`n`nDRIVERS`nStop-wise present/absent manifest & alerts.`n`nADMINISTRATORS`n13-bus fleet map, audit logs & analytics." $C_EMERALD 8.5 $C_EM_BG $C_EMERALD

    # Connectors across columns
    $null = Add-Arrow $s4 248 158 276 158 $C_BLUE
    $null = Add-Arrow $s4 248 276 276 276 $C_NAVY
    $null = Add-Arrow $s4 490 155 514 155 $C_EMERALD
    $null = Add-Arrow $s4 490 270 514 270 $C_GOLD
    $null = Add-Arrow $s4 716 155 738 155 $C_EMERALD
    $null = Add-Arrow $s4 716 270 738 270 $C_EMERALD

    # Bottom architectural guarantee note
    $null = Add-Rect $s4 44 342 870 144 $C_BG $C_BORDER $true
    $null = Add-Text $s4 58 350 842 16 "CODEBASE-VERIFIED DATA FLOW SUMMARY" 9.5 $C_NAVY $true
    $null = Add-Text $s4 58 370 842 108 "1. Driver location updates pass Kalman smoothing on the frontend before Socket.IO batch emission (send-location-batch).`n2. Express stores latest coordinates in SQLite (buses, trip_history) and Redis (CacheService, 10-minute expiry for fast initial load).`n3. AttendanceLockService evaluates stop ETAs on weighted route graphs (Dijkstra + Haversine) and freezes stop records (is_locked = 1) once ETA <= 10 min.`n4. Students and Admins receive real-time push events without manual polling; AdminAnalytics & Logs provide centralized fleet inspection." 9.5 $C_BODY $false

    # =========================================================================
    # SLIDE 5 - 4. AI & TECHNOLOGY (Original Page 6)
    # =========================================================================
    $s5 = $pres.Slides.Add(5, 12)
    Add-TemplateFrame $s5 "4.  AI & TECHNOLOGY" "Honest AI Positioning & Technical Stack" 5
    $null = Add-Rect $s5 30 66 900 22 $C_SAND $null $true
    $null = Add-Text $s5 42 69 876 16 "Transparent Engineering: Deterministic algorithms run the live system today; predictive AI is clearly labeled as Future Scope." 9 $C_BODY $false $true

    $aiHelp = "IMPLEMENTED TODAY (ALGORITHMIC — NOT AI):`n• EnhancedKalmanFilter for GPS signal noise reduction`n• Graph + Dijkstra (MinPriorityQueue) + Haversine ETA routing`n• Deterministic 10-minute threshold lock (AttendanceLockService)`nNo standalone ML/neural models exist in the current repository.`n`nFUTURE SCOPE (POTENTIAL AI EXTENSION):`nHistorical trip_history GPS logs could train traffic-delay prediction models for recurring rush-hour bottlenecks."
    $null = Add-CardHeader $s5 30 96 442 200 "WHERE DOES AI HELP?  (IMPLEMENTED vs FUTURE SCOPE)" $aiHelp $C_NAVY 9

    $techTools = "• Frontend UI: React 18, Vite, Leaflet, LERP marker interpolation, Axios, Socket.IO Client`n• Backend & Real-Time: Node.js, Express, Socket.IO rooms, JWT Auth`n• Caching & Database: SQLite (persistent trips, stops, attendance) + Redis (CacheService with Upstash REST, local Redis & in-memory fallback)`n• Routing & Math: Weighted adjacency-list Graph, MinPriorityQueue Dijkstra, Haversine distance, 40m geofence helper"
    $null = Add-CardHeader $s5 488 96 442 200 "TOOLS / TECHNOLOGIES USED  (VERIFIED IN REPO)" $techTools $C_BLUE 9

    $dataInputs = "• Driver GPS Coordinates: browser Geolocation latitude, longitude & speed -> validated (<= 30 m/s), smoothed & pushed to backend.`n• Route & Stop Data: 13 seeded campus routes, ordered stops, and inter-stop km weights stored in SQLite.`n• Attendance & Trips: Student stop selection, Present/Absent confirmations, trip_history breadcrumbs, and admin logs (JWT role-scoped; zero personal student data exposed)."
    $null = Add-CardHeader $s5 30 306 442 198 "WHAT DATA OR INPUT DOES IT USE?" $dataInputs $C_NAVY 9

    $feasibility = "WORKING & DEMONSTRABLE TODAY:`n• Student, Driver & Admin dashboards verified in full demo recordings`n• Live Socket.IO + Redis telemetry pipeline`n• Shortest-path ETA + OPEN -> LOCKED 10-min attendance gate`n• Breakdown/delay/SOS incident workflows`n`nPLANNED FOR 5 DEC 2026 & PILOT:`n• Calibrate predicted ETA against logged arrival timestamps (Median ETA Error)`n• Mobile field testing & future ML delay-forecasting research"
    $null = Add-CardHeader $s5 488 306 442 198 "FEASIBILITY FOR 5 DECEMBER 2026" $feasibility $C_EMERALD 9

    # =========================================================================
    # SLIDE 6 - 5. BENEFITS & SUSTAINABILITY IMPACT (Original Page 7)
    # =========================================================================
    $s6 = $pres.Slides.Add(6, 12)
    Add-TemplateFrame $s6 "5.  BENEFITS & SUSTAINABILITY IMPACT" "Who benefits, and how could the campus improve?" 6

    $envTxt = "• Potential reduction in unnecessary student roadside waiting and avoidable bus idling through timely departure and arrival visibility.`n• Better coordination of existing 13 campus bus routes and seat/stop planning.`n• Note: No unverified fuel-saving or CO2 percentages are claimed without field measurement."
    $socTxt = "• Higher morning predictability and peace of mind for commuting students.`n• Clearer real-time communication during traffic delays, breakdowns, or SOS alerts.`n• Fair, accountable digital attendance workflows replacing ambiguous paper logs."
    $ecoTxt = "• Centralized live monitoring of all fleet trips, delays, and daily attendance from one admin portal.`n• Reduced manual attendance reconciliation work for drivers and staff.`n• Audit logs and route distribution analytics supporting operational decisions."

    $null = Add-CardHeader $s6 30 74 288 212 "ENVIRONMENTAL BENEFITS" $envTxt $C_EMERALD 9.5
    $null = Add-CardHeader $s6 336 74 288 212 "SOCIAL BENEFITS" $socTxt $C_BLUE 9.5
    $null = Add-CardHeader $s6 642 74 288 212 "ECONOMIC / OPERATIONAL" $ecoTxt $C_NAVY 9.5

    $whoMost = "PRIMARY BENEFICIARIES:`n• Campus commuting students (daily stop arrival clarity & boarding confirmation)`n• Campus bus drivers (advance stop headcounts & streamlined trip telemetry)`n`nSECONDARY BENEFICIARIES:`n• Transport coordinators & college administration (centralized multi-route visibility, incident logging, attendance auditability)"
    $null = Add-CardHeader $s6 30 298 438 172 "WHO BENEFITS MOST?" $whoMost $C_NAVY 9.5

    $metricTxt = "METRIC:  Median ETA Error (minutes)`nFormula: median(|Predicted Arrival Time - Actual Stop Arrival Timestamp|)`n`nHow Measured: Compare logged eta-update timestamps against actual stop arrival timestamps across recorded pilot trips in SQLite trip_history & bus_logs — giving the jury an empirical accuracy benchmark."
    $null = Add-CardHeader $s6 484 298 446 172 "ONE MEASURABLE SUCCESS METRIC" $metricTxt $C_GOLD 9.5 $C_SAND $C_GOLD

    $null = Add-Rect $s6 30 478 900 24 $C_BG $C_BORDER $true
    $null = Add-Text $s6 42 482 876 16 "All sustainability benefits are framed qualitatively as operational coordination outcomes alongside one directly measurable ETA metric." 9 $C_MUTED $false $true

    # =========================================================================
    # SLIDE 7 - 6. PROTOTYPE / PROOF OF CONCEPT (Original Page 8)
    # =========================================================================
    $s7 = $pres.Slides.Add(7, 12)
    Add-TemplateFrame $s7 "6.  PROTOTYPE / PROOF OF CONCEPT" "Working Application Screens & Demonstrated Capabilities" 7

    $shots = @(
        @("screen_student.png", "1. STUDENT DASHBOARD  ·  9 MIN ETA & LOCKED"),
        @("screen_driver.png",  "2. DRIVER DASHBOARD  ·  GPS ACTIVE & ROUTE"),
        @("screen_admin.png",   "3. ADMIN DASHBOARD  ·  13-BUS FLEET MONITOR")
    )
    for ($i = 0; $i -lt 3; $i++) {
        $sx = 30 + ($i * 304)
        $null = Add-Rect $s7 $sx 72 292 214 $C_WHITE $C_BORDER $true
        $null = Add-Text $s7 ($sx + 10) 78 272 16 $shots[$i][1] 8.5 $C_NAVY $true
        $null = $s7.Shapes.AddPicture((Join-Path $AssetsDir $shots[$i][0]), 0, -1, ($sx + 10), 98, 272, 153)
        $subCap = switch ($i) {
            0 { "Displays live Leaflet map, 9 min arrival, Present status & disabled buttons once locked." }
            1 { "Shows active GPS streaming, live speed indicator, SOS trigger & stop route map." }
            2 { "Monitors 13 active buses, 1300 seeded students, fleet status table & analytics tabs." }
        }
        $null = Add-Text $s7 ($sx + 10) 254 272 28 $subCap 8 $C_MUTED $false
    }

    $demoList = "• End-to-end authenticated Student, Driver & Admin web dashboards (React + Express)`n• Live browser GPS capture smoothed via EnhancedKalmanFilter and streamed over Socket.IO`n• Real-time Leaflet map updates & dynamic stop ETA using Dijkstra + Haversine`n• Verified OPEN -> LOCKED attendance state flip inside 10-minute proximity window`n• Admin fleet monitoring, delay/breakdown notifications, logs & analytics"
    $null = Add-CardHeader $s7 30 296 442 208 "WHAT DOES IT DEMONSTRATE TODAY?" $demoList $C_NAVY 9.5

    $stageList = "CURRENT STAGE:   WORKING PROTOTYPE`n(All core features built and recorded end-to-end against seeded SQLite 13-route dataset)`n`nWHAT STILL NEEDS FIELD VALIDATION:`n• Live campus road telemetry trials across real VNR VJIET morning runs`n• Measuring baseline Median ETA Error (minutes) across multiple GPS devices`n• Faculty/transport approval prior to production deployment"
    $null = Add-CardHeader $s7 488 296 442 208 "CURRENT STAGE  &  NEXT MILESTONE" $stageList $C_EMERALD 9.5 $C_EM_BG $C_EMERALD

    # =========================================================================
    # SLIDE 8 - 7. TEAM VIDEO (Original Page 9)
    # =========================================================================
    $s8 = $pres.Slides.Add(8, 12)
    Add-TemplateFrame $s8 "7.  TEAM VIDEO" "2–3 Minute Explainer Video Checklist & Shareable Link" 8

    $vidItems = @(
        "Introduce Team DunesDay (G. Siddharth & 6 members) and VNR VJIET with untouched team photo",
        "Explain the daily campus transit problem using animated corridor & register risk motion graphics",
        "Present the 3-role solution with genuine Student, Driver & Admin live application recordings",
        "Explain GPS Kalman filtering, Redis 600s caching, Dijkstra + Haversine & 10-min lock honestly",
        "Summarize stakeholder benefits, fleet coordination impact, and clear institutional sign-off"
    )
    for ($i = 0; $i -lt 5; $i++) {
        $vy = 82 + ($i * 70)
        $cCol = if ($i % 2 -eq 0) { $C_NAVY } else { $C_GOLD }
        $badge = Add-Rect $s8 34 ($vy + 8) 34 34 $cCol $null $true
        $null = Add-Text $s8 34 ($vy + 14) 34 22 "$($i + 1)" 13 $C_WHITE $true $false 2
        $null = Add-Rect $s8 82 $vy 474 52 $C_WHITE $C_BORDER $true
        $null = Add-Text $s8 96 ($vy + 12) 448 30 $vidItems[$i] 10.5 $C_DARK $false
    }

    # Right Navy Shareable Video Link Hero Box
    $null = Add-Rect $s8 578 82 352 356 $C_NAVY $null $true
    $null = Add-Text $s8 602 102 304 44 "SHAREABLE`nEXPLAINER VIDEO LINK" 18 $C_GOLD $true
    $null = Add-Rect $s8 602 158 304 68 $C_WHITE $C_GOLD $true
    $tbS8Vid = Add-Text $s8 612 174 284 40 $VideoLink 9 $C_BLUE $true $false 2 "Consolas"
    if ($VideoLink -match "^https?://") { try { $tbS8Vid.TextFrame.TextRange.ActionSettings.Item(1).Hyperlink.Address = $VideoLink } catch {} }
    $null = Add-Text $s8 602 252 304 164 "Platform: Google Drive ('Anyone with the link')`n`nAccess Check:`nLink verified shareable — panel reviewers can play without requesting access.`n`nDuration: 170 seconds (2:50) landscape MP4 <= 3 min limit." 10 (RGB 226 232 240) $false

    $null = Add-Rect $s8 34 456 896 34 $C_SAND $null $true
    $null = Add-Text $s8 48 464 868 18 "Video <= 3 minutes. Shareable link only — do not upload the video binary inside the submission deck." 9.5 $C_BODY $false $true

    # =========================================================================
    # SLIDE 9 - 8. NEXT STEPS (Original Page 10)
    # =========================================================================
    $s9 = $pres.Slides.Add(9, 12)
    Add-TemplateFrame $s9 "8.  NEXT STEPS" "Roadmap, Required Support & Risk Mitigation" 9

    $nextTxt = "1. Empirical ETA Validation: Compare logged predicted vs actual stop arrival timestamps across recorded campus test runs to establish baseline Median ETA Error (min).`n2. Scoped Campus Pilot: Deploy on 1-2 authorized routes with VNR VJIET transport coordination to gather live multi-device feedback.`n3. Security & Scale Hardening: Tune rate-limiting, offline GPS batch recovery, and multi-bus concurrency."
    $null = Add-CardHeader $s9 30 74 442 152 "WHAT ARE YOUR NEXT 2–3 STEPS?" $nextTxt $C_NAVY 9.5

    $supTxt = "• VNR VJIET transport department coordination and permission for scoped pilot routes.`n• Access to authorized official campus stop coordinates & timetable baselines.`n• Driver & volunteer student testing devices with mobile connectivity.`n• Technical and security mentorship from faculty & hackathon reviewers."
    $null = Add-CardHeader $s9 488 74 442 152 "WHAT SUPPORT WOULD HELP?" $supTxt $C_NAVY 9.5

    # Risk & Mitigation Table-style Card
    $null = Add-Rect $s9 30 236 900 184 $C_WHITE $C_BORDER $true
    $null = Add-Text $s9 44 244 600 16 "CHALLENGES, IMPLEMENTATION RISKS & MITIGATIONS" 9.5 $C_ROSE $true
    $risks = @(
        @("GPS Drift & Network Drops", "Client outlier check (<= 30 m/s), EnhancedKalmanFilter smoothing, offline send-location-batch buffering."),
        @("Student Privacy & Access", "JWT role-scoped tokens, zero public personal student details, Redis 600s automatic coordinate expiry."),
        @("Driver Adoption & Battery", "Simple one-tap Start/End trip controls, adaptive stationary polling throttling, and Screen Wake Lock.")
    )
    for ($i = 0; $i -lt 3; $i++) {
        $ry = 268 + ($i * 48)
        $null = Add-Rect $s9 44 $ry 210 40 $C_ROSE_BG $C_BORDER $true
        $null = Add-Text $s9 54 ($ry + 11) 190 20 $risks[$i][0] 9.5 $C_ROSE $true
        $null = Add-Rect $s9 266 $ry 650 40 $C_BG $C_BORDER $true
        $null = Add-Text $s9 278 ($ry + 10) 626 24 $risks[$i][1] 9.5 $C_BODY $false
    }

    $null = Add-Rect $s9 30 428 900 22 $C_SAND $null $true
    $null = Add-Text $s9 42 431 876 16 "Institutional pilot approvals and baseline field measurements are treated strictly as post-submission next steps." 8.5 $C_BODY $false $true

    $null = Add-Rect $s9 30 456 900 48 $C_NAVY $null $true
    $null = Add-Text $s9 40 461 880 18 "Observe. Innovate. Collaborate. Own Your Campus." 11.5 $C_GOLD $true $true 2
    $null = Add-Text $s9 40 482 880 16 "Questions? tekshetra@ifocusmission.org   ·   Themes & updates: https://41iec.org/hackathon" 9 $C_WHITE $false $false 2

    # Save Editable PPTX + Preview PDF + Individual Slide PNGs for visual inspection
    $pres.SaveAs($PptxPath, 24) # ppSaveAsOpenXMLPresentation = 24
    $pres.SaveAs($PdfPath, 32)  # ppSaveAsPDF = 32
    $pres.Export($PreviewDir, "PNG", 1600, 900)
    $pres.Close()
} finally {
    $ppt.Quit()
    [System.Runtime.InteropServices.Marshal]::ReleaseComObject($ppt) | Out-Null
}

Write-Host "PPTX saved:" $PptxPath (Get-Item $PptxPath).Length "bytes"
Write-Host "PDF  saved:" $PdfPath  (Get-Item $PdfPath).Length  "bytes"
Get-ChildItem $PreviewDir | Select-Object Name, Length
