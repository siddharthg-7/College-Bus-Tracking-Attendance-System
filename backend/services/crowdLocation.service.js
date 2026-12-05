/**
 * Multi-Source Fallback Location Service
 * Implements Tier 2 (Crowdsourced Student GPS), Tier 3 (Schedule Dead-Reckoning),
 * and Cell-Tower-to-Route lookup without disturbing primary Driver GPS flow.
 */

const { getInstance } = require('./database.service');
const { haversineDistance } = require('../utils/haversine');

const DRIVER_STALE_MS = 20000;
const CROWD_WINDOW_MS = 30000;
const ROUTE_CORRIDOR_MAX_METERS = 500;

function median(values) {
    if (!values.length) return 0;
    const sorted = [...values].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 !== 0
        ? sorted[mid]
        : (sorted[mid - 1] + sorted[mid]) / 2;
}

class CrowdLocationService {
    constructor() {
        this.db = getInstance();
        this.lastDriverPing = new Map(); // busId -> { timestamp, latitude, longitude, routeId, tripId }
        this.crowdPings = new Map(); // busId -> Map<studentId, { latitude, longitude, speed, timestamp }>
    }

    recordDriverPing(busId, data) {
        this.lastDriverPing.set(busId, {
            ...data,
            timestamp: Date.now()
        });
    }

    markDriverStale(busId) {
        const existing = this.lastDriverPing.get(busId);
        if (existing) {
            existing.timestamp = Date.now() - DRIVER_STALE_MS - 5000;
        } else {
            this.lastDriverPing.set(busId, { timestamp: Date.now() - DRIVER_STALE_MS - 5000 });
        }
    }

    isDriverStale(busId, thresholdMs = DRIVER_STALE_MS) {
        const last = this.lastDriverPing.get(busId);
        if (!last) return true;
        return Date.now() - last.timestamp > thresholdMs;
    }

    clearBusState(busId) {
        this.lastDriverPing.delete(busId);
        this.crowdPings.delete(busId);
    }

    /**
     * Validate and aggregate anonymized rider GPS pings for a bus.
     * Rejects coordinates > 500m from the route corridor.
     */
    addCrowdPing(busId, studentId, routeId, { latitude, longitude, speed = 0 }) {
        if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
            return { accepted: false, reason: 'Invalid coordinates' };
        }

        const stops = this.db.query(
            'SELECT latitude, longitude FROM stops WHERE route_id = ?',
            [routeId]
        );
        if (!stops.length) {
            return { accepted: false, reason: 'Route stops not found' };
        }

        const minDist = Math.min(
            ...stops.map((s) => haversineDistance(latitude, longitude, s.latitude, s.longitude))
        );
        if (minDist > ROUTE_CORRIDOR_MAX_METERS) {
            return { accepted: false, reason: 'Rider outside route corridor' };
        }

        if (!this.crowdPings.has(busId)) {
            this.crowdPings.set(busId, new Map());
        }
        const busMap = this.crowdPings.get(busId);
        const now = Date.now();
        busMap.set(studentId, { latitude, longitude, speed: Number(speed) || 0, timestamp: now });

        // Prune expired pings
        for (const [sid, ping] of busMap.entries()) {
            if (now - ping.timestamp > CROWD_WINDOW_MS) {
                busMap.delete(sid);
            }
        }

        const active = Array.from(busMap.values());
        return {
            accepted: true,
            busId,
            routeId,
            latitude: median(active.map((p) => p.latitude)),
            longitude: median(active.map((p) => p.longitude)),
            speed: Math.round(median(active.map((p) => p.speed))),
            contributors: active.length,
            source: 'crowd_gps',
            timestamp: new Date(now).toISOString()
        };
    }

    /**
     * Ensure sample cell tower mappings exist for a route so Android/demo lookups resolve cleanly.
     */
    ensureRouteTowers(routeId) {
        const existing = this.db.queryOne(
            'SELECT id FROM cell_towers WHERE route_id = ? LIMIT 1',
            [routeId]
        );
        if (existing) return;

        const stops = this.db.query(
            'SELECT id, latitude, longitude, sequence_order FROM stops WHERE route_id = ? ORDER BY sequence_order',
            [routeId]
        );
        stops.forEach((stop, idx) => {
            const cellId = 40100 + stop.id;
            const lac = 1000 + (idx + 1);
            this.db.execute(
                `INSERT OR IGNORE INTO cell_towers (mcc, mnc, lac, cell_id, route_id, stop_id, latitude, longitude)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                [404, 49, lac, cellId, routeId, stop.id, stop.latitude, stop.longitude]
            );
        });
    }

    /**
     * Resolve MCC/MNC/LAC/CellID to mapped route coordinates.
     */
    resolveCellTower(mcc, mnc, lac, cellId) {
        const tower = this.db.queryOne(
            `SELECT ct.*, s.name as stop_name
             FROM cell_towers ct
             LEFT JOIN stops s ON s.id = ct.stop_id
             WHERE ct.mcc = ? AND ct.mnc = ? AND ct.lac = ? AND ct.cell_id = ?`,
            [mcc, mnc, lac, cellId]
        );
        if (!tower) return null;
        return {
            latitude: tower.latitude,
            longitude: tower.longitude,
            routeId: tower.route_id,
            stopId: tower.stop_id,
            stopName: tower.stop_name || null,
            source: 'cell_tower'
        };
    }

    /**
     * Estimate bus coordinates along route stops using elapsed time and average speed (30 km/h).
     */
    estimateFromSchedule(routeId, lastKnown, elapsedSeconds = 30) {
        const stops = this.db.query(
            'SELECT id, name, latitude, longitude, sequence_order FROM stops WHERE route_id = ? ORDER BY sequence_order',
            [routeId]
        );
        if (!stops.length) return null;

        let anchorIdx = 0;
        if (lastKnown && Number.isFinite(lastKnown.latitude) && Number.isFinite(lastKnown.longitude)) {
            let bestDist = Infinity;
            stops.forEach((s, idx) => {
                const d = haversineDistance(lastKnown.latitude, lastKnown.longitude, s.latitude, s.longitude);
                if (d < bestDist) {
                    bestDist = d;
                    anchorIdx = idx;
                }
            });
        }

        const nextIdx = Math.min(anchorIdx + 1, stops.length - 1);
        const a = stops[anchorIdx];
        const b = stops[nextIdx];
        if (anchorIdx === nextIdx) {
            return {
                latitude: a.latitude,
                longitude: a.longitude,
                speed: 0,
                source: 'schedule_estimate'
            };
        }

        const segMeters = Math.max(haversineDistance(a.latitude, a.longitude, b.latitude, b.longitude), 1);
        const speedMps = (30 * 1000) / 3600; // 30 km/h
        const t = Math.min(Math.max((elapsedSeconds * speedMps) / segMeters, 0.1), 0.95);

        return {
            latitude: a.latitude + (b.latitude - a.latitude) * t,
            longitude: a.longitude + (b.longitude - a.longitude) * t,
            speed: 30,
            source: 'schedule_estimate'
        };
    }
}

module.exports = new CrowdLocationService();
