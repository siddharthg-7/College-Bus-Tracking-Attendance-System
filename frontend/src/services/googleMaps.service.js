/**
 * Google Maps Platform Loader & Cached Directions Service
 *
 * Designed for zero-waste free-tier usage:
 * - Calls setOptions() once per session
 * - Supports automatic fallback to Leaflet if API key is missing,
 *   network fails, or window.gm_authFailure triggers (e.g. billing/referrer issue)
 * - Caches Directions API polylines in memory + localStorage so each bus route
 *   only queries Google Directions once across refreshes
 */

import { setOptions, importLibrary } from '@googlemaps/js-api-loader';

const ROUTE_CACHE_PREFIX = 'gmaps_route_v1:';
const MAX_WAYPOINTS_PER_LEG = 23; // Directions API limit is 25 waypoints (23 intermediate + origin + dest)

const memoryRouteCache = new Map();
const authFailureSubscribers = new Set();

let optionsConfigured = false;
let loadPromise = null;
let authFailed = false;
let runtimeConfig = { apiKey: '', mapId: 'DEMO_MAP_ID' };
let configFetchPromise = null;
let configLoaded = false;

export async function fetchGoogleMapsConfig() {
    if (configLoaded) return runtimeConfig;
    if (!configFetchPromise) {
        configFetchPromise = fetch('/api/config/maps')
            .then((res) => (res.ok ? res.json() : null))
            .then((json) => {
                if (json?.success && json.data) {
                    runtimeConfig = {
                        apiKey: typeof json.data.apiKey === 'string' ? json.data.apiKey.trim() : '',
                        mapId: typeof json.data.mapId === 'string' && json.data.mapId.trim()
                            ? json.data.mapId.trim()
                            : 'DEMO_MAP_ID'
                    };
                }
                configLoaded = true;
                return runtimeConfig;
            })
            .catch(() => {
                configLoaded = true;
                return runtimeConfig;
            });
    }
    return configFetchPromise;
}

export function getGoogleMapsConfig() {
    return runtimeConfig;
}

export function hasGoogleMapsKey() {
    const { apiKey } = getGoogleMapsConfig();
    return Boolean(apiKey && !apiKey.startsWith('your-'));
}

export function hasGoogleMapsAuthFailed() {
    return authFailed;
}

export function subscribeGoogleMapsAuthFailure(callback) {
    authFailureSubscribers.add(callback);
    return () => authFailureSubscribers.delete(callback);
}

function installAuthFailureHook() {
    if (typeof window === 'undefined') return;
    if (window.__gmapsAuthHookInstalled) return;

    const previousHandler = window.gm_authFailure;
    window.gm_authFailure = () => {
        authFailed = true;
        console.warn('Google Maps authentication failed — falling back to Leaflet.');
        if (typeof previousHandler === 'function') {
            try {
                previousHandler();
            } catch {
                // Ignore errors from any prior handler
            }
        }
        authFailureSubscribers.forEach((cb) => cb());
    };
    window.__gmapsAuthHookInstalled = true;
}

/**
 * Load Google Maps core, maps, marker, and routes libraries.
 * Returns null if no API key is configured or if auth previously failed.
 */
export async function loadGoogleMaps() {
    await fetchGoogleMapsConfig();
    const { apiKey, mapId } = getGoogleMapsConfig();
    if (!hasGoogleMapsKey() || authFailed) {
        return null;
    }

    installAuthFailureHook();

    if (!optionsConfigured) {
        setOptions({
            key: apiKey,
            v: 'weekly',
            mapIds: [mapId]
        });
        optionsConfigured = true;
    }

    if (!loadPromise) {
        loadPromise = Promise.all([
            importLibrary('core'),
            importLibrary('maps'),
            importLibrary('marker'),
            importLibrary('routes')
        ])
            .then(([coreLib, mapsLib, markerLib, routesLib]) => {
                if (authFailed) {
                    throw new Error('Google Maps authentication failed');
                }
                return {
                    LatLngBounds: coreLib.LatLngBounds,
                    Map: mapsLib.Map,
                    Polyline: mapsLib.Polyline,
                    InfoWindow: mapsLib.InfoWindow,
                    TrafficLayer: mapsLib.TrafficLayer,
                    AdvancedMarkerElement: markerLib.AdvancedMarkerElement,
                    Route: routesLib.Route,
                    DirectionsService: routesLib.DirectionsService,
                    TravelMode: routesLib.TravelMode,
                    mapId
                };
            })
            .catch((error) => {
                loadPromise = null;
                throw error;
            });
    }

    return loadPromise;
}

function buildRouteCacheKey(stops) {
    const coordsKey = stops
        .map((s) => `${Number(s.latitude).toFixed(5)},${Number(s.longitude).toFixed(5)}`)
        .join(';');
    return `${ROUTE_CACHE_PREFIX}${coordsKey}`;
}

function readCachedRoute(cacheKey) {
    if (memoryRouteCache.has(cacheKey)) {
        return memoryRouteCache.get(cacheKey);
    }

    try {
        const raw = localStorage.getItem(cacheKey);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 1) {
            memoryRouteCache.set(cacheKey, parsed);
            return parsed;
        }
    } catch {
        // Ignore storage read errors
    }
    return null;
}

function writeCachedRoute(cacheKey, path) {
    memoryRouteCache.set(cacheKey, path);
    try {
        localStorage.setItem(cacheKey, JSON.stringify(path));
    } catch {
        // Ignore storage quota errors
    }
}

function toLatLngLiteral(stop) {
    return {
        lat: Number(stop.latitude),
        lng: Number(stop.longitude)
    };
}

function extractLatLng(pt) {
    return {
        lat: typeof pt.lat === 'function' ? pt.lat() : Number(pt.lat),
        lng: typeof pt.lng === 'function' ? pt.lng() : Number(pt.lng)
    };
}

async function computeChunkedRoutePath(stops, fetchSegment) {
    const fullPath = [];
    for (let startIdx = 0; startIdx < stops.length - 1; startIdx += MAX_WAYPOINTS_PER_LEG + 1) {
        const endIdx = Math.min(startIdx + MAX_WAYPOINTS_PER_LEG + 1, stops.length - 1);
        const origin = toLatLngLiteral(stops[startIdx]);
        const destination = toLatLngLiteral(stops[endIdx]);
        const middleStops = stops.slice(startIdx + 1, endIdx);

        const rawPoints = await fetchSegment({ origin, destination, middleStops });
        if (!rawPoints?.length) {
            throw new Error('Empty route segment');
        }

        const segmentPoints = rawPoints.map(extractLatLng);
        if (fullPath.length > 0 && segmentPoints.length > 0) {
            segmentPoints.shift();
        }
        fullPath.push(...segmentPoints);
    }
    return fullPath;
}

/**
 * Request a road-snapped polyline path for an ordered list of stops.
 * Prefers the modern Google Routes API (Route.computeRoutes), falls back to
 * legacy DirectionsService if needed, caches in memory + localStorage, and
 * falls back to straight stop lines if routing APIs are disabled.
 */
export async function getRoadRoutePath(stops, gmapsRoutes) {
    const fallbackPath = stops.map(toLatLngLiteral);
    if (stops.length < 2 || !gmapsRoutes) {
        return fallbackPath;
    }

    const cacheKey = buildRouteCacheKey(stops);
    const cached = readCachedRoute(cacheKey);
    if (cached) {
        return cached;
    }

    const { Route, DirectionsService, TravelMode } = gmapsRoutes;

    // 1. Try modern Google Routes API (Route.computeRoutes)
    if (Route && typeof Route.computeRoutes === 'function') {
        try {
            const fullPath = await computeChunkedRoutePath(stops, async ({ origin, destination, middleStops }) => {
                const { routes } = await Route.computeRoutes({
                    origin,
                    destination,
                    intermediates: middleStops.map((stop) => ({
                        location: toLatLngLiteral(stop),
                        vehicleStopover: true
                    })),
                    travelMode: TravelMode?.DRIVING || 'DRIVING',
                    fields: ['path']
                });
                return routes?.[0]?.path;
            });

            if (fullPath.length > 1) {
                writeCachedRoute(cacheKey, fullPath);
                return fullPath;
            }
        } catch (error) {
            console.warn('Google Routes API (computeRoutes) failed; trying legacy Directions fallback.', error?.message || error);
        }
    }

    // 2. Fallback to legacy DirectionsService if available
    if (DirectionsService && TravelMode) {
        try {
            const directionsService = new DirectionsService();
            const fullPath = await computeChunkedRoutePath(stops, async ({ origin, destination, middleStops }) => {
                const response = await directionsService.route({
                    origin,
                    destination,
                    waypoints: middleStops.map((stop) => ({
                        location: toLatLngLiteral(stop),
                        stopover: true
                    })),
                    travelMode: TravelMode.DRIVING
                });
                return response?.routes?.[0]?.overview_path;
            });

            if (fullPath.length > 1) {
                writeCachedRoute(cacheKey, fullPath);
                return fullPath;
            }
        } catch (error) {
            console.warn('Google Directions API unavailable; using straight stop polyline.', error?.message || error);
        }
    }

    return fallbackPath;
}
