/**
 * 3D Navigation Map Component (MapLibre GL JS + Three.js 3D Bus Layer)
 * Zero billing / zero API key required. Supports 55-deg 3D pitch, road heading
 * rotation, delay-colored route segments, and a Three.js 3D bus model.
 */

import { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import * as THREE from 'three';
import 'maplibre-gl/dist/maplibre-gl.css';
import { FaLock, FaLockOpen, FaSearchLocation, FaBus } from 'react-icons/fa';
import MapIconControls from './MapIconControls';
import './BusMap.css';

const OSM_3D_STYLE = {
    version: 8,
    sources: {
        osm: {
            type: 'raster',
            tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
            tileSize: 256,
            attribution: '© OpenStreetMap contributors'
        }
    },
    layers: [
        {
            id: 'osm-tiles',
            type: 'raster',
            source: 'osm',
            minzoom: 0,
            maxzoom: 19
        }
    ]
};

const OSRM_CACHE_PREFIX = 'osrm_3d_route_v1:';
const memoryOsrmCache = new Map();

async function fetchOsrmLegCoords(validStops) {
    if (validStops.length < 2) return null;
    const coordStr = validStops.map((s) => `${Number(s.longitude)},${Number(s.latitude)}`).join(';');
    const cacheKey = `${OSRM_CACHE_PREFIX}${coordStr}`;

    if (memoryOsrmCache.has(cacheKey)) return memoryOsrmCache.get(cacheKey);
    try {
        const cached = localStorage.getItem(cacheKey);
        if (cached) {
            const parsed = JSON.parse(cached);
            if (Array.isArray(parsed) && parsed.length === validStops.length - 1) {
                memoryOsrmCache.set(cacheKey, parsed);
                return parsed;
            }
        }
    } catch {
        // Ignore storage errors
    }

    try {
        const url = `https://router.project-osrm.org/route/v1/driving/${coordStr}?overview=full&geometries=geojson&steps=true`;
        const res = await fetch(url);
        if (!res.ok) return null;
        const json = await res.json();
        const route = json?.routes?.[0];
        if (!route || !Array.isArray(route.legs) || route.legs.length !== validStops.length - 1) {
            return null;
        }

        const legsCoords = route.legs.map((leg, idx) => {
            const pts = [];
            (leg.steps || []).forEach((step) => {
                const sc = step?.geometry?.coordinates;
                if (Array.isArray(sc)) {
                    sc.forEach((pt) => {
                        if (pts.length === 0 || pts[pts.length - 1][0] !== pt[0] || pts[pts.length - 1][1] !== pt[1]) {
                            pts.push(pt);
                        }
                    });
                }
            });
            if (pts.length >= 2) return pts;
            return [
                [Number(validStops[idx].longitude), Number(validStops[idx].latitude)],
                [Number(validStops[idx + 1].longitude), Number(validStops[idx + 1].latitude)]
            ];
        });

        memoryOsrmCache.set(cacheKey, legsCoords);
        try {
            localStorage.setItem(cacheKey, JSON.stringify(legsCoords));
        } catch {
            // Ignore quota errors
        }
        return legsCoords;
    } catch {
        return null;
    }
}

function computeBearing(from, to) {
    const toRad = (d) => (d * Math.PI) / 180;
    const toDeg = (r) => (r * 180) / Math.PI;
    const lat1 = toRad(from.lat);
    const lat2 = toRad(to.lat);
    const dLng = toRad(to.lng - from.lng);
    const y = Math.sin(dLng) * Math.cos(lat2);
    const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
    return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

function lerpAngle(currentDeg, targetDeg, t) {
    const diff = ((targetDeg - currentDeg + 540) % 360) - 180;
    return (currentDeg + diff * t + 360) % 360;
}

/**
 * Builds an upright 3D miniature college bus + directional pointer in MapLibre's
 * Z-up coordinate system (nose points toward -Y = geographic North at bearing 0).
 */
function createThreeBusMesh() {
    const group = new THREE.Group();

    // Base directional chevron / pointer ring on the road (Z = 0.08)
    const ringGeo = new THREE.RingGeometry(1.75, 2.15, 32);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x2563eb, side: THREE.DoubleSide, transparent: true, opacity: 0.75 });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.z = 0.08;
    group.add(ring);

    // Forward directional nose triangle pointing -Y
    const arrowShape = new THREE.Shape();
    arrowShape.moveTo(0, -3.1);
    arrowShape.lineTo(-0.85, -2.05);
    arrowShape.lineTo(0.85, -2.05);
    arrowShape.closePath();
    const arrowGeo = new THREE.ShapeGeometry(arrowShape);
    const arrowMat = new THREE.MeshBasicMaterial({ color: 0x2563eb, side: THREE.DoubleSide });
    const arrow = new THREE.Mesh(arrowGeo, arrowMat);
    arrow.position.z = 0.1;
    group.add(arrow);

    // Lower amber-gold bus body
    const lowerGeo = new THREE.BoxGeometry(1.5, 3.4, 0.75);
    const lowerMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4, metalness: 0.1 });
    const lower = new THREE.Mesh(lowerGeo, lowerMat);
    lower.position.z = 0.65;
    group.add(lower);

    // Navy stripe
    const stripeGeo = new THREE.BoxGeometry(1.53, 3.42, 0.22);
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.4 });
    const stripe = new THREE.Mesh(stripeGeo, stripeMat);
    stripe.position.z = 1.05;
    group.add(stripe);

    // Upper cabin + crisp white roof
    const cabinGeo = new THREE.BoxGeometry(1.46, 3.32, 0.55);
    const cabinMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
    const cabin = new THREE.Mesh(cabinGeo, cabinMat);
    cabin.position.z = 1.4;
    group.add(cabin);

    // Front windshield facing -Y
    const glassGeo = new THREE.BoxGeometry(1.3, 0.08, 0.45);
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2, metalness: 0.4 });
    const glass = new THREE.Mesh(glassGeo, glassMat);
    glass.position.set(0, -1.68, 1.38);
    group.add(glass);

    // 4 wheels
    const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.2, 16);
    wheelGeo.rotateZ(Math.PI / 2);
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });
    [
        [-0.78, -1.05, 0.32],
        [0.78, -1.05, 0.32],
        [-0.78, 1.05, 0.32],
        [0.78, 1.05, 0.32]
    ].forEach(([wx, wy, wz]) => {
        const w = new THREE.Mesh(wheelGeo, wheelMat);
        w.position.set(wx, wy, wz);
        group.add(w);
    });

    // Cyan roof GPS beacon
    const beaconGeo = new THREE.SphereGeometry(0.22, 16, 12);
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0x06b6d4 });
    const beacon = new THREE.Mesh(beaconGeo, beaconMat);
    beacon.position.set(0, -0.4, 1.76);
    group.add(beacon);

    return group;
}

function BusMap3D({
    stops = [],
    busLocation = null,
    visitedStops = [],
    stopEtas = {},
    height = '410px',
    onFallback
}) {
    const containerRef = useRef(null);
    const mapRef = useRef(null);
    const stopMarkersRef = useRef([]);
    const prevPosRef = useRef(null);
    const targetPosRef = useRef(null);
    const displayPosRef = useRef(null);
    const hasMovedRef = useRef(false);
    const bearingRef = useRef(0);
    const displayBearingRef = useRef(0);

    const [mapLoaded, setMapLoaded] = useState(false);
    const [isZoomLocked, setIsZoomLocked] = useState(true);
    const isZoomLockedRef = useRef(true);

    useEffect(() => {
        isZoomLockedRef.current = isZoomLocked;
    }, [isZoomLocked]);

    // Initialize MapLibre 3D instance + Three.js custom bus layer
    useEffect(() => {
        if (!containerRef.current || mapRef.current) return;

        let map;
        try {
            const firstStop = stops[0];
            const center = busLocation
                ? [Number(busLocation.longitude), Number(busLocation.latitude)]
                : firstStop
                ? [Number(firstStop.longitude), Number(firstStop.latitude)]
                : [78.4867, 17.385];

            map = new maplibregl.Map({
                container: containerRef.current,
                style: OSM_3D_STYLE,
                center,
                zoom: busLocation ? 16.5 : 13,
                pitch: 55,
                bearing: 0,
                antialias: true
            });

            map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-left');

            map.on('load', () => {
                // Register Three.js 3D Bus Custom Layer
                const threeLayer = {
                    id: 'threejs-bus-layer',
                    type: 'custom',
                    renderingMode: '3d',
                    onAdd(m, gl) {
                        this.camera = new THREE.Camera();
                        this.scene = new THREE.Scene();

                        const hemi = new THREE.HemisphereLight(0xffffff, 0x334155, 1.15);
                        this.scene.add(hemi);

                        const dir = new THREE.DirectionalLight(0xffffff, 0.9);
                        dir.position.set(40, -60, 100);
                        this.scene.add(dir);

                        this.busMesh = createThreeBusMesh();
                        this.scene.add(this.busMesh);

                        this.map = m;
                        this.renderer = new THREE.WebGLRenderer({
                            canvas: m.getCanvas(),
                            context: gl,
                            antialias: true
                        });
                        this.renderer.autoClear = false;
                    },
                    render(gl, args) {
                        const target = targetPosRef.current;
                        if (!target || !this.renderer || !this.scene || !this.camera) return;

                        if (!displayPosRef.current) {
                            displayPosRef.current = { ...target };
                            displayBearingRef.current = bearingRef.current;
                        } else {
                            displayPosRef.current.lat += (target.lat - displayPosRef.current.lat) * 0.2;
                            displayPosRef.current.lng += (target.lng - displayPosRef.current.lng) * 0.2;
                            displayBearingRef.current = lerpAngle(displayBearingRef.current, bearingRef.current, 0.2);
                        }

                        const mercator = maplibregl.MercatorCoordinate.fromLngLat(
                            [displayPosRef.current.lng, displayPosRef.current.lat],
                            0
                        );
                        const scale = mercator.meterInMercatorCoordinateUnits() * 12;

                        const modelMatrix = new THREE.Matrix4()
                            .makeTranslation(mercator.x, mercator.y, mercator.z)
                            .scale(new THREE.Vector3(scale, -scale, scale))
                            .multiply(
                                new THREE.Matrix4().makeRotationZ((-displayBearingRef.current * Math.PI) / 180)
                            );

                        const projMatrix = new THREE.Matrix4().fromArray(
                            args?.defaultProjectionData?.mainMatrix || args
                        );
                        this.camera.projectionMatrix = projMatrix.multiply(modelMatrix);

                        this.renderer.resetState();
                        this.renderer.render(this.scene, this.camera);

                        const distRemain =
                            Math.abs(target.lat - displayPosRef.current.lat) +
                            Math.abs(target.lng - displayPosRef.current.lng);
                        if (distRemain > 0.000002) {
                            this.map.triggerRepaint();
                        }
                    }
                };

                map.addLayer(threeLayer);
                setMapLoaded(true);
            });

            map.on('error', (e) => {
                if (!mapRef.current && typeof onFallback === 'function') {
                    onFallback();
                } else if (e?.error?.message?.toLowerCase().includes('webgl') && typeof onFallback === 'function') {
                    onFallback();
                }
            });

            mapRef.current = map;
        } catch {
            if (typeof onFallback === 'function') onFallback();
        }

        return () => {
            stopMarkersRef.current.forEach((m) => m.remove());
            stopMarkersRef.current = [];
            if (mapRef.current) {
                mapRef.current.remove();
                mapRef.current = null;
            }
        };
    }, []);

    // Draw delay-colored road-snapped route segments (OSRM + straight fallback) & stop markers
    useEffect(() => {
        const map = mapRef.current;
        if (!map || !mapLoaded) return;

        let cancelled = false;
        stopMarkersRef.current.forEach((m) => m.remove());
        stopMarkersRef.current = [];

        const validStops = stops.filter((s) => s.latitude != null && s.longitude != null);
        const coords = validStops.map((s) => [Number(s.longitude), Number(s.latitude)]);

        // Point bus/camera down the route initially before the bus moves > 5m
        if (!hasMovedRef.current && validStops.length >= 2) {
            const nextIdx = validStops.findIndex((s) => !visitedStops.includes(s.id));
            const fromStop = nextIdx > 0 ? validStops[nextIdx - 1] : validStops[0];
            const toStop = nextIdx > 0 ? validStops[nextIdx] : validStops[1];
            if (fromStop && toStop && fromStop.id !== toStop.id) {
                bearingRef.current = computeBearing(
                    { lat: Number(fromStop.latitude), lng: Number(fromStop.longitude) },
                    { lat: Number(toStop.latitude), lng: Number(toStop.longitude) }
                );
            }
        }

        const applyRouteFeatures = (legsCoords) => {
            if (cancelled || !mapRef.current) return;
            const features = [];
            for (let i = 0; i < validStops.length - 1; i++) {
                const a = validStops[i];
                const b = validStops[i + 1];
                const etaB = stopEtas[b.id];
                const delay = etaB?.trafficDelayMin || 0;
                const color = delay >= 5 ? '#dc2626' : delay >= 2 ? '#f59e0b' : '#2563eb';
                const segCoords = legsCoords?.[i]?.length >= 2
                    ? legsCoords[i]
                    : [
                          [Number(a.longitude), Number(a.latitude)],
                          [Number(b.longitude), Number(b.latitude)]
                      ];
                features.push({
                    type: 'Feature',
                    properties: { color },
                    geometry: { type: 'LineString', coordinates: segCoords }
                });
            }
            const geojson = { type: 'FeatureCollection', features };

            if (map.getSource('route-line')) {
                map.getSource('route-line').setData(geojson);
            } else {
                map.addSource('route-line', { type: 'geojson', data: geojson });
                map.addLayer(
                    {
                        id: 'route-line-layer',
                        type: 'line',
                        source: 'route-line',
                        layout: { 'line-join': 'round', 'line-cap': 'round' },
                        paint: {
                            'line-color': ['get', 'color'],
                            'line-width': 6,
                            'line-opacity': 0.88
                        }
                    },
                    'threejs-bus-layer'
                );
            }
        };

        if (coords.length >= 2) {
            // Draw straight segments immediately, then upgrade to road-snapped OSRM geometry
            applyRouteFeatures(null);
            fetchOsrmLegCoords(validStops).then((legs) => {
                if (legs) applyRouteFeatures(legs);
            });

            if (!busLocation) {
                const bounds = coords.reduce(
                    (b, c) => b.extend(c),
                    new maplibregl.LngLatBounds(coords[0], coords[0])
                );
                map.fitBounds(bounds, { padding: 50, pitch: 45, duration: 600 });
            }
        }

        validStops.forEach((stop) => {
            const isVisited = visitedStops.includes(stop.id);
            const el = document.createElement('div');
            el.style.width = '16px';
            el.style.height = '16px';
            el.style.borderRadius = '50%';
            el.style.background = isVisited ? '#10b981' : '#ffffff';
            el.style.border = `3px solid ${isVisited ? '#065f46' : '#2563eb'}`;
            el.style.boxShadow = '0 2px 6px rgba(15, 23, 42, 0.35)';
            el.title = stop.name;

            const marker = new maplibregl.Marker({ element: el })
                .setLngLat([Number(stop.longitude), Number(stop.latitude)])
                .setPopup(new maplibregl.Popup({ offset: 14 }).setText(stop.name))
                .addTo(map);
            stopMarkersRef.current.push(marker);
        });

        return () => {
            cancelled = true;
        };
    }, [stops, visitedStops, stopEtas, mapLoaded]);

    // Update live bus position + smooth 3D road-heading camera
    useEffect(() => {
        const map = mapRef.current;
        if (!map || !mapLoaded || !busLocation) return;

        const lng = Number(busLocation.longitude);
        const lat = Number(busLocation.latitude);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

        const curr = { lat, lng };
        if (typeof busLocation.heading === 'number' && Number.isFinite(busLocation.heading)) {
            bearingRef.current = busLocation.heading;
            hasMovedRef.current = true;
        } else if (prevPosRef.current) {
            const dLat = Math.abs(curr.lat - prevPosRef.current.lat);
            const dLng = Math.abs(curr.lng - prevPosRef.current.lng);
            if (dLat + dLng > 0.00005) {
                bearingRef.current = computeBearing(prevPosRef.current, curr);
                hasMovedRef.current = true;
            }
        }
        prevPosRef.current = curr;
        targetPosRef.current = curr;
        map.triggerRepaint();

        if (isZoomLockedRef.current) {
            map.easeTo({
                center: [lng, lat],
                zoom: Math.max(map.getZoom(), 16.5),
                pitch: 55,
                bearing: bearingRef.current,
                duration: 700
            });
        }
    }, [busLocation, mapLoaded]);

    const handleFitRoute = () => {
        const map = mapRef.current;
        if (!map) return;
        const coords = stops
            .filter((s) => s.latitude != null && s.longitude != null)
            .map((s) => [Number(s.longitude), Number(s.latitude)]);
        if (coords.length === 0) return;
        const bounds = coords.reduce(
            (b, c) => b.extend(c),
            new maplibregl.LngLatBounds(coords[0], coords[0])
        );
        map.fitBounds(bounds, { padding: 50, pitch: 45, duration: 600 });
    };

    return (
        <div className="bus-map-container">
            <div
                ref={containerRef}
                className="bus-map"
                style={{ height, width: '100%', borderRadius: 'var(--radius-lg)' }}
            />

            <MapIconControls
                items={[
                    {
                        id: 'follow',
                        icon: isZoomLocked ? <FaLock /> : <FaLockOpen />,
                        label: isZoomLocked ? 'Unlock Follow' : 'Lock Follow',
                        active: isZoomLocked,
                        onClick: () => setIsZoomLocked((v) => !v)
                    },
                    {
                        id: 'fit',
                        icon: <FaSearchLocation />,
                        label: 'Fit Route',
                        active: false,
                        onClick: handleFitRoute
                    },
                    ...(busLocation
                        ? [
                              {
                                  id: 'bus',
                                  icon: <FaBus />,
                                  label: 'Center Bus',
                                  active: false,
                                  onClick: () => {
                                      if (mapRef.current) {
                                          mapRef.current.easeTo({
                                              center: [Number(busLocation.longitude), Number(busLocation.latitude)],
                                              pitch: 55,
                                              bearing: bearingRef.current,
                                              duration: 500
                                          });
                                      }
                                  }
                              }
                          ]
                        : [])
                ]}
            />
        </div>
    );
}

export default BusMap3D;
