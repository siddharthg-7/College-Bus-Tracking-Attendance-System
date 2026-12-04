// Explicit boundary between presentation simulation and real production data.
// No writes are sent to the production backend or SQLite database.

export const DEMO_MODE = true;

export const DemoDataAdapter = {
  dataSourceLabel: 'DEMO / SIMULATED',
  busLabel: 'Campus Bus (Demo)',
  routeLabel: 'Campus Loop Route (Illustrative)',
  verifiedCapabilities: [
    'Real-time GPS & IMU location sharing (Socket.IO)',
    'Dijkstra shortest-path + Haversine ETA calculation',
    'Redis last-known location caching (600s TTL)',
    '10-minute post-trip-start attendance lock (SQLite)',
  ],
  computeSimulatedEta(busU, stopU) {
    const remaining = Math.max(0, stopU - busU);
    if (remaining <= 0.015) return 'Arrived at stop (Simulated)';
    const mins = Math.max(1, Math.ceil(remaining * 12));
    return `~${mins} min (Simulated ETA)`;
  },
};
