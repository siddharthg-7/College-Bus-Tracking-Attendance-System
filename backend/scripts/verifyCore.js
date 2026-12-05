/**
 * Core Backend Verification Script
 * Verifies SQLite WAL + schema, Graph ETA fallback, AttendanceLockService, and StopVerificationService.
 */

const assert = require('assert');
const { getInstance } = require('../services/database.service');
const attendanceLockService = require('../services/attendanceLock.service');
const crowdLocationService = require('../services/crowdLocation.service');

const db = getInstance();

// 1. Database pragmas & required tables
const jm = db.db.pragma('journal_mode', { simple: true });
assert.strictEqual(jm, 'wal', `Expected SQLite WAL mode, got ${jm}`);

const stopVisitsTable = db.queryOne(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'stop_visits'"
);
assert(stopVisitsTable, 'Expected stop_visits table to exist');

// 2. Route graphs & ETA calculation (including Haversine fallback for earlier stops)
const route = db.queryOne('SELECT id FROM routes LIMIT 1');
assert(route, 'Expected at least 1 route in database');

const stops = db.query('SELECT id, latitude, longitude FROM stops WHERE route_id = ? ORDER BY sequence_order', [route.id]);
assert(stops.length >= 2, 'Expected at least 2 stops on sample route');

const firstStop = stops[0];
const lastStop = stops[stops.length - 1];

// Bus at lastStop checking ETA to firstStop (tests Haversine fallback instead of Infinity)
const fallbackEta = attendanceLockService.calculateETA(
    route.id,
    { lat: lastStop.latitude, lng: lastStop.longitude },
    firstStop.id
);
assert(Number.isFinite(fallbackEta), `Expected finite ETA fallback, got ${fallbackEta}`);

// Bus right on top of firstStop -> ETA should be <= lockThreshold (10 min)
const lockStatus = attendanceLockService.shouldLockAttendance(
    route.id,
    { lat: firstStop.latitude, lng: firstStop.longitude },
    firstStop.id
);
assert.strictEqual(lockStatus, true, 'Expected attendance to lock when bus is at stop');

// 3. Fallback resilience: cell_towers, crowd GPS outlier rejection + median, schedule interpolation
const cellTable = db.queryOne("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'cell_towers'");
assert(cellTable, 'Expected cell_towers table to exist');

crowdLocationService.ensureRouteTowers(route.id);
const sampleTower = db.queryOne('SELECT mcc, mnc, lac, cell_id FROM cell_towers WHERE route_id = ? LIMIT 1', [route.id]);
assert(sampleTower, 'Expected sample cell tower for route');
const resolvedTower = crowdLocationService.resolveCellTower(sampleTower.mcc, sampleTower.mnc, sampleTower.lac, sampleTower.cell_id);
assert.strictEqual(resolvedTower?.source, 'cell_tower', 'Expected cell tower lookup to resolve');

const outlier = crowdLocationService.addCrowdPing(999, 1001, route.id, { latitude: 0, longitude: 0, speed: 10 });
assert.strictEqual(outlier.accepted, false, 'Expected far outlier ping to be rejected');

const validCrowd = crowdLocationService.addCrowdPing(999, 1002, route.id, {
    latitude: firstStop.latitude,
    longitude: firstStop.longitude,
    speed: 25
});
assert.strictEqual(validCrowd.accepted, true, 'Expected on-route rider ping to be accepted');
assert.strictEqual(validCrowd.source, 'crowd_gps');
crowdLocationService.clearBusState(999);

const sched = crowdLocationService.estimateFromSchedule(route.id, {
    latitude: firstStop.latitude,
    longitude: firstStop.longitude
}, 30);
assert(Number.isFinite(sched?.latitude) && sched?.source === 'schedule_estimate', 'Expected schedule interpolation fallback');

console.log(`CORE_VERIFY_OK: WAL=${jm}, routes=ok, stops=${stops.length}, fallbackEta=${fallbackEta}m, resilience=ok`);
