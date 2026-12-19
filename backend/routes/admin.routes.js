/**
 * Admin Routes
 * Handles admin-specific operations
 */

const express = require('express');
const router = express.Router();
const { getInstance } = require('../services/database.service');
const attendanceLockService = require('../services/attendanceLock.service');
const attendanceTrustService = require('../services/attendanceTrust.service');
const sustainabilityIntelligenceService = require('../services/sustainabilityIntelligence.service');
const gpsAnomalyService = require('../services/gpsAnomaly.service');
const authService = require('../services/auth.service');
const { authenticate, authorize } = require('../middleware/auth.middleware');
const { getLocalDateIST } = require('../utils/date');

const db = getInstance();

/**
 * GET /api/admin/dashboard
 * Get admin dashboard overview
 */
router.get('/dashboard', authenticate, authorize('admin'), (req, res, next) => {
    try {
        // Get total counts
        const stats = {
            totalBuses: db.queryOne('SELECT COUNT(*) as count FROM buses').count,
            totalStudents: db.queryOne('SELECT COUNT(*) as count FROM users WHERE role = ?', ['student']).count,
            totalDrivers: db.queryOne('SELECT COUNT(*) as count FROM users WHERE role = ?', ['driver']).count,
            totalRoutes: db.queryOne('SELECT COUNT(*) as count FROM routes WHERE is_active = 1').count,
            activeBuses: db.queryOne('SELECT COUNT(*) as count FROM buses WHERE status = ?', ['active']).count,
            activeTrips: db.queryOne('SELECT COUNT(*) as count FROM trips WHERE status = ?', ['active']).count
        };

        res.json({
            success: true,
            data: stats
        });
    } catch (error) {
        next(error);
    }
});

/**
 * GET /api/admin/buses
 * Get all buses with their status
 */
router.get('/buses', authenticate, authorize('admin'), (req, res, next) => {
    try {
        const buses = db.query(`
            SELECT 
                b.*,
                r.name as route_name,
                u.full_name as driver_name,
                t.id as active_trip_id,
                t.started_at as trip_started_at
            FROM buses b
            LEFT JOIN routes r ON b.route_id = r.id
            LEFT JOIN users u ON b.driver_id = u.id
            LEFT JOIN trips t ON b.id = t.bus_id AND t.status = 'active'
            ORDER BY b.bus_number
        `);

        res.json({
            success: true,
            data: buses
        });
    } catch (error) {
        next(error);
    }
});

/**
 * GET /api/admin/logs
 * Get system logs
 */
router.get('/logs', authenticate, authorize('admin'), (req, res, next) => {
    try {
        const { limit = 100, eventType } = req.query;

        let query = `
            SELECT 
                l.*,
                t.bus_id,
                b.bus_number,
                u.full_name as driver_name
            FROM logs l
            LEFT JOIN trips t ON l.trip_id = t.id
            LEFT JOIN buses b ON t.bus_id = b.id
            LEFT JOIN users u ON t.driver_id = u.id
        `;

        const params = [];

        if (eventType) {
            query += ' WHERE l.event_type = ?';
            params.push(eventType);
        }

        query += ' ORDER BY l.created_at DESC LIMIT ?';
        params.push(parseInt(limit));

        const logs = db.query(query, params);

        res.json({
            success: true,
            data: logs
        });
    } catch (error) {
        next(error);
    }
});

/**
 * GET /api/admin/analytics
 * Get analytics data
 */
router.get('/analytics', authenticate, authorize('admin'), (req, res, next) => {
    try {
        const { startDate, endDate } = req.query;
        const today = getLocalDateIST();

        // Attendance statistics
        const attendanceStats = db.queryOne(`
            SELECT 
                COUNT(*) as total_records,
                SUM(CASE WHEN status = 'present' THEN 1 ELSE 0 END) as present_count,
                SUM(CASE WHEN status = 'absent' THEN 1 ELSE 0 END) as absent_count
            FROM attendance
            WHERE date = ?
        `, [today]);

        // Trip statistics
        const tripStats = db.query(`
            SELECT 
                DATE(started_at) as date,
                COUNT(*) as trip_count,
                AVG(delay_minutes) as avg_delay,
                SUM(CASE WHEN breakdown_reported = 1 THEN 1 ELSE 0 END) as breakdown_count
            FROM trips
            WHERE DATE(started_at) >= DATE('now', '-7 days')
            GROUP BY DATE(started_at)
            ORDER BY date DESC
        `);

        // Route-wise student distribution
        const routeDistribution = db.query(`
            SELECT 
                r.name as route_name,
                COUNT(DISTINCT ss.student_id) as student_count
            FROM routes r
            LEFT JOIN stops s ON r.id = s.route_id
            LEFT JOIN student_stops ss ON s.id = ss.stop_id
            WHERE r.is_active = 1
            GROUP BY r.id, r.name
        `);

        res.json({
            success: true,
            data: {
                attendance: attendanceStats,
                trips: tripStats,
                routeDistribution,
                trustFlags: attendanceTrustService.getFlaggedSummary(10)
            }
        });
    } catch (error) {
        next(error);
    }
});

/**
 * GET /api/admin/routes
 * Get all routes
 */
router.get('/routes', authenticate, authorize('admin'), (req, res, next) => {
    try {
        const routes = db.query(`
            SELECT 
                r.*,
                COUNT(DISTINCT s.id) as stop_count,
                COUNT(DISTINCT b.id) as bus_count
            FROM routes r
            LEFT JOIN stops s ON r.id = s.route_id
            LEFT JOIN buses b ON r.id = b.route_id
            GROUP BY r.id
            ORDER BY r.name
        `);

        res.json({
            success: true,
            data: routes
        });
    } catch (error) {
        next(error);
    }
});

/**
 * GET /api/admin/routes/:id/stops
 * Get stops for a route
 */
router.get('/routes/:id/stops', authenticate, authorize('admin'), (req, res, next) => {
    try {
        const routeId = req.params.id;

        const stops = db.query(`
            SELECT 
                s.*,
                COUNT(DISTINCT ss.student_id) as student_count
            FROM stops s
            LEFT JOIN student_stops ss ON s.id = ss.stop_id
            WHERE s.route_id = ?
            GROUP BY s.id
            ORDER BY s.sequence_order
        `, [routeId]);

        res.json({
            success: true,
            data: stops
        });
    } catch (error) {
        next(error);
    }
});

/**
 * POST /api/admin/routes
 * Create a new route
 */
router.post('/routes', authenticate, authorize('admin'), (req, res, next) => {
    try {
        const { name, description, routeId } = req.body;

        if (!name) {
            return res.status(400).json({
                success: false,
                message: 'Route name is required'
            });
        }

        // Generate ID if missing
        const newRouteId = routeId || (name.substring(0, 3).toUpperCase() + Math.floor(Math.random() * 1000));

        db.execute(
            'INSERT INTO routes (id, name, description, is_active) VALUES (?, ?, ?, 1)',
            [newRouteId, name, description || '']
        );

        attendanceLockService.initializeRouteGraphs();

        res.json({
            success: true,
            data: {
                id: newRouteId,
                message: 'Route created successfully'
            }
        });
    } catch (error) {
        next(error);
    }
});

/**
 * POST /api/admin/stops
 * Create a new stop
 */
router.post('/stops', authenticate, authorize('admin'), (req, res, next) => {
    try {
        const { routeId, name, latitude, longitude, sequenceOrder, distanceFromPrevious } = req.body;

        if (!routeId || !name || !latitude || !longitude || !sequenceOrder) {
            return res.status(400).json({
                success: false,
                message: 'Missing required fields'
            });
        }

        const result = db.execute(
            `INSERT INTO stops (route_id, name, latitude, longitude, sequence_order, distance_from_previous)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [routeId, name, latitude, longitude, sequenceOrder, distanceFromPrevious || 0]
        );

        attendanceLockService.initializeRouteGraphs();

        res.json({
            success: true,
            data: {
                id: result.lastInsertRowid,
                message: 'Stop created successfully'
            }
        });
    } catch (error) {
        next(error);
    }
});

/**
 * GET /api/admin/users
 * Get all users
 */
router.get('/users', authenticate, authorize('admin'), (req, res, next) => {
    try {
        const { role } = req.query;

        let query = 'SELECT id, username, role, full_name, email, phone, created_at FROM users';
        const params = [];

        if (role) {
            query += ' WHERE role = ?';
            params.push(role);
        }

        query += ' ORDER BY created_at DESC';

        const users = db.query(query, params);

        res.json({
            success: true,
            data: users
        });
    } catch (error) {
        next(error);
    }
});

/**
 * GET /api/admin/intelligence
 * RouteLock Sustainability Intelligence Engine: Demand, Boarding Probability & Eco Recommendations
 */
router.get('/intelligence', authenticate, authorize('admin'), async (req, res, next) => {
    try {
        const report = await sustainabilityIntelligenceService.getFullIntelligenceReport();
        res.json({
            success: true,
            data: report
        });
    } catch (error) {
        next(error);
    }
});

/**
 * POST /api/admin/intelligence/decision
 * Record human-approved or dismissed fleet sustainability recommendation
 */
router.post('/intelligence/decision', authenticate, authorize('admin'), (req, res, next) => {
    try {
        const { routeId, recommendation, decision } = req.body || {};
        if (!routeId || !['approved', 'dismissed'].includes(decision)) {
            return res.status(400).json({
                success: false,
                message: 'routeId and valid decision (approved/dismissed) are required'
            });
        }

        sustainabilityIntelligenceService.recordRecommendationDecision(
            routeId,
            recommendation || '',
            decision,
            req.user.id
        );

        res.json({
            success: true,
            message: `Recommendation ${decision} for ${routeId}`
        });
    } catch (error) {
        next(error);
    }
});

/**
 * POST /api/admin/users
 * D5: Create a student, driver, or admin user
 */
router.post('/users', authenticate, authorize('admin'), async (req, res, next) => {
    try {
        const { username, password, role, fullName, email, phone, stopId } = req.body || {};
        if (!username || !password || !['student', 'driver', 'admin'].includes(role)) {
            return res.status(400).json({
                success: false,
                message: 'Valid username, password, and role (student/driver/admin) are required'
            });
        }

        const created = await authService.register({
            username: username.trim(),
            password,
            role,
            full_name: fullName || username.trim(),
            email: email || null,
            phone: phone || null
        });

        if (role === 'student' && stopId) {
            db.execute(
                'INSERT OR REPLACE INTO student_stops (student_id, stop_id) VALUES (?, ?)',
                [created.id, stopId]
            );
        }

        res.status(201).json({ success: true, data: created });
    } catch (error) {
        if (error.message === 'Username already exists') {
            return res.status(409).json({ success: false, message: error.message });
        }
        next(error);
    }
});

/**
 * POST /api/admin/buses
 * D5: Create a new bus and assign to a route (and optional driver)
 */
router.post('/buses', authenticate, authorize('admin'), (req, res, next) => {
    try {
        const { busNumber, routeId, driverId } = req.body || {};
        if (!busNumber || !routeId) {
            return res.status(400).json({
                success: false,
                message: 'busNumber and routeId are required'
            });
        }

        const result = db.execute(
            `INSERT INTO buses (bus_number, route_id, driver_id, status) VALUES (?, ?, ?, 'idle')`,
            [busNumber.trim(), routeId, driverId || null]
        );

        res.status(201).json({
            success: true,
            data: { id: result.lastInsertRowid, busNumber: busNumber.trim(), routeId, driverId: driverId || null }
        });
    } catch (error) {
        if (error.message && error.message.includes('UNIQUE')) {
            return res.status(409).json({ success: false, message: 'Bus number already exists' });
        }
        next(error);
    }
});

/**
 * PUT /api/admin/buses/:id/assign
 * D5: Assign or reassign a driver and/or route to a bus
 */
router.put('/buses/:id/assign', authenticate, authorize('admin'), (req, res, next) => {
    try {
        const busId = parseInt(req.params.id, 10);
        const { driverId, routeId } = req.body || {};

        const bus = db.queryOne('SELECT id, route_id, driver_id FROM buses WHERE id = ?', [busId]);
        if (!bus) {
            return res.status(404).json({ success: false, message: 'Bus not found' });
        }

        db.execute(
            'UPDATE buses SET driver_id = ?, route_id = ? WHERE id = ?',
            [driverId !== undefined ? (driverId || null) : bus.driver_id, routeId || bus.route_id, busId]
        );

        res.json({ success: true, message: 'Bus assignment updated' });
    } catch (error) {
        next(error);
    }
});

function escapeCsvCell(value) {
    if (value === null || value === undefined) return '';
    let str = String(value);
    // Neutralize spreadsheet formula prefixes
    if (/^[=+\-@]/.test(str)) {
        str = `'${str}`;
    }
    if (/[",\r\n]/.test(str)) {
        return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
}

function buildCsv(headers, rows) {
    const lines = [headers.map(escapeCsvCell).join(',')];
    for (const row of rows) {
        lines.push(row.map(escapeCsvCell).join(','));
    }
    return `${lines.join('\r\n')}\r\n`;
}

/**
 * GET /api/admin/reports/attendance.csv
 * B1: Export attendance intention vs actual driver boarding verification as CSV
 */
router.get('/reports/attendance.csv', authenticate, authorize('admin'), (req, res, next) => {
    try {
        const rawDate = typeof req.query.date === 'string' ? req.query.date.trim() : '';
        const targetDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : getLocalDateIST();

        const rows = db.query(
            `SELECT a.date, r.name AS route_name, b.bus_number, s.name AS stop_name,
                    u.username AS student_username, u.full_name AS student_name,
                    a.status AS intention_status, a.is_locked,
                    CASE
                        WHEN a.verified_boarded = 1 THEN 'boarded'
                        WHEN a.verified_boarded = 0 THEN 'no-show'
                        ELSE 'unverified'
                    END AS boarding_verification,
                    a.verified_at, a.confirmed_at
             FROM attendance a
             JOIN users u ON a.student_id = u.id
             JOIN stops s ON a.stop_id = s.id
             JOIN routes r ON s.route_id = r.id
             LEFT JOIN trips t ON a.trip_id = t.id
             LEFT JOIN buses b ON t.bus_id = b.id
             WHERE a.date = ?
             ORDER BY r.name, s.sequence_order, u.full_name`,
            [targetDate]
        );

        const headers = [
            'Date',
            'Route',
            'Bus Number',
            'Stop',
            'Student Username',
            'Student Name',
            'Intention Status',
            'Locked',
            'Boarding Verification',
            'Verified At',
            'Confirmed At'
        ];

        const csvRows = rows.map((r) => [
            r.date,
            r.route_name,
            r.bus_number || 'Unassigned',
            r.stop_name,
            r.student_username,
            r.student_name || r.student_username,
            r.intention_status,
            r.is_locked ? 'yes' : 'no',
            r.boarding_verification,
            r.verified_at || '',
            r.confirmed_at || ''
        ]);

        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="attendance-${targetDate}.csv"`);
        res.send(buildCsv(headers, csvRows));
    } catch (error) {
        next(error);
    }
});

/**
 * GET /api/admin/reports/trips.csv
 * B1: Export recent trip operations and attendance/boarding counts as CSV
 */
router.get('/reports/trips.csv', authenticate, authorize('admin'), (req, res, next) => {
    try {
        const rows = db.query(
            `SELECT t.id, b.bus_number, r.name AS route_name,
                    COALESCE(u.full_name, u.username) AS driver_name,
                    t.status, t.started_at, t.ended_at, t.delay_minutes, t.breakdown_reported,
                    SUM(CASE WHEN a.status = 'present' THEN 1 ELSE 0 END) AS present_intents,
                    SUM(CASE WHEN a.verified_boarded = 1 THEN 1 ELSE 0 END) AS verified_boarded,
                    SUM(CASE WHEN a.verified_boarded = 0 THEN 1 ELSE 0 END) AS verified_no_shows
             FROM trips t
             JOIN buses b ON t.bus_id = b.id
             JOIN routes r ON t.route_id = r.id
             JOIN users u ON t.driver_id = u.id
             LEFT JOIN attendance a ON a.trip_id = t.id
             GROUP BY t.id
             ORDER BY t.started_at DESC
             LIMIT 200`
        );

        const headers = [
            'Trip ID',
            'Bus Number',
            'Route',
            'Driver',
            'Status',
            'Started At',
            'Ended At',
            'Delay (min)',
            'Breakdown Reported',
            'Present Intents',
            'Verified Boarded',
            'Verified No-Shows'
        ];

        const csvRows = rows.map((r) => [
            r.id,
            r.bus_number,
            r.route_name,
            r.driver_name,
            r.status,
            r.started_at,
            r.ended_at || '',
            r.delay_minutes || 0,
            r.breakdown_reported ? 'yes' : 'no',
            r.present_intents || 0,
            r.verified_boarded || 0,
            r.verified_no_shows || 0
        ]);

        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="trips-report-${getLocalDateIST()}.csv"`);
        res.send(buildCsv(headers, csvRows));
    } catch (error) {
        next(error);
    }
});

/**
 * GET /api/admin/health
 * B2: Operational health & GPS anomaly telemetry
 */
router.get('/health', authenticate, authorize('admin'), (req, res, next) => {
    try {
        const health = gpsAnomalyService.getOperationalHealth();
        res.json({ success: true, data: health });
    } catch (error) {
        next(error);
    }
});

module.exports = router;
