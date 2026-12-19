/**
 * Student Routes
 * Handles student-specific operations
 */

const express = require('express');
const router = express.Router();
const { getInstance } = require('../services/database.service');
const attendanceLockService = require('../services/attendanceLock.service');
const attendanceTrustService = require('../services/attendanceTrust.service');
const notificationService = require('../services/notification.service');
const { authenticate, authorize } = require('../middleware/auth.middleware');

const db = getInstance();

/**
 * Recompute route manifest + live traffic-aware ETAs and broadcast to driver & students.
 */
async function syncAndBroadcastRouteState(routeId, targetStopId = null) {
    const bus = db.queryOne(
        `SELECT b.*, t.id as trip_id
         FROM buses b
         INNER JOIN trips t ON b.id = t.bus_id AND t.status = 'active'
         WHERE b.route_id = ? AND b.status = 'active'
         ORDER BY t.started_at DESC LIMIT 1`,
        [routeId]
    );

    const manifest = attendanceLockService.getStudentCountsPerStop(routeId);

    let stopEtaInfo = null;
    let etaSource = 'dijkstra';

    if (bus && bus.current_lat && bus.current_lng) {
        const etaResult = await attendanceLockService.updateAttendanceLocksWithTraffic(
            bus.trip_id,
            routeId,
            { lat: bus.current_lat, lng: bus.current_lng }
        );
        etaSource = etaResult.etaSource;

        if (targetStopId !== null) {
            stopEtaInfo = etaResult.stopsStatus.find((s) => s.stopId === Number(targetStopId)) || null;
        }

        if (notificationService.socketIO) {
            notificationService.socketIO.emit('eta-update', {
                busId: bus.id,
                routeId,
                etaSource,
                stops: etaResult.stopsStatus,
                updatedAt: new Date().toISOString()
            });
        }
    }

    if (notificationService.socketIO) {
        notificationService.socketIO.emit('manifest-update', {
            routeId,
            busId: bus?.id || null,
            manifest
        });
    }

    return { bus, stopEtaInfo, etaSource };
}

/**
 * GET /api/student/dashboard
 * Get student dashboard data
 */
router.get('/dashboard', authenticate, authorize('student'), (req, res, next) => {
    try {
        const studentId = req.user.id;
        const today = new Date().toISOString().split('T')[0];

        // Get student's assigned stop
        const studentStop = db.queryOne(
            `SELECT s.*, r.name as route_name, r.id as route_id
             FROM student_stops ss
             JOIN stops s ON ss.stop_id = s.id
             JOIN routes r ON s.route_id = r.id
             WHERE ss.student_id = ?`,
            [studentId]
        );

        // If no stop assigned, return available routes for selection
        if (!studentStop) {
            const availableRoutes = db.query('SELECT id, name, description FROM routes WHERE is_active = 1');
            return res.json({
                success: true,
                data: {
                    student: {
                        id: req.user.id,
                        name: req.user.full_name,
                        username: req.user.username
                    },
                    hasSelection: false,
                    availableRoutes
                }
            });
        }

        // Get attendance status
        const attendance = attendanceLockService.getStudentAttendance(studentId, today);

        // Get active bus for this route - INNER JOIN ensures bus only returned when trip is active
        const bus = db.queryOne(
            `SELECT b.*, t.id as trip_id, t.status as trip_status
             FROM buses b
             INNER JOIN trips t ON b.id = t.bus_id AND t.status = 'active'
             WHERE b.route_id = ? AND b.status = 'active'`,
            [studentStop.route_id]
        );

        // Get all stops for the route
        const routeStops = db.query(
            `SELECT id, name, latitude, longitude, sequence_order
             FROM stops WHERE route_id = ? ORDER BY sequence_order`,
            [studentStop.route_id]
        );

        res.json({
            success: true,
            data: {
                student: {
                    id: req.user.id,
                    name: req.user.full_name,
                    username: req.user.username
                },
                hasSelection: true,
                stop: {
                    id: studentStop.id,
                    name: studentStop.name,
                    latitude: studentStop.latitude,
                    longitude: studentStop.longitude,
                    routeName: studentStop.route_name,
                    routeId: studentStop.route_id
                },
                attendance: attendance || {
                    status: 'absent',
                    isLocked: false
                },
                bus: bus || null,
                routeStops
            }
        });
    } catch (error) {
        next(error);
    }
});

/**
 * GET /api/student/routes/:id/stops
 * Get stops for a specific route (for selection)
 */
router.get('/routes/:id/stops', authenticate, authorize('student'), (req, res, next) => {
    try {
        const routeId = req.params.id;
        const stops = db.query(
            `SELECT id, name, latitude, longitude, sequence_order 
             FROM stops WHERE route_id = ? ORDER BY sequence_order`,
            [routeId]
        );

        res.json({
            success: true,
            data: stops
        });
    } catch (error) {
        next(error);
    }
});

/**
 * POST /api/student/select-stop
 * Select or change route/stop
 */
router.post('/select-stop', authenticate, authorize('student'), async (req, res, next) => {
    try {
        const studentId = req.user.id;
        const { stopId } = req.body;

        if (!stopId) {
            return res.status(400).json({
                success: false,
                message: 'Stop ID is required'
            });
        }

        // Verify stop exists
        const stop = db.queryOne('SELECT id, route_id FROM stops WHERE id = ?', [stopId]);
        if (!stop) {
            return res.status(404).json({
                success: false,
                message: 'Stop not found'
            });
        }

        const existing = db.queryOne('SELECT * FROM student_stops WHERE student_id = ?', [studentId]);
        const oldStop = existing
            ? db.queryOne('SELECT route_id FROM stops WHERE id = ?', [existing.stop_id])
            : null;

        if (existing) {
            db.execute(
                'UPDATE student_stops SET stop_id = ? WHERE student_id = ?',
                [stopId, studentId]
            );
        } else {
            db.execute(
                'INSERT INTO student_stops (student_id, stop_id) VALUES (?, ?)',
                [studentId, stopId]
            );
        }

        // Keep today's unlocked attendance row aligned with the new stop
        const today = new Date().toISOString().split('T')[0];
        db.execute(
            `UPDATE attendance SET stop_id = ? WHERE student_id = ? AND date = ? AND is_locked = 0`,
            [stopId, studentId, today]
        );

        // Refresh & broadcast manifest + live traffic ETA for both student and driver
        if (oldStop && oldStop.route_id !== stop.route_id) {
            await syncAndBroadcastRouteState(oldStop.route_id);
        }
        const { stopEtaInfo, etaSource } = await syncAndBroadcastRouteState(stop.route_id, stop.id);

        res.json({
            success: true,
            message: 'Route and stop selection saved',
            data: {
                stopId: stop.id,
                routeId: stop.route_id,
                eta: stopEtaInfo?.eta ?? null,
                trafficDelayMin: stopEtaInfo?.trafficDelayMin ?? 0,
                isLocked: stopEtaInfo?.isLocked ?? false,
                etaSource
            }
        });
    } catch (error) {
        next(error);
    }
});

/**
 * GET /api/student/bus-location
 * Get current bus location and ETA
 */
router.get('/bus-location', authenticate, authorize('student'), async (req, res, next) => {
    try {
        const studentId = req.user.id;

        // Get student's stop and route
        const studentStop = db.queryOne(
            `SELECT s.id as stop_id, s.route_id
             FROM student_stops ss
             JOIN stops s ON ss.stop_id = s.id
             WHERE ss.student_id = ?`,
            [studentId]
        );

        if (!studentStop) {
            return res.status(404).json({
                success: false,
                message: 'No stop assigned'
            });
        }

        // Get active bus with ACTIVE trip only
        const bus = db.queryOne(
            `SELECT b.*, t.id as trip_id, t.status as trip_status, t.started_at
             FROM buses b
             JOIN trips t ON b.id = t.bus_id
             WHERE b.route_id = ? AND b.status = 'active' AND t.status = 'active' AND t.started_at IS NOT NULL`,
            [studentStop.route_id]
        );

        if (!bus || !bus.current_lat || !bus.current_lng || bus.trip_status !== 'active') {
            return res.json({
                success: true,
                data: {
                    busActive: false,
                    message: 'Bus is not currently active'
                }
            });
        }

        // Calculate traffic-aware ETA + lock status (matches driver & student WebSocket eta-update)
        const { stopsStatus, etaSource } = await attendanceLockService.getStopsWithLockStatusWithTraffic(
            studentStop.route_id,
            { lat: bus.current_lat, lng: bus.current_lng },
            bus.trip_id
        );
        const myStopEta = stopsStatus.find((s) => s.stopId === studentStop.stop_id);

        res.json({
            success: true,
            data: {
                busActive: true,
                location: {
                    latitude: bus.current_lat,
                    longitude: bus.current_lng
                },
                eta: myStopEta?.eta ?? null,
                trafficDelayMin: myStopEta?.trafficDelayMin ?? 0,
                isLocked: myStopEta?.isLocked ?? false,
                etaSource,
                busNumber: bus.bus_number
            }
        });
    } catch (error) {
        next(error);
    }
});

/**
 * POST /api/student/attendance
 * Confirm attendance
 */
router.post('/attendance', authenticate, authorize('student'), async (req, res, next) => {
    try {
        const studentId = req.user.id;
        const { status, location } = req.body; // 'present' or 'absent'

        if (!status || !['present', 'absent'].includes(status)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid status. Must be "present" or "absent"'
            });
        }

        // Get student's stop and route
        const studentStop = db.queryOne(
            `SELECT ss.stop_id, s.route_id
             FROM student_stops ss
             JOIN stops s ON ss.stop_id = s.id
             WHERE ss.student_id = ?`,
            [studentId]
        );

        if (!studentStop) {
            return res.status(404).json({
                success: false,
                message: 'No stop assigned'
            });
        }

        // Get active trip
        const trip = db.queryOne(
            `SELECT t.id FROM trips t
             JOIN buses b ON t.bus_id = b.id
             WHERE b.route_id = ? AND t.status = 'active'`,
            [studentStop.route_id]
        );

        const result = attendanceLockService.confirmAttendance(
            studentId,
            studentStop.stop_id,
            trip ? trip.id : null,
            status,
            studentStop.route_id
        );

        // Immediately sync & broadcast updated manifest + traffic ETA to driver and student
        const { stopEtaInfo, etaSource } = await syncAndBroadcastRouteState(
            studentStop.route_id,
            studentStop.stop_id
        );

        if (!result.success) {
            return res.status(403).json({
                success: false,
                message: result.message,
                data: {
                    status,
                    eta: stopEtaInfo?.eta ?? null,
                    trafficDelayMin: stopEtaInfo?.trafficDelayMin ?? 0,
                    isLocked: true,
                    etaSource
                }
            });
        }

        let trust = null;
        if (result.success && status === 'present') {
            const stopRow = db.queryOne(
                'SELECT id, name, latitude, longitude FROM stops WHERE id = ?',
                [studentStop.stop_id]
            );
            if (stopRow) {
                trust = attendanceTrustService.evaluateAndLog({
                    studentId,
                    stop: stopRow,
                    etaMinutes: stopEtaInfo?.eta ?? null,
                    location: location || null
                });
                if (trust.verdict === 'flagged') {
                    db.execute(
                        `INSERT INTO logs (trip_id, event_type, description, metadata)
                         VALUES (?, 'attendance_flagged', ?, ?)`,
                        [
                            trip ? trip.id : null,
                            `Low boarding trust score (${trust.trustScore}/100) at ${stopRow.name}: ${trust.reason}`,
                            JSON.stringify({ studentId, stopId: stopRow.id, trustScore: trust.trustScore })
                        ]
                    );
                }
            }
        }

        return res.json({
            success: result.success,
            message: result.message,
            data: {
                status,
                eta: stopEtaInfo?.eta ?? null,
                trafficDelayMin: stopEtaInfo?.trafficDelayMin ?? 0,
                isLocked: stopEtaInfo?.isLocked ?? !result.success,
                etaSource,
                trust
            }
        });
    } catch (error) {
        next(error);
    }
});

/**
 * GET /api/student/notifications
 * Get student notifications
 */
router.get('/notifications', authenticate, authorize('student'), (req, res, next) => {
    try {
        const studentId = req.user.id;
        const { limit = 50, unreadOnly = false } = req.query;

        const notifications = notificationService.getUserNotifications(
            studentId,
            parseInt(limit),
            unreadOnly === 'true'
        );

        const unreadCount = notificationService.getUnreadCount(studentId);

        res.json({
            success: true,
            data: {
                notifications,
                unreadCount
            }
        });
    } catch (error) {
        next(error);
    }
});

/**
 * PUT /api/student/notifications/:id/read
 * Mark notification as read
 */
router.put('/notifications/:id/read', authenticate, authorize('student'), (req, res, next) => {
    try {
        const notificationId = parseInt(req.params.id);
        const studentId = req.user.id;

        notificationService.markAsRead(notificationId, studentId);

        res.json({
            success: true,
            message: 'Notification marked as read'
        });
    } catch (error) {
        next(error);
    }
});

module.exports = router;
