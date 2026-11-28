# Narration Script — College Bus Tracking & Attendance System
- **Voice:** `en-IN-PrabhatNeural` (Natural Indian English)
- **Total Duration:** `144.27s` (`2m 24s`)

## 01. Morning Hook (`0.00s – 15.20s`)
Every college morning begins at the bus stop. Students check their watches, scanning down the road, wondering whether the bus is five minutes away, or stuck in traffic.

## 02. Transportation Problems (`15.20s – 34.20s`)
Without live visibility, daily campus transit runs on guesswork. Students wait without arrival times, drivers manage trips without live coordination, and paper attendance rosters leave room for manual errors.

## 03. Product Transformation (`34.20s – 51.97s`)
Now imagine every campus bus connected in real time. As soon as a driver starts a trip, the bus becomes a live node on the college transit network, streaming verified location data across the city.

## 04. 3D Bus Journey (`51.97s – 71.00s`)
Raw GPS and motion-sensor readings pass through an enhanced Kalman filter to remove jitter. Along the route, Dijkstra shortest-path routing and Haversine distances continuously compute accurate stop-by-stop arrival times.

## 05. Student Experience (`71.00s – 89.13s`)
On the student dashboard, everything updates live over WebSockets. Students see their assigned stop, real-time bus movement on the Leaflet map, and exact arrival minutes—straight from their phone or browser.

## 06. Smart Attendance (`89.13s – 108.33s`)
Boarding confirmation is built right into the same screen. Students confirm their ride with one tap, and 10 minutes after the trip begins, the system automatically locks attendance in SQLite to prevent late or proxy changes.

## 07. Connected College (`108.33s – 127.07s`)
Behind the scenes, Redis caching keeps live coordinates fast and resilient. Transport administrators monitor every active bus on one unified fleet map, while drivers stay connected from departure to campus arrival.

## 08. Cinematic Product Closing (`127.07s – 144.27s`)
Less waiting at the stop. Clearer visibility for transport teams. And accountable boarding for the entire campus. The Real-Time College Bus Tracking and Attendance System.

