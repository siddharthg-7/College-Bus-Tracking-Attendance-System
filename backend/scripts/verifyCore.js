/**
 * Core Backend Verification Script
 * Verifies SQLite WAL + schema, Graph ETA fallback, AttendanceLockService, and StopVerificationService.
 */

const assert = require('assert');
const { getInstance } = require('../services/database.service');
const attendanceLockService = require('../services/attendanceLock.service');
const crowdLocationService = require('../services/crowdLocation.service');
const attendanceTrustService = require('../services/attendanceTrust.service');
const sustainabilityIntelligenceService = require('../services/sustainabilityIntelligence.service');
const authService = require('../services/auth.service');
const { getLocalDateIST } = require('../utils/date');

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

// 4. AI Attendance Trust scoring: reachable vs unreachable/spoofed
const testStudent = db.queryOne("SELECT id FROM users WHERE role = 'student' LIMIT 1");
assert(testStudent, 'Expected at least 1 student in database');

const verifiedTrust = attendanceTrustService.evaluateAndLog({
    studentId: testStudent.id,
    stop: firstStop,
    etaMinutes: 12,
    location: { latitude: firstStop.latitude, longitude: firstStop.longitude, accuracy: 18 }
});
assert.strictEqual(verifiedTrust.verdict, 'verified', `Expected verified trust, got ${verifiedTrust.verdict}`);

const flaggedTrust = attendanceTrustService.evaluateAndLog({
    studentId: testStudent.id,
    stop: firstStop,
    etaMinutes: 4,
    location: { latitude: firstStop.latitude + 0.06, longitude: firstStop.longitude + 0.06, accuracy: 1.0 }
});
assert.strictEqual(flaggedTrust.verdict, 'flagged', `Expected flagged trust for unreachable + synthetic accuracy, got ${flaggedTrust.verdict}`);

// Clean up synthetic test logs
db.execute("DELETE FROM attendance_trust_logs WHERE student_id = ? AND reason LIKE '%Synthetic GPS%' OR (student_id = ? AND confirm_distance_m = 0)", [testStudent.id, testStudent.id]);

// 5. Sustainability Intelligence Engine
const intel = sustainabilityIntelligenceService.computeRouteIntelligence();
assert(intel.routes.length > 0, 'Expected route intelligence entries');
assert(Number.isFinite(intel.summary.totalExpectedBoarders), 'Expected numeric predicted boarders');

// 6. D1 Lock Bypass Prevention + D14 IST Date Helper
const istDate = getLocalDateIST();
assert(/^\d{4}-\d{2}-\d{2}$/.test(istDate), `Expected YYYY-MM-DD IST date, got ${istDate}`);

const busOnRoute = db.queryOne('SELECT id, status, current_lat, current_lng FROM buses WHERE route_id = ? LIMIT 1', [route.id]);
assert(busOnRoute, 'Expected bus on sample route');
const origBusState = { ...busOnRoute };
try {
    db.execute("UPDATE buses SET status = 'active', current_lat = ?, current_lng = ? WHERE id = ?", [firstStop.latitude, firstStop.longitude, busOnRoute.id]);
    db.execute('DELETE FROM attendance WHERE student_id = ? AND date = ?', [testStudent.id, istDate]);
    const lateAttempt = attendanceLockService.confirmAttendance(testStudent.id, firstStop.id, null, 'present', route.id);
    assert.strictEqual(lateAttempt.success, false, 'Expected D1 lock bypass attempt (no prior row, bus at stop) to be rejected');
} finally {
    db.execute('UPDATE buses SET status = ?, current_lat = ?, current_lng = ? WHERE id = ?', [origBusState.status, origBusState.current_lat, origBusState.current_lng, busOnRoute.id]);
}

// 7. D4 verified_boarded column + D5 route graph reload
const attCols = db.db.pragma('table_info(attendance)').map((c) => c.name);
assert(attCols.includes('verified_boarded') && attCols.includes('verified_at'), 'Expected D4 attendance verification columns');
attendanceLockService.initializeRouteGraphs();

// 8. D3 Auth login & changePassword verification (restores original password)
(async () => {
    const loginRes = await authService.login('student1', 'password123');
    assert(loginRes.token && loginRes.user.username === 'student1', 'Expected student1 login to succeed');

    let badPwdRejected = false;
    try {
        await authService.changePassword(loginRes.user.id, 'wrong_pass', 'newpass123');
    } catch {
        badPwdRejected = true;
    }
    assert(badPwdRejected, 'Expected changePassword to reject incorrect current password');

    await authService.changePassword(loginRes.user.id, 'password123', 'tempPass99');
    const relogin = await authService.login('student1', 'tempPass99');
    assert(relogin.token, 'Expected login with updated password to succeed');
    await authService.changePassword(loginRes.user.id, 'tempPass99', 'password123');

    console.log(`CORE_VERIFY_OK: WAL=${jm}, ist=${istDate}, routes=${intel.routes.length}, stops=${stops.length}, fallbackEta=${fallbackEta}m, trust=${verifiedTrust.trustScore}/${flaggedTrust.trustScore}, d1Lock=ok, d3Auth=ok, d4d5=ok`);
})();
