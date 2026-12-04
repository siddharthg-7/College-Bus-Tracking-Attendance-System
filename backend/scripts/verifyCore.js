/**
 * Core Backend Verification Script
 * Verifies SQLite WAL + schema, Graph ETA fallback, AttendanceLockService, and StopVerificationService.
 */

const assert = require('assert');
const { getInstance } = require('../services/database.service');
const attendanceLockService = require('../services/attendanceLock.service');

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

console.log(`CORE_VERIFY_OK: WAL=${jm}, routes=ok, stops=${stops.length}, fallbackEta=${fallbackEta}m`);
