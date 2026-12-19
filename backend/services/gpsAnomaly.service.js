/**
 * GPS Anomaly Detection & Operational Health Service
 * Flags impossible GPS speed jumps / out-of-range coordinates without breaking normal tracking,
 * and exposes operational health telemetry for the Admin dashboard.
 */

const { getInstance } = require('./database.service');
const cacheService = require('./cache.service');

const db = getInstance();

const MAX_PLAUSIBLE_SPEED_KMH = 130;
const ANOMALY_LOG_COOLDOWN_MS = 60 * 1000;
const STALE_GPS_THRESHOLD_SECONDS = 120;

const lastPingByBus = new Map();
const lastAnomalyLogByBus = new Map();
const startedAtMs = Date.now();

function haversineMeters(lat1, lng1, lat2, lng2) {
    const toRad = (deg) => (deg * Math.PI) / 180;
    const R = 6371000;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function isValidCoordinate(latitude, longitude) {
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return false;
    if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) return false;
    if (latitude === 0 && longitude === 0) return false;
    return true;
}

/**
 * Inspect an incoming GPS coordinate for a bus/trip.
 * Returns { valid, anomalous, reason, speedKmh, distanceM }.
 */
function inspectLocationPing({ busId, tripId, latitude, longitude, timestampMs = Date.now() }) {
    if (!isValidCoordinate(latitude, longitude)) {
        return { valid: false, anomalous: true, reason: 'invalid_coordinates', speedKmh: null, distanceM: null };
    }

    const prev = lastPingByBus.get(busId);
    lastPingByBus.set(busId, { latitude, longitude, timestampMs });

    if (!prev) {
        return { valid: true, anomalous: false, reason: null, speedKmh: 0, distanceM: 0 };
    }

    const dtSeconds = (timestampMs - prev.timestampMs) / 1000;
    if (dtSeconds < 2 || dtSeconds > 600) {
        return { valid: true, anomalous: false, reason: null, speedKmh: null, distanceM: null };
    }

    const distanceM = haversineMeters(prev.latitude, prev.longitude, latitude, longitude);
    const speedKmh = (distanceM / 1000) / (dtSeconds / 3600);

    if (speedKmh > MAX_PLAUSIBLE_SPEED_KMH && distanceM > 300) {
        const lastLog = lastAnomalyLogByBus.get(busId) || 0;
        if (timestampMs - lastLog >= ANOMALY_LOG_COOLDOWN_MS && tripId) {
            lastAnomalyLogByBus.set(busId, timestampMs);
            try {
                db.execute(
                    `INSERT INTO logs (trip_id, event_type, description, metadata)
                     VALUES (?, 'gps_anomaly', ?, ?)`,
                    [
                        tripId,
                        `GPS jump detected: ${Math.round(distanceM)}m in ${dtSeconds.toFixed(1)}s (${Math.round(speedKmh)} km/h)`,
                        JSON.stringify({ busId, distanceM: Math.round(distanceM), dtSeconds: Number(dtSeconds.toFixed(1)), speedKmh: Math.round(speedKmh) })
                    ]
                );
            } catch (err) {
                console.warn('GPS anomaly log insert skipped:', err.message);
            }
        }
        return {
            valid: true,
            anomalous: true,
            reason: 'speed_jump',
            speedKmh: Math.round(speedKmh),
            distanceM: Math.round(distanceM)
        };
    }

    return {
        valid: true,
        anomalous: false,
        reason: null,
        speedKmh: Math.round(speedKmh),
        distanceM: Math.round(distanceM)
    };
}

function getOperationalHealth(activeConnectionsCount = 0) {
    let dbStatus = 'ok';
    let activeTripsCount = 0;
    let staleGpsBuses = [];
    let recentAnomaliesCount = 0;

    try {
        activeTripsCount = db.queryOne("SELECT COUNT(*) as count FROM trips WHERE status = 'active'")?.count || 0;
        staleGpsBuses = db.query(
            `SELECT b.id, b.bus_number, b.route_id, b.last_updated
             FROM buses b
             JOIN trips t ON b.id = t.bus_id AND t.status = 'active'
             WHERE b.last_updated IS NULL
                OR (strftime('%s', 'now') - strftime('%s', b.last_updated)) > ?`,
            [STALE_GPS_THRESHOLD_SECONDS]
        );
        recentAnomaliesCount = db.queryOne(
            `SELECT COUNT(*) as count FROM logs
             WHERE event_type = 'gps_anomaly'
               AND created_at >= datetime('now', '-24 hours')`
        )?.count || 0;
    } catch (err) {
        dbStatus = 'error';
    }

    return {
        uptimeSeconds: Math.round((Date.now() - startedAtMs) / 1000),
        dbStatus,
        cacheMode: cacheService.redisConnected ? 'redis' : 'memory',
        activeConnectionsCount,
        activeTripsCount,
        staleGpsCount: staleGpsBuses.length,
        staleGpsBuses,
        recentAnomaliesCount
    };
}

module.exports = {
    inspectLocationPing,
    getOperationalHealth
};
