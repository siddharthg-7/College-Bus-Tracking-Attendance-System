/**
 * Google Routes Traffic ETA & Reverse Geocoding Service
 *
 * Provides a single backend source of truth for:
 * 1. Traffic-aware stop ETAs via Google Routes API v2 (TRAFFIC_AWARE) with
 *    45s / 300m caching per route so free-tier quota is preserved and
 *    both Driver and Student dashboards receive identical ETAs.
 * 2. Readable street/area address lookup for Driver GPS without corrupting
 *    raw GPS coordinates.
 */

const fs = require('fs');
const path = require('path');

const ROUTES_CACHE_TTL_MS = 45 * 1000; // Refresh traffic ETA at most every 45s per route
const MOVE_INVALIDATION_KM = 0.3;      // Or if bus moved >= 300m and >= 15s passed
const MIN_REFRESH_INTERVAL_MS = 15 * 1000;
const MAX_INTERMEDIATES = 23;

const REVERSE_GEOCODE_MIN_INTERVAL_MS = 1500;
const MAX_GEOCODE_CACHE = 500;

let cachedApiKey = null;
const routeEtaCache = new Map();       // routeId -> { timestamp, location, visitedKey, result }
const inFlightEtaRequests = new Map(); // routeId -> Promise
const geocodeCache = new Map();        // "lat,lng" -> { address, road, area }
let lastGeocodeAt = 0;

function getGoogleApiKey() {
    if (cachedApiKey !== null) {
        return cachedApiKey;
    }

    const envKey = process.env.GOOGLE_MAPS_API_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY;
    if (envKey && envKey.trim()) {
        cachedApiKey = envKey.trim();
        return cachedApiKey;
    }

    // Local dev convenience: fall back to frontend/.env if backend/.env doesn't duplicate the key
    try {
        const frontendEnvPath = path.join(__dirname, '..', '..', 'frontend', '.env');
        if (fs.existsSync(frontendEnvPath)) {
            const content = fs.readFileSync(frontendEnvPath, 'utf8');
            const match = content.match(/^VITE_GOOGLE_MAPS_API_KEY=(.+)$/m);
            if (match && match[1].trim()) {
                cachedApiKey = match[1].trim();
                return cachedApiKey;
            }
        }
    } catch {
        // Ignore file read errors
    }

    cachedApiKey = '';
    return cachedApiKey;
}

function haversineKm(lat1, lng1, lat2, lng2) {
    const R = 6371;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLng = ((lng2 - lng1) * Math.PI) / 180;
    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos((lat1 * Math.PI) / 180) *
            Math.cos((lat2 * Math.PI) / 180) *
            Math.sin(dLng / 2) *
            Math.sin(dLng / 2);
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function parseDurationSeconds(durationStr) {
    if (!durationStr || typeof durationStr !== 'string') return 0;
    const match = durationStr.match(/^(\d+(?:\.\d+)?)s$/);
    return match ? parseFloat(match[1]) : 0;
}

function toLatLng(lat, lng) {
    return {
        location: {
            latLng: {
                latitude: Number(lat),
                longitude: Number(lng)
            }
        }
    };
}

/**
 * Compute cumulative TRAFFIC_AWARE leg ETAs for an ordered list of stops starting from originLocation.
 */
async function computeSequentialStopEtas(apiKey, originLocation, stopsList, etaByStopId) {
    if (!stopsList.length) return;

    let cumulativeTrafficSec = 0;
    let cumulativeStaticSec = 0;
    let legOrigin = toLatLng(originLocation.lat, originLocation.lng);
    let cursor = 0;

    while (cursor < stopsList.length) {
        const chunkEnd = Math.min(cursor + MAX_INTERMEDIATES + 1, stopsList.length);
        const chunkStops = stopsList.slice(cursor, chunkEnd);
        const destinationStop = chunkStops[chunkStops.length - 1];
        const intermediates = chunkStops.slice(0, -1).map((s) => ({
            ...toLatLng(s.latitude, s.longitude),
            vehicleStopover: true
        }));

        const response = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Goog-Api-Key': apiKey,
                'X-Goog-FieldMask': 'routes.legs.duration,routes.legs.staticDuration'
            },
            body: JSON.stringify({
                origin: legOrigin,
                destination: toLatLng(destinationStop.latitude, destinationStop.longitude),
                intermediates,
                travelMode: 'DRIVE',
                routingPreference: 'TRAFFIC_AWARE'
            })
        });

        if (!response.ok) {
            throw new Error(`Routes API HTTP ${response.status}`);
        }

        const data = await response.json();
        const legs = data?.routes?.[0]?.legs;
        if (!Array.isArray(legs) || legs.length !== chunkStops.length) {
            throw new Error('Unexpected Routes API legs count');
        }

        for (let i = 0; i < chunkStops.length; i++) {
            const trafficSec = parseDurationSeconds(legs[i].duration);
            const staticSec = parseDurationSeconds(legs[i].staticDuration) || trafficSec;

            cumulativeTrafficSec += trafficSec;
            cumulativeStaticSec += staticSec;

            const etaMin = cumulativeTrafficSec < 30 ? 0 : Math.round(cumulativeTrafficSec / 60);
            const staticMin = cumulativeStaticSec < 30 ? 0 : Math.round(cumulativeStaticSec / 60);

            etaByStopId.set(chunkStops[i].id, {
                eta: etaMin,
                staticEta: staticMin,
                trafficDelayMin: Math.max(0, etaMin - staticMin),
                visited: false
            });
        }

        legOrigin = toLatLng(destinationStop.latitude, destinationStop.longitude);
        cursor = chunkEnd;
    }
}

/**
 * Compute traffic-aware ETAs for ALL unvisited stops along a route.
 * Visited stops (from stop_visits) are marked visited; all other stops receive
 * real TRAFFIC_AWARE ETAs regardless of where the driver is currently positioned.
 */
async function getTrafficStopETAs(routeId, currentLocation, orderedStops, visitedStopIds = new Set()) {
    const apiKey = getGoogleApiKey();
    if (!apiKey || !currentLocation || !Array.isArray(orderedStops) || orderedStops.length === 0) {
        return null;
    }

    const visitedKey = Array.from(visitedStopIds).sort((a, b) => a - b).join(',');
    const now = Date.now();
    const cached = routeEtaCache.get(routeId);
    if (cached && cached.visitedKey === visitedKey) {
        const ageMs = now - cached.timestamp;
        const movedKm = haversineKm(
            cached.location.lat,
            cached.location.lng,
            currentLocation.lat,
            currentLocation.lng
        );

        const freshEnough = ageMs < ROUTES_CACHE_TTL_MS && (movedKm < MOVE_INVALIDATION_KM || ageMs < MIN_REFRESH_INTERVAL_MS);
        if (freshEnough) {
            return cached.result;
        }
    }

    if (inFlightEtaRequests.has(routeId)) {
        return inFlightEtaRequests.get(routeId);
    }

    const promise = (async () => {
        try {
            const etaByStopId = new Map();

            // Mark actually-visited stops
            orderedStops.forEach((stop) => {
                if (visitedStopIds.has(stop.id)) {
                    etaByStopId.set(stop.id, {
                        eta: 0,
                        staticEta: 0,
                        trafficDelayMin: 0,
                        visited: true
                    });
                }
            });

            // Find nearest unvisited stop to split into forward sequence vs unvisited earlier stops
            let nearestIdx = -1;
            let minDistance = Infinity;
            orderedStops.forEach((stop, idx) => {
                if (visitedStopIds.has(stop.id)) return;
                const dist = haversineKm(
                    currentLocation.lat,
                    currentLocation.lng,
                    Number(stop.latitude),
                    Number(stop.longitude)
                );
                if (dist < minDistance) {
                    minDistance = dist;
                    nearestIdx = idx;
                }
            });

            if (nearestIdx !== -1) {
                const forwardStops = orderedStops
                    .slice(nearestIdx)
                    .filter((s) => !visitedStopIds.has(s.id));
                const earlierStops = orderedStops
                    .slice(0, nearestIdx)
                    .filter((s) => !visitedStopIds.has(s.id));

                await Promise.all([
                    computeSequentialStopEtas(apiKey, currentLocation, forwardStops, etaByStopId),
                    computeSequentialStopEtas(apiKey, currentLocation, earlierStops, etaByStopId)
                ]);
            }

            const result = {
                source: 'google_traffic',
                etaByStopId,
                updatedAt: new Date().toISOString()
            };

            routeEtaCache.set(routeId, {
                timestamp: Date.now(),
                location: { lat: currentLocation.lat, lng: currentLocation.lng },
                visitedKey,
                result
            });

            return result;
        } catch (error) {
            console.warn(`⚠️ Traffic ETA fallback to Dijkstra for route ${routeId}:`, error.message);
            return cached ? cached.result : null;
        } finally {
            inFlightEtaRequests.delete(routeId);
        }
    })();

    inFlightEtaRequests.set(routeId, promise);
    return promise;
}

/**
 * Reverse geocode coordinates into a concise street/area label.
 * Uses OpenStreetMap Nominatim from Node.js (with proper User-Agent & caching)
 * and never alters the caller's GPS coordinates.
 */
async function reverseGeocode(lat, lng) {
    const latitude = Number(lat);
    const longitude = Number(lng);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
        return null;
    }

    const cacheKey = `${latitude.toFixed(4)},${longitude.toFixed(4)}`;
    if (geocodeCache.has(cacheKey)) {
        return geocodeCache.get(cacheKey);
    }

    const now = Date.now();
    if (now - lastGeocodeAt < REVERSE_GEOCODE_MIN_INTERVAL_MS) {
        return null;
    }
    lastGeocodeAt = now;

    try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 5000);

        const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}&zoom=18&addressdetails=1`;
        const response = await fetch(url, {
            headers: {
                'User-Agent': 'CollegeBusTrackingSystem/1.0',
                'Accept-Language': 'en'
            },
            signal: controller.signal
        });
        clearTimeout(timeout);

        if (!response.ok) {
            return null;
        }

        const data = await response.json();
        const addr = data?.address || {};
        const road = addr.road || addr.pedestrian || addr.residential || addr.highway || '';
        const area = addr.neighbourhood || addr.suburb || addr.quarter || addr.city_district || addr.town || addr.city || '';

        const shortLabel = [road, area].filter(Boolean).join(', ') || data?.display_name || '';
        if (!shortLabel) {
            return null;
        }

        const entry = {
            address: shortLabel,
            road: road || area,
            area,
            fullAddress: data?.display_name || shortLabel
        };

        geocodeCache.set(cacheKey, entry);
        if (geocodeCache.size > MAX_GEOCODE_CACHE) {
            const firstKey = geocodeCache.keys().next().value;
            geocodeCache.delete(firstKey);
        }

        return entry;
    } catch {
        return null;
    }
}

module.exports = {
    getTrafficStopETAs,
    reverseGeocode
};
