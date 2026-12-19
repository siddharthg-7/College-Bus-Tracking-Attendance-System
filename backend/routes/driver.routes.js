/**
 * Driver Routes
 * Handles driver-specific operations
 */

const express = require('express');
const router = express.Router();
const { getInstance } = require('../services/database.service');
const attendanceLockService = require('../services/attendanceLock.service');
const notificationService = require('../services/notification.service');
const googleRoutesEtaService = require('../services/googleRoutesEta.service');
const cacheService = require('../services/cache.service');
const crowdLocationService = require('../services/crowdLocation.service');
const stopVerificationService = require('../services/stopVerification.service');
const attendanceTrustService = require('../services/attendanceTrust.service');
const gpsAnomalyService = require('../services/gpsAnomaly.service');
const { authenticate, authorize } = require('../middleware/auth.middleware');
const { getLocalDateIST } = require('../utils/date');

const db = getInstance();

/**
 * GET /api/driver/dashboard
 * Get driver dashboard data
 */
router.get('/dashboard', authenticate, authorize('driver'), async (req, res, next) => {
    try {
        const driverId = req.user.id;

        // Get driver's assigned bus
        const bus = db.queryOne(
            `SELECT b.*, r.name as route_name, r.id as route_id
             FROM buses b
             JOIN routes r ON b.route_id = r.id
             WHERE b.driver_id = ?`,
            [driverId]
        );

        if (!bus) {
            return res.status(404).json({
                success: false,
                message: 'No bus assigned to this driver'
            });
        }

        // Get active trip
        const activeTrip = db.queryOne(
            `SELECT * FROM trips
             WHERE driver_id = ? AND status = 'active'
             ORDER BY started_at DESC LIMIT 1`,
            [driverId]
        );

        // Get route stops
        const stops = db.query(
            `SELECT id, name, latitude, longitude, sequence_order
             FROM stops WHERE route_id = ? ORDER BY sequence_order`,
            [bus.route_id]
        );

        let stopEtas = [];
        let etaSource = 'dijkstra';
        if (activeTrip && bus.current_lat && bus.current_lng) {
            const etaResult = await attendanceLockService.getStopsWithLockStatusWithTraffic(
                bus.route_id,
                { lat: bus.current_lat, lng: bus.current_lng },
                activeTrip.id
            );
            stopEtas = etaResult.stopsStatus;
            etaSource = etaResult.etaSource;
        }

        res.json({
            success: true,
            data: {
                driver: {
                    id: req.user.id,
                    name: req.user.full_name,
                    username: req.user.username
                },
                bus: {
                    id: bus.id,
                    busNumber: bus.bus_number,
                    status: bus.status,
                    routeName: bus.route_name,
                    routeId: bus.route_id,
                    currentLocation: bus.current_lat && bus.current_lng ? {
                        latitude: bus.current_lat,
                        longitude: bus.current_lng
                    } : null
                },
                activeTrip,
                stops,
                stopEtas,
                etaSource
            }
        });
    } catch (error) {
        next(error);
    }
});

/**
 * POST /api/driver/trip/start
 * Start a new trip
 */
router.post('/trip/start', authenticate, authorize('driver'), (req, res, next) => {
    try {
        const driverId = req.user.id;

        // Get driver's bus
        const bus = db.queryOne(
            'SELECT id, route_id FROM buses WHERE driver_id = ?',
            [driverId]
        );

        if (!bus) {
            return res.status(404).json({
                success: false,
                message: 'No bus assigned'
            });
        }

        // Check if there's already an active trip
        const activeTrip = db.queryOne(
            `SELECT id FROM trips WHERE driver_id = ? AND status = 'active'`,
            [driverId]
        );

        if (activeTrip) {
            return res.status(400).json({
                success: false,
                message: 'Trip already in progress'
            });
        }

        // Create new trip
        const result = db.execute(
            `INSERT INTO trips (bus_id, driver_id, route_id, started_at, status)
             VALUES (?, ?, ?, CURRENT_TIMESTAMP, 'active')`,
            [bus.id, driverId, bus.route_id]
        );

        // Update bus status
        db.execute(
            `UPDATE buses SET status = 'active' WHERE id = ?`,
            [bus.id]
        );

        // Notify clients that trip has started
        if (notificationService.socketIO) {
            notificationService.socketIO.emit('trip-status', { busId: bus.id, status: 'active' });
        }

        // Log event
        db.execute(
            `INSERT INTO logs (trip_id, event_type, description)
             VALUES (?, 'trip_started', 'Driver started trip')`,
            [result.lastInsertRowid]
        );

        res.json({
            success: true,
            data: {
                tripId: result.lastInsertRowid,
                message: 'Trip started successfully'
            }
        });
    } catch (error) {
        next(error);
    }
});

/**
 * POST /api/driver/trip/end
 * End current trip
 */
router.post('/trip/end', authenticate, authorize('driver'), async (req, res, next) => {
    try {
        const driverId = req.user.id;

        // Get active trip
        const trip = db.queryOne(
            `SELECT t.*, b.id as bus_id FROM trips t
             JOIN buses b ON t.bus_id = b.id
             WHERE t.driver_id = ? AND t.status = 'active'`,
            [driverId]
        );

        if (!trip) {
            return res.status(404).json({
                success: false,
                message: 'No active trip found'
            });
        }

        // End trip
        db.execute(
            `UPDATE trips SET status = 'completed', ended_at = CURRENT_TIMESTAMP
             WHERE id = ?`,
            [trip.id]
        );

        // Update bus status
        db.execute(
            `UPDATE buses SET status = 'idle', current_lat = NULL, current_lng = NULL
             WHERE id = ?`,
            [trip.bus_id]
        );

        await cacheService.deleteBusLocation(trip.bus_id);
        crowdLocationService.clearBusState(trip.bus_id);

        // Notify clients that trip has ended
        if (notificationService.socketIO) {
            notificationService.socketIO.emit('trip-status', { busId: trip.bus_id, status: 'ended' });
        }

        // Log event
        db.execute(
            `INSERT INTO logs (trip_id, event_type, description)
             VALUES (?, 'trip_ended', 'Driver ended trip')`,
            [trip.id]
        );

        res.json({
            success: true,
            message: 'Trip ended successfully'
        });
    } catch (error) {
        next(error);
    }
});

/**
 * POST /api/driver/breakdown
 * Report bus breakdown
 */
router.post('/breakdown', authenticate, authorize('driver'), (req, res, next) => {
    try {
        const driverId = req.user.id;
        const { message } = req.body;

        // Get active trip
        const trip = db.queryOne(
            `SELECT t.*, b.id as bus_id, b.route_id FROM trips t
             JOIN buses b ON t.bus_id = b.id
             WHERE t.driver_id = ? AND t.status = 'active'`,
            [driverId]
        );

        if (!trip) {
            return res.status(404).json({
                success: false,
                message: 'No active trip found'
            });
        }

        // Update trip
        db.execute(
            `UPDATE trips SET breakdown_reported = 1, breakdown_message = ?
             WHERE id = ?`,
            [message || 'Bus breakdown reported', trip.id]
        );

        // Update bus status
        db.execute(
            `UPDATE buses SET status = 'breakdown' WHERE id = ?`,
            [trip.bus_id]
        );

        // Log event
        db.execute(
            `INSERT INTO logs (trip_id, event_type, description)
             VALUES (?, 'breakdown', ?)`,
            [trip.id, message || 'Bus breakdown reported']
        );

        // Notify all students on this route
        notificationService.notifyBreakdown(trip.route_id, message);

        res.json({
            success: true,
            message: 'Breakdown reported and students notified'
        });
    } catch (error) {
        next(error);
    }
});

/**
 * POST /api/driver/delay
 * Update delay time
 */
router.post('/delay', authenticate, authorize('driver'), (req, res, next) => {
    try {
        const driverId = req.user.id;
        const { delayMinutes } = req.body;

        if (!delayMinutes || delayMinutes < 0) {
            return res.status(400).json({
                success: false,
                message: 'Invalid delay time'
            });
        }

        // Get active trip
        const trip = db.queryOne(
            `SELECT t.*, b.route_id FROM trips t
             JOIN buses b ON t.bus_id = b.id
             WHERE t.driver_id = ? AND t.status = 'active'`,
            [driverId]
        );

        if (!trip) {
            return res.status(404).json({
                success: false,
                message: 'No active trip found'
            });
        }

        // Update delay
        db.execute(
            `UPDATE trips SET delay_minutes = ? WHERE id = ?`,
            [delayMinutes, trip.id]
        );

        // Log event
        db.execute(
            `INSERT INTO logs (trip_id, event_type, description)
             VALUES (?, 'delay_updated', ?)`,
            [trip.id, `Delay updated to ${delayMinutes} minutes`]
        );

        // Notify students
        notificationService.notifyDelay(trip.route_id, delayMinutes);

        res.json({
            success: true,
            message: 'Delay updated and students notified'
        });
    } catch (error) {
        next(error);
    }
});

/**
 * GET /api/driver/manifest
 * Get student count per stop
 */
router.get('/manifest', authenticate, authorize('driver'), (req, res, next) => {
    try {
        const driverId = req.user.id;

        // Get driver's route
        const bus = db.queryOne(
            'SELECT route_id FROM buses WHERE driver_id = ?',
            [driverId]
        );

        if (!bus) {
            return res.status(404).json({
                success: false,
                message: 'No bus assigned'
            });
        }

        const manifest = attendanceLockService.getStudentCountsPerStop(bus.route_id);
        const flaggedMap = attendanceTrustService.getFlaggedCountsByStop(bus.route_id);
        const enriched = manifest.map((item) => ({
            ...item,
            flagged_count: flaggedMap.get(item.stop_id) || 0,
            skip_suggested: (item.present_count || 0) === 0
        }));

        res.json({
            success: true,
            data: enriched
        });
    } catch (error) {
        next(error);
    }
});

/**
 * GET /api/driver/stop-students/:stopId
 * D4: Get students assigned to a stop with today's intention & actual boarding status
 */
router.get('/stop-students/:stopId', authenticate, authorize('driver'), (req, res, next) => {
    try {
        const driverId = req.user.id;
        const stopId = parseInt(req.params.stopId, 10);
        const today = getLocalDateIST();

        const bus = db.queryOne('SELECT route_id FROM buses WHERE driver_id = ?', [driverId]);
        if (!bus) {
            return res.status(404).json({ success: false, message: 'No bus assigned' });
        }

        const stop = db.queryOne('SELECT id, name, route_id FROM stops WHERE id = ? AND route_id = ?', [stopId, bus.route_id]);
        if (!stop) {
            return res.status(404).json({ success: false, message: 'Stop not found on your route' });
        }

        const students = db.query(
            `SELECT u.id as student_id, u.full_name, u.username,
                    a.status as intention_status, a.verified_boarded, a.verified_at,
                    (SELECT atl.verdict FROM attendance_trust_logs atl
                     WHERE atl.student_id = u.id AND atl.date = ?
                     ORDER BY atl.id DESC LIMIT 1) as trust_verdict
             FROM student_stops ss
             JOIN users u ON u.id = ss.student_id
             LEFT JOIN attendance a ON a.student_id = u.id AND a.date = ?
             WHERE ss.stop_id = ?
             ORDER BY CASE WHEN a.status = 'present' THEN 0 ELSE 1 END, u.full_name`,
            [today, today, stopId]
        );

        res.json({ success: true, data: { stop, students } });
    } catch (error) {
        next(error);
    }
});

/**
 * POST /api/driver/verify-boarding
 * D4: Driver confirms actual boarding (boarded: true) or no-show (boarded: false)
 */
router.post('/verify-boarding', authenticate, authorize('driver'), (req, res, next) => {
    try {
        const driverId = req.user.id;
        const { studentId, stopId, boarded } = req.body || {};
        if (!studentId || !stopId || typeof boarded !== 'boolean') {
            return res.status(400).json({
                success: false,
                message: 'studentId, stopId, and boolean boarded are required'
            });
        }

        const today = getLocalDateIST();
        const bus = db.queryOne('SELECT id, route_id FROM buses WHERE driver_id = ?', [driverId]);
        if (!bus) {
            return res.status(404).json({ success: false, message: 'No bus assigned' });
        }

        const trip = db.queryOne(
            "SELECT id FROM trips WHERE driver_id = ? AND status = 'active' ORDER BY id DESC LIMIT 1",
            [driverId]
        );

        const existing = db.queryOne(
            'SELECT id FROM attendance WHERE student_id = ? AND date = ? ORDER BY id DESC LIMIT 1',
            [studentId, today]
        );

        const verifiedVal = boarded ? 1 : 0;
        if (existing) {
            db.execute(
                'UPDATE attendance SET verified_boarded = ?, verified_at = CURRENT_TIMESTAMP WHERE id = ?',
                [verifiedVal, existing.id]
            );
        } else {
            db.execute(
                `INSERT INTO attendance (student_id, stop_id, trip_id, date, status, confirmed_at, is_locked, verified_boarded, verified_at)
                 VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP, 1, ?, CURRENT_TIMESTAMP)`,
                [studentId, stopId, trip ? trip.id : null, today, boarded ? 'present' : 'absent', verifiedVal]
            );
        }

        db.execute(
            'INSERT INTO logs (trip_id, event_type, description, metadata) VALUES (?, ?, ?, ?)',
            [
                trip ? trip.id : null,
                boarded ? 'boarding_verified' : 'boarding_noshow',
                `Driver marked student #${studentId} as ${boarded ? 'boarded' : 'no-show'} at stop #${stopId}`,
                JSON.stringify({ studentId, stopId, boarded })
            ]
        );

        res.json({
            success: true,
            data: { studentId, stopId, verifiedBoarded: verifiedVal }
        });
    } catch (error) {
        next(error);
    }
});

/**
 * GET /api/driver/reverse-geocode
 * Resolve readable street/area address from driver GPS coordinates
 */
router.get('/reverse-geocode', authenticate, authorize('driver'), async (req, res, next) => {
    try {
        const lat = parseFloat(req.query.lat);
        const lng = parseFloat(req.query.lng);

        if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
            return res.status(400).json({
                success: false,
                message: 'Valid lat and lng query parameters are required'
            });
        }

        const result = await googleRoutesEtaService.reverseGeocode(lat, lng);
        res.json({
            success: true,
            data: result || {
                address: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
                road: '',
                area: ''
            }
        });
    } catch (error) {
        next(error);
    }
});

/**
 * POST /api/driver/location
 * HTTP GPS ingestion endpoint (used by external GPS simulators / mobile clients)
 * Broadcasts to Driver, Student, and Admin dashboards via Socket.IO
 */
router.post('/location', authenticate, authorize('driver'), async (req, res, next) => {
    try {
        const driverId = req.user.id;
        const { latitude, longitude, speed = 30 } = req.body || {};
        if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
            return res.status(400).json({ success: false, message: 'Valid latitude and longitude are required' });
        }

        const trip = db.queryOne(
            `SELECT t.id as trip_id, t.route_id, b.id as bus_id
             FROM trips t
             JOIN buses b ON t.bus_id = b.id
             WHERE t.driver_id = ? AND t.status = 'active'`,
            [driverId]
        );
        if (!trip) {
            return res.status(404).json({ success: false, message: 'No active trip found' });
        }

        const gpsCheck = gpsAnomalyService.inspectLocationPing({
            busId: trip.bus_id,
            tripId: trip.trip_id,
            latitude,
            longitude
        });
        if (!gpsCheck.valid) {
            return res.status(400).json({ success: false, message: 'GPS coordinates out of range' });
        }

        const timestamp = new Date().toISOString();
        db.execute(
            'UPDATE buses SET current_lat = ?, current_lng = ?, last_updated = ? WHERE id = ?',
            [latitude, longitude, timestamp, trip.bus_id]
        );
        db.execute(
            'INSERT INTO trip_history (trip_id, latitude, longitude, speed, timestamp) VALUES (?, ?, ?, ?, ?)',
            [trip.trip_id, latitude, longitude, speed, timestamp]
        );

        const newlyVisited = stopVerificationService.checkStopVisits(
            trip.trip_id,
            trip.route_id,
            latitude,
            longitude
        );
        const { stopsStatus, etaSource } = await attendanceLockService.updateAttendanceLocksWithTraffic(
            trip.trip_id,
            trip.route_id,
            { lat: latitude, lng: longitude }
        );

        const payload = {
            busId: trip.bus_id,
            routeId: trip.route_id,
            latitude,
            longitude,
            speed,
            source: 'driver_gps',
            timestamp
        };

        crowdLocationService.recordDriverPing(trip.bus_id, {
            latitude,
            longitude,
            routeId: trip.route_id,
            tripId: trip.trip_id
        });
        await cacheService.setBusLocation(trip.bus_id, payload);

        if (notificationService.socketIO) {
            if (newlyVisited.length > 0) {
                attendanceTrustService.recordStopArrivalOutcomes(trip.trip_id, trip.route_id, newlyVisited);
                notificationService.socketIO.emit('stops-visited', {
                    busId: trip.bus_id,
                    routeId: trip.route_id,
                    stops: newlyVisited
                });
            }
            notificationService.socketIO.emit('receive-location', payload);
            notificationService.socketIO.emit('eta-update', {
                busId: trip.bus_id,
                routeId: trip.route_id,
                etaSource,
                stops: stopsStatus,
                updatedAt: timestamp
            });
        }

        res.json({ success: true, data: payload });
    } catch (error) {
        next(error);
    }
});

/**
 * POST /api/driver/cell-location
 * Tier 3 Fallback: Resolve cell tower IDs (MCC/MNC/LAC/CellID) to route coordinates
 */
router.post('/cell-location', authenticate, authorize('driver'), async (req, res, next) => {
    try {
        const driverId = req.user.id;
        const { mcc, mnc, lac, cellId } = req.body || {};
        const trip = db.queryOne(
            `SELECT t.id as trip_id, t.route_id, b.id as bus_id
             FROM trips t
             JOIN buses b ON t.bus_id = b.id
             WHERE t.driver_id = ? AND t.status = 'active'`,
            [driverId]
        );
        if (!trip) {
            return res.status(404).json({ success: false, message: 'No active trip found' });
        }

        crowdLocationService.ensureRouteTowers(trip.route_id);
        const resolved = crowdLocationService.resolveCellTower(mcc, mnc, lac, cellId);
        if (!resolved) {
            return res.status(404).json({ success: false, message: 'Cell tower not mapped on route' });
        }

        const payload = {
            busId: trip.bus_id,
            routeId: trip.route_id,
            latitude: resolved.latitude,
            longitude: resolved.longitude,
            speed: 25,
            source: 'cell_tower',
            stopName: resolved.stopName,
            timestamp: new Date().toISOString()
        };

        await cacheService.setBusLocation(trip.bus_id, payload);
        const { stopsStatus, etaSource } = await attendanceLockService.updateAttendanceLocksWithTraffic(
            trip.trip_id,
            trip.route_id,
            { lat: payload.latitude, lng: payload.longitude }
        );

        if (notificationService.socketIO) {
            notificationService.socketIO.emit('receive-location', payload);
            notificationService.socketIO.emit('eta-update', {
                busId: trip.bus_id,
                routeId: trip.route_id,
                etaSource,
                stops: stopsStatus,
                updatedAt: payload.timestamp
            });
        }

        res.json({ success: true, data: payload });
    } catch (error) {
        next(error);
    }
});

/**
 * POST /api/driver/simulate-signal-loss
 * Hackathon Demo Trigger: Marks Driver GPS stale and emits schedule/cell fallback without stopping the trip
 */
router.post('/simulate-signal-loss', authenticate, authorize('driver'), async (req, res, next) => {
    try {
        const driverId = req.user.id;
        const mode = req.body?.mode === 'cell_tower' ? 'cell_tower' : 'schedule_estimate';
        const trip = db.queryOne(
            `SELECT t.id as trip_id, t.route_id, b.id as bus_id, b.current_lat, b.current_lng
             FROM trips t
             JOIN buses b ON t.bus_id = b.id
             WHERE t.driver_id = ? AND t.status = 'active'`,
            [driverId]
        );
        if (!trip) {
            return res.status(404).json({ success: false, message: 'No active trip found' });
        }

        crowdLocationService.markDriverStale(trip.bus_id);
        crowdLocationService.ensureRouteTowers(trip.route_id);

        let fallback = null;
        if (mode === 'cell_tower') {
            const tower = db.queryOne('SELECT mcc, mnc, lac, cell_id FROM cell_towers WHERE route_id = ? LIMIT 1', [trip.route_id]);
            if (tower) {
                fallback = crowdLocationService.resolveCellTower(tower.mcc, tower.mnc, tower.lac, tower.cell_id);
            }
        }
        if (!fallback) {
            fallback = crowdLocationService.estimateFromSchedule(
                trip.route_id,
                trip.current_lat && trip.current_lng ? { latitude: trip.current_lat, longitude: trip.current_lng } : null,
                35
            );
        }
        if (!fallback) {
            return res.status(400).json({ success: false, message: 'Unable to estimate fallback position' });
        }

        const payload = {
            busId: trip.bus_id,
            routeId: trip.route_id,
            latitude: fallback.latitude,
            longitude: fallback.longitude,
            speed: fallback.speed ?? 30,
            source: fallback.source,
            timestamp: new Date().toISOString()
        };

        await cacheService.setBusLocation(trip.bus_id, payload);
        const { stopsStatus, etaSource } = await attendanceLockService.updateAttendanceLocksWithTraffic(
            trip.trip_id,
            trip.route_id,
            { lat: payload.latitude, lng: payload.longitude }
        );

        if (notificationService.socketIO) {
            notificationService.socketIO.emit('receive-location', payload);
            notificationService.socketIO.emit('eta-update', {
                busId: trip.bus_id,
                routeId: trip.route_id,
                etaSource,
                stops: stopsStatus,
                updatedAt: payload.timestamp
            });
        }

        res.json({ success: true, data: payload });
    } catch (error) {
        next(error);
    }
});

module.exports = router;
