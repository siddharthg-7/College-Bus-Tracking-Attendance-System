/**
 * Attendance Lock Service
 * Implements the core attendance locking algorithm based on ETA
 */

const { getInstance } = require('./database.service');
const Graph = require('../dataStructures/Graph');
const HashMap = require('../dataStructures/HashMap');
const googleRoutesEtaService = require('./googleRoutesEta.service');
const { getLocalDateIST } = require('../utils/date');

class AttendanceLockService {
    constructor() {
        this.db = getInstance();
        this.routeGraphs = new HashMap(); // routeId -> Graph
        this.lockThreshold = parseInt(process.env.ATTENDANCE_LOCK_THRESHOLD) || 10; // minutes
        this.initializeRouteGraphs();
    }

    /**
     * Initialize route graphs from database
     * Builds adjacency list representation of all routes
     */
    initializeRouteGraphs() {
        const routes = this.db.query('SELECT id FROM routes WHERE is_active = 1');

        routes.forEach(route => {
            const graph = new Graph();

            // Get all stops for this route, ordered by sequence
            const stops = this.db.query(
                `SELECT id, name, latitude, longitude, sequence_order, distance_from_previous
                 FROM stops WHERE route_id = ? ORDER BY sequence_order`,
                [route.id]
            );

            // Add stops as vertices
            stops.forEach(stop => {
                graph.addStop(stop.id, {
                    name: stop.name,
                    latitude: stop.latitude,
                    longitude: stop.longitude,
                    sequence: stop.sequence_order
                });
            });

            // Add edges between consecutive stops
            for (let i = 0; i < stops.length - 1; i++) {
                const currentStop = stops[i];
                const nextStop = stops[i + 1];

                // Use distance_from_previous as weight
                const weight = nextStop.distance_from_previous || 2.0; // default 2km

                graph.addRoute(currentStop.id, nextStop.id, weight, false);
            }

            this.routeGraphs.set(route.id, graph);
        });

        console.log(`📊 Initialized ${this.routeGraphs.getSize()} route graphs`);
    }

    /**
     * Calculate ETA to a specific stop
     * @param {number} routeId - Route ID
     * @param {Object} currentLocation - { lat, lng }
     * @param {number} targetStopId - Target stop ID
     * @returns {number} - ETA in minutes
     */
    calculateETA(routeId, currentLocation, targetStopId) {
        const graph = this.routeGraphs.get(routeId);

        if (!graph) {
            console.error(`Route graph not found for route ${routeId}`);
            return Infinity;
        }

        return graph.calculateETA(currentLocation, targetStopId, 30); // 30 km/h avg speed
    }

    /**
     * Check if attendance should be locked for a stop
     * @param {number} routeId - Route ID
     * @param {Object} currentLocation - Current bus location
     * @param {number} stopId - Stop ID to check
     * @returns {boolean} - True if attendance should be locked
     */
    shouldLockAttendance(routeId, currentLocation, stopId) {
        const eta = this.calculateETA(routeId, currentLocation, stopId);
        return eta <= this.lockThreshold;
    }

    /**
     * Get all stops with their lock status for a route
     * @param {number} routeId - Route ID
     * @param {Object} currentLocation - Current bus location
     * @returns {Array} - Array of stops with ETA and lock status
     */
    getStopsWithLockStatus(routeId, currentLocation) {
        const graph = this.routeGraphs.get(routeId);

        if (!graph) {
            return [];
        }

        const stops = graph.getAllStops();

        return stops.map(stop => {
            const eta = this.calculateETA(routeId, currentLocation, stop.id);
            const isLocked = eta <= this.lockThreshold;

            return {
                stopId: stop.id,
                name: stop.name,
                latitude: stop.latitude,
                longitude: stop.longitude,
                eta: eta === Infinity ? null : eta,
                isLocked,
                lockThreshold: this.lockThreshold
            };
        });
    }

    /**
     * Get all stops with their lock status for a route (traffic-aware when available)
     */
    async getStopsWithLockStatusWithTraffic(routeId, currentLocation, tripId = null) {
        const graph = this.routeGraphs.get(routeId);
        if (!graph) {
            return { stopsStatus: [], etaSource: 'dijkstra' };
        }

        const orderedStops = graph
            .getAllStops()
            .sort((a, b) => (a.sequence ?? 0) - (b.sequence ?? 0));

        // Load visited stops for the active trip today (if any)
        const visitedStopIds = new Set();
        if (tripId) {
            try {
                const today = new Date().toISOString().split('T')[0];
                const visitedRows = this.db.query(
                    `SELECT stop_id FROM stop_visits WHERE trip_id = ? AND date = ?`,
                    [tripId, today]
                );
                visitedRows.forEach((r) => visitedStopIds.add(r.stop_id));
            } catch {
                // Ignore if stop_visits table isn't populated
            }
        }

        const trafficResult = await googleRoutesEtaService.getTrafficStopETAs(
            routeId,
            currentLocation,
            orderedStops,
            visitedStopIds
        );

        const etaSource = trafficResult?.source || 'dijkstra';
        const stopsStatus = orderedStops.map((stop) => {
            const trafficEntry = trafficResult?.etaByStopId?.get(stop.id);
            let fallbackEta = this.calculateETA(routeId, currentLocation, stop.id);

            // If Dijkstra returned Infinity (stop earlier than nearestStop) and not visited,
            // fall back to direct Haversine ETA at 30 km/h instead of null
            if (fallbackEta === Infinity && !visitedStopIds.has(stop.id)) {
                const directKm = graph.haversineDistance(
                    currentLocation.lat,
                    currentLocation.lng,
                    stop.latitude,
                    stop.longitude
                );
                fallbackEta = Math.round((directKm / 30) * 60);
            }

            const eta = trafficEntry !== undefined
                ? trafficEntry.eta
                : (visitedStopIds.has(stop.id) ? 0 : fallbackEta);

            const visited = Boolean(trafficEntry?.visited || visitedStopIds.has(stop.id));
            const isLocked = visited || (eta !== null && eta <= this.lockThreshold);

            return {
                stopId: stop.id,
                name: stop.name,
                latitude: stop.latitude,
                longitude: stop.longitude,
                sequence: stop.sequence,
                eta,
                staticEta: trafficEntry?.staticEta ?? eta,
                trafficDelayMin: trafficEntry?.trafficDelayMin ?? 0,
                visited,
                etaSource,
                isLocked,
                lockThreshold: this.lockThreshold
            };
        });

        return { stopsStatus, etaSource };
    }

    /**
     * Calculate single-stop traffic-aware ETA (falls back to Dijkstra)
     */
    async calculateTrafficETA(routeId, currentLocation, targetStopId, tripId = null) {
        const { stopsStatus } = await this.getStopsWithLockStatusWithTraffic(routeId, currentLocation, tripId);
        const match = stopsStatus.find((s) => s.stopId === targetStopId);
        if (match && match.eta !== null) {
            return match.eta;
        }
        return this.calculateETA(routeId, currentLocation, targetStopId);
    }

    /**
     * Apply attendance locks in database for a computed stopsStatus array
     */
    _applyLocks(stopsStatus) {
        const today = getLocalDateIST();

        stopsStatus.forEach(stop => {
            if (stop.isLocked) {
                this.db.execute(
                    `UPDATE attendance 
                     SET is_locked = 1 
                     WHERE stop_id = ? AND date = ? AND is_locked = 0`,
                    [stop.stopId, today]
                );
            }
        });

        return stopsStatus;
    }

    /**
     * Update attendance lock status in database (sync Dijkstra)
     */
    updateAttendanceLocks(tripId, routeId, currentLocation) {
        const stopsStatus = this.getStopsWithLockStatus(routeId, currentLocation);
        return this._applyLocks(stopsStatus);
    }

    /**
     * Update attendance lock status using Google Traffic-aware ETAs (with Dijkstra fallback)
     */
    async updateAttendanceLocksWithTraffic(tripId, routeId, currentLocation) {
        const { stopsStatus, etaSource } = await this.getStopsWithLockStatusWithTraffic(routeId, currentLocation, tripId);
        this._applyLocks(stopsStatus);
        return { stopsStatus, etaSource };
    }

    /**
     * Check real-time lock state for a stop even if no attendance row exists yet today.
     */
    checkActiveLockForStop(routeId, stopId, tripId = null) {
        const today = getLocalDateIST();

        if (tripId) {
            const visited = this.db.queryOne(
                `SELECT id FROM stop_visits WHERE trip_id = ? AND stop_id = ? AND date = ?`,
                [tripId, stopId, today]
            );
            if (visited) {
                return { locked: true, reason: 'Bus has already passed your stop. Attendance is locked.' };
            }
        }

        if (routeId) {
            const activeBus = this.db.queryOne(
                `SELECT current_lat, current_lng FROM buses
                 WHERE route_id = ? AND status = 'active' AND current_lat IS NOT NULL AND current_lng IS NOT NULL`,
                [routeId]
            );
            if (activeBus) {
                const eta = this.calculateETA(
                    routeId,
                    { lat: activeBus.current_lat, lng: activeBus.current_lng },
                    stopId
                );
                if (Number.isFinite(eta) && eta <= this.lockThreshold) {
                    return {
                        locked: true,
                        eta,
                        reason: 'Attendance is locked. Bus is within 10 minutes of your stop.'
                    };
                }
            }
        }

        return { locked: false };
    }

    /**
     * Confirm or update student attendance ('present' or 'absent') without creating duplicates
     * @param {number} studentId - Student ID
     * @param {number} stopId - Stop ID
     * @param {number|null} tripId - Current trip ID
     * @param {string} status - 'present' | 'absent'
     * @param {string|null} routeId - Route ID for live lock enforcement
     * @returns {Object} - Success status and message
     */
    confirmAttendance(studentId, stopId, tripId, status = 'present', routeId = null) {
        const today = getLocalDateIST();

        const attendance = this.db.queryOne(
            `SELECT id, is_locked FROM attendance 
             WHERE student_id = ? AND date = ?
             ORDER BY id DESC LIMIT 1`,
            [studentId, today]
        );

        if (attendance && attendance.is_locked) {
            return {
                success: false,
                message: 'Attendance is locked. Bus is too close to your stop.'
            };
        }

        // Enforce live ETA / stop-visit lock even if no attendance row exists yet today
        const resolvedRouteId = routeId || this.db.queryOne('SELECT route_id FROM stops WHERE id = ?', [stopId])?.route_id;
        const liveLock = this.checkActiveLockForStop(resolvedRouteId, stopId, tripId);
        if (liveLock.locked) {
            return {
                success: false,
                message: liveLock.reason
            };
        }

        if (!attendance) {
            this.db.execute(
                `INSERT INTO attendance (student_id, stop_id, trip_id, date, status, confirmed_at, is_locked)
                 VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP, 0)`,
                [studentId, stopId, tripId, today, status]
            );
        } else {
            this.db.execute(
                `UPDATE attendance 
                 SET status = ?, stop_id = ?, confirmed_at = CURRENT_TIMESTAMP, trip_id = COALESCE(?, trip_id)
                 WHERE id = ?`,
                [status, stopId, tripId, attendance.id]
            );
            // Clean up any legacy duplicate rows for the same student & day
            this.db.execute(
                `DELETE FROM attendance WHERE student_id = ? AND date = ? AND id != ?`,
                [studentId, today, attendance.id]
            );
        }

        return {
            success: true,
            message: status === 'present'
                ? 'Attendance confirmed successfully'
                : 'Marked as absent'
        };
    }

    /**
     * Get student count per stop for driver manifest
     * @param {number} routeId - Route ID
     * @param {string} date - Date (YYYY-MM-DD)
     * @returns {Array} - Stops with student counts
     */
    getStudentCountsPerStop(routeId, date = null) {
        const today = date || new Date().toISOString().split('T')[0];

        const query = `
            SELECT 
                s.id as stop_id,
                s.name as stop_name,
                s.sequence_order,
                COUNT(DISTINCT CASE WHEN a.status = 'present' THEN a.student_id END) as present_count,
                COUNT(DISTINCT CASE WHEN a.status = 'absent' THEN a.student_id END) as absent_count,
                COUNT(DISTINCT a.student_id) as total_students
            FROM stops s
            LEFT JOIN attendance a ON s.id = a.stop_id AND a.date = ?
            WHERE s.route_id = ?
            GROUP BY s.id, s.name, s.sequence_order
            ORDER BY s.sequence_order
        `;

        return this.db.query(query, [today, routeId]);
    }

    /**
     * Get attendance status for a student
     * @param {number} studentId - Student ID
     * @param {string} date - Date (YYYY-MM-DD)
     * @returns {Object} - Attendance details
     */
    getStudentAttendance(studentId, date = null) {
        const today = date || new Date().toISOString().split('T')[0];

        return this.db.queryOne(
            `SELECT a.*, s.name as stop_name, s.latitude, s.longitude
             FROM attendance a
             JOIN stops s ON a.stop_id = s.id
             WHERE a.student_id = ? AND a.date = ?
             ORDER BY a.id DESC LIMIT 1`,
            [studentId, today]
        );
    }

    /**
     * Reload route graphs (call after route/stop changes)
     */
    reloadRouteGraphs() {
        this.routeGraphs.clear();
        this.initializeRouteGraphs();
    }
}

module.exports = new AttendanceLockService();
