/**
 * Free 3D Navigation Map Component (MapLibre GL JS + OpenFreeMap + OSRM)
 * Zero API keys required. Opt-in 3D pitch/bearing mode driven by live Socket.IO busLocation.
 */

import { useEffect, useRef, useState } from 'react';
import { FaCrosshairs, FaCube, FaLock, FaLockOpen, FaSearchLocation } from 'react-icons/fa';
import * as maplibregl from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import 'maplibre-gl/dist/maplibre-gl.css';
import MapIconControls from './MapIconControls';

if (typeof maplibregl.setWorkerUrl === 'function') {
    maplibregl.setWorkerUrl(maplibreWorkerUrl);
}
import {
    DEFAULT_CENTER,
    lerp,
    calculateBearing,
    interpolateBearing,
    createStopPopupHtml
} from '../services/mapUtils';

const OPENFREEMAP_LIBERTY_STYLE = 'https://tiles.openfreemap.org/styles/liberty';

function createNavPuckElement(isDriverMode) {
    const el = document.createElement('div');
    if (isDriverMode) {
        el.className = 'nav3d-puck nav3d-driver-puck';
        el.innerHTML =
            '<svg width="26" height="26" viewBox="0 0 24 24" fill="#2563eb" aria-hidden="true">' +
            '<path d="M12 2L4.5 20.29l.71.71L12 18l6.79 3 .71-.71z"/>' +
            '</svg>';
        return el;
    }

    el.className = 'nav3d-puck nav3d-bus-marker';
    el.innerHTML =
        '<div class="nav3d-bus-pulse"></div>' +
        '<div class="nav3d-bus-core">' +
        '<svg width="12" height="9" viewBox="0 0 24 18" fill="#ffffff" aria-hidden="true" style="margin-bottom:1px;">' +
        '<path d="M12 0L24 16H0L12 0Z"/>' +
        '</svg>' +
        '<svg width="19" height="19" viewBox="0 0 24 24" fill="#ffffff" aria-hidden="true">' +
        '<path d="M4 16c0 .88.39 1.67 1 2.22V20c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h8v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1.78c.61-.55 1-1.34 1-2.22V6c0-3.5-3.58-4-8-4s-8 .5-8 4v10zm3.5 1c-.83 0-1.5-.67-1.5-1.5S6.67 14 7.5 14s1.5.67 1.5 1.5S8.33 17 7.5 17zm9 0c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zm1.5-6H6V6h12v5z"/>' +
        '</svg>' +
        '</div>';
    return el;
}

function createStopElement({ isMyStop, isVisited }) {
    const el = document.createElement('div');
    if (isMyStop) {
        el.style.cssText =
            'width:28px;height:28px;border-radius:50%;background:#2563eb;border:2.5px solid #ffffff;' +
            'box-shadow:0 2px 8px rgba(37,99,235,0.4);display:flex;align-items:center;justify-content:center;color:#fff;cursor:pointer;';
        el.innerHTML =
            '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">' +
            '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>';
    } else if (isVisited) {
        el.style.cssText =
            'width:18px;height:18px;border-radius:50%;background:#10b981;border:2px solid #ffffff;' +
            'box-shadow:0 1px 4px rgba(16,185,129,0.4);cursor:pointer;';
    } else {
        el.style.cssText =
            'width:16px;height:16px;border-radius:50%;background:#ffffff;border:2.5px solid #64748b;' +
            'box-shadow:0 1px 4px rgba(15,23,42,0.25);cursor:pointer;';
    }
    return el;
}

function BusMapNav3D({
    stops = [],
    busLocation = null,
    userLocation = null,
    myStopId = null,
    visitedStops = [],
    role = 'student',
    height = '400px',
    onError
}) {
    const isDriverMode = role === 'driver';
    const containerRef = useRef(null);
    const mapRef = useRef(null);
    const mapLoadedRef = useRef(false);
    const busMarkerRef = useRef(null);
    const userMarkerRef = useRef(null);
    const stopMarkersRef = useRef([]);

    const animFrameRef = useRef(null);
    const currentPosRef = useRef(null); // [lng, lat]
    const currentBearingRef = useRef(0);
    const followCamRef = useRef(true);
    const [followCam, setFollowCam] = useState(true);
    const [pitch3D, setPitch3D] = useState(true);
    const pitch3DRef = useRef(true);
    const [osrmInfo, setOsrmInfo] = useState(null);

    useEffect(() => {
        followCamRef.current = followCam;
    }, [followCam]);

    useEffect(() => {
        pitch3DRef.current = pitch3D;
    }, [pitch3D]);

    // Initialize MapLibre 3D Map once
    useEffect(() => {
        if (!containerRef.current || mapRef.current) return;

        let map;
        try {
            const initialCenter = busLocation?.latitude && busLocation?.longitude
                ? [busLocation.longitude, busLocation.latitude]
                : [DEFAULT_CENTER.lng, DEFAULT_CENTER.lat];

            map = new maplibregl.Map({
                container: containerRef.current,
                style: OPENFREEMAP_LIBERTY_STYLE,
                center: initialCenter,
                zoom: 16.5,
                pitch: 60,
                bearing: 0,
                antialias: true
            });

            map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-right');

            map.on('load', () => {
                mapLoadedRef.current = true;
                if (!map.getSource('bus-route')) {
                    map.addSource('bus-route', {
                        type: 'geojson',
                        data: {
                            type: 'Feature',
                            geometry: { type: 'LineString', coordinates: [] }
                        }
                    });
                }
                if (!map.getLayer('bus-route-line')) {
                    map.addLayer({
                        id: 'bus-route-line',
                        type: 'line',
                        source: 'bus-route',
                        layout: { 'line-join': 'round', 'line-cap': 'round' },
                        paint: { 'line-color': '#2563eb', 'line-width': 6, 'line-opacity': 0.9 }
                    });
                }
            });

            map.on('error', (e) => {
                if (e?.error?.message && e.error.message.toLowerCase().includes('webgl')) {
                    onError?.(e.error);
                }
            });

            mapRef.current = map;
        } catch (err) {
            onError?.(err);
        }

        return () => {
            if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
            stopMarkersRef.current.forEach((m) => m.remove());
            stopMarkersRef.current = [];
            busMarkerRef.current?.remove();
            busMarkerRef.current = null;
            userMarkerRef.current?.remove();
            userMarkerRef.current = null;
            currentPosRef.current = null;
            if (mapRef.current) {
                mapRef.current.remove();
                mapRef.current = null;
            }
            mapLoadedRef.current = false;
        };
    }, []);

    // Render stop markers & OSRM road route line
    useEffect(() => {
        const map = mapRef.current;
        if (!map) return;

        stopMarkersRef.current.forEach((m) => m.remove());
        stopMarkersRef.current = [];

        const validStops = stops.filter(
            (s) => Number.isFinite(Number(s.latitude)) && Number.isFinite(Number(s.longitude))
        );

        validStops.forEach((stop) => {
            const isMyStop = myStopId && (stop.id === myStopId || stop.stop_id === myStopId);
            const isVisited = visitedStops.includes(stop.id) || visitedStops.includes(stop.stop_id);
            const el = createStopElement({ isMyStop, isVisited });
            const popup = new maplibregl.Popup({ offset: 18 }).setHTML(
                createStopPopupHtml(stop, { isMyStop, isVisited })
            );
            const marker = new maplibregl.Marker({ element: el })
                .setLngLat([Number(stop.longitude), Number(stop.latitude)])
                .setPopup(popup)
                .addTo(map);
            stopMarkersRef.current.push(marker);
        });

        if (validStops.length < 2) return;

        let cancelled = false;
        const fallbackCoords = validStops.map((s) => [Number(s.longitude), Number(s.latitude)]);

        const updateRouteSource = (coords) => {
            const apply = () => {
                const src = map.getSource('bus-route');
                if (src) {
                    src.setData({
                        type: 'Feature',
                        geometry: { type: 'LineString', coordinates: coords }
                    });
                }
            };
            if (mapLoadedRef.current) apply();
            else map.once('load', apply);
        };

        const waypoints = fallbackCoords.map(([lng, lat]) => `${lng},${lat}`).join(';');
        fetch(`https://router.project-osrm.org/route/v1/driving/${waypoints}?overview=full&geometries=geojson`)
            .then((res) => res.json())
            .then((data) => {
                if (cancelled) return;
                const route = data?.routes?.[0];
                if (route?.geometry?.coordinates?.length > 1) {
                    updateRouteSource(route.geometry.coordinates);
                    setOsrmInfo({
                        distanceKm: (route.distance / 1000).toFixed(1),
                        etaMin: Math.max(1, Math.ceil(route.duration / 60))
                    });
                } else {
                    updateRouteSource(fallbackCoords);
                }
            })
            .catch(() => {
                if (!cancelled) updateRouteSource(fallbackCoords);
            });

        return () => {
            cancelled = true;
        };
    }, [stops, myStopId, visitedStops]);

    // Smoothly animate bus marker + 3D chase camera from live busLocation (or fallback to first stop)
    useEffect(() => {
        const map = mapRef.current;
        if (!map) return;

        const fallbackStop = stops.find(
            (s) => Number.isFinite(Number(s.latitude)) && Number.isFinite(Number(s.longitude))
        );
        const targetLng = Number(
            busLocation?.longitude ?? busLocation?.lng ?? fallbackStop?.longitude
        );
        const targetLat = Number(
            busLocation?.latitude ?? busLocation?.lat ?? fallbackStop?.latitude
        );
        if (!Number.isFinite(targetLng) || !Number.isFinite(targetLat)) return;

        if (!busMarkerRef.current) {
            const el = createNavPuckElement(isDriverMode);
            busMarkerRef.current = new maplibregl.Marker({
                element: el,
                anchor: 'center',
                pitchAlignment: 'map',
                rotationAlignment: 'map'
            })
                .setLngLat([targetLng, targetLat])
                .addTo(map);
            busMarkerRef.current.getElement().style.zIndex = '20';
            currentPosRef.current = [targetLng, targetLat];
            if (followCamRef.current) {
                map.jumpTo({
                    center: [targetLng, targetLat],
                    zoom: isDriverMode ? 18 : 17,
                    pitch: pitch3DRef.current ? 60 : 0,
                    padding: isDriverMode ? { top: 180, bottom: 0, left: 0, right: 0 } : { top: 0, bottom: 0, left: 0, right: 0 }
                });
            }
            return;
        }

        const startPos = currentPosRef.current || [targetLng, targetLat];
        const endPos = [targetLng, targetLat];
        if (startPos[0] === endPos[0] && startPos[1] === endPos[1]) return;

        const startBearing = currentBearingRef.current;
        const computedBearing = calculateBearing(
            { lat: startPos[1], lng: startPos[0] },
            { lat: endPos[1], lng: endPos[0] }
        );
        const targetBearing = Number.isFinite(computedBearing) ? computedBearing : startBearing;

        if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
        const duration = 900;
        const startTime = performance.now();

        const step = (now) => {
            const t = Math.min((now - startTime) / duration, 1);
            const lng = lerp(startPos[0], endPos[0], t);
            const lat = lerp(startPos[1], endPos[1], t);
            const bearing = interpolateBearing(startBearing, targetBearing, t);

            const safeBearing = Number.isFinite(bearing) ? bearing : 0;
            currentPosRef.current = [lng, lat];
            currentBearingRef.current = safeBearing;
            busMarkerRef.current?.setLngLat([lng, lat]);
            busMarkerRef.current?.setRotation?.(safeBearing);

            if (followCamRef.current && Number.isFinite(lng) && Number.isFinite(lat)) {
                map.jumpTo({
                    center: [lng, lat],
                    bearing: safeBearing,
                    pitch: pitch3DRef.current ? 60 : 0,
                    padding: isDriverMode ? { top: 180, bottom: 0, left: 0, right: 0 } : { top: 0, bottom: 0, left: 0, right: 0 }
                });
            }

            if (t < 1) {
                animFrameRef.current = requestAnimationFrame(step);
            }
        };

        animFrameRef.current = requestAnimationFrame(step);
    }, [busLocation, stops, isDriverMode]);

    // Optional Student "You Are Here" marker
    useEffect(() => {
        const map = mapRef.current;
        if (!map || !userLocation) return;
        const lng = Number(userLocation.longitude ?? userLocation.lng);
        const lat = Number(userLocation.latitude ?? userLocation.lat);
        if (!Number.isFinite(lng) || !Number.isFinite(lat)) return;

        if (!userMarkerRef.current) {
            const el = document.createElement('div');
            el.style.cssText =
                'width:16px;height:16px;border-radius:50%;background:#0ea5e9;border:2.5px solid #ffffff;' +
                'box-shadow:0 0 0 4px rgba(14,165,233,0.25);';
            userMarkerRef.current = new maplibregl.Marker({ element: el })
                .setLngLat([lng, lat])
                .addTo(map);
        } else {
            userMarkerRef.current.setLngLat([lng, lat]);
        }
    }, [userLocation]);

    const handleCenterOnBus = () => {
        const map = mapRef.current;
        if (!map) return;
        const pos = currentPosRef.current || (
            busLocation?.latitude && busLocation?.longitude
                ? [Number(busLocation.longitude), Number(busLocation.latitude)]
                : null
        );
        if (!pos) return;
        setFollowCam(true);
        map.easeTo({
            center: pos,
            zoom: isDriverMode ? 18 : 17,
            pitch: pitch3DRef.current ? 60 : 0,
            bearing: Number.isFinite(currentBearingRef.current) ? currentBearingRef.current : 0,
            padding: isDriverMode ? { top: 180, bottom: 0, left: 0, right: 0 } : { top: 0, bottom: 0, left: 0, right: 0 },
            duration: 600
        });
    };

    const handleFitRoute = () => {
        const map = mapRef.current;
        if (!map) return;
        const validStops = stops.filter(
            (s) => Number.isFinite(Number(s.latitude)) && Number.isFinite(Number(s.longitude))
        );
        if (validStops.length === 0) return;
        setFollowCam(false);
        const bounds = new maplibregl.LngLatBounds();
        validStops.forEach((s) => bounds.extend([Number(s.longitude), Number(s.latitude)]));
        if (currentPosRef.current) bounds.extend(currentPosRef.current);
        map.fitBounds(bounds, { padding: 56, pitch: pitch3DRef.current ? 45 : 0, duration: 700 });
    };

    const handleToggleTilt = () => {
        const next = !pitch3DRef.current;
        setPitch3D(next);
        mapRef.current?.easeTo({ pitch: next ? 60 : 0, duration: 500 });
    };

    const navControls = [
        {
            id: 'follow-cam',
            label: followCam ? 'Following Bus (Click to Unlock)' : 'Follow Bus',
            icon: followCam ? <FaLock /> : <FaLockOpen />,
            active: followCam,
            onClick: () => setFollowCam((v) => !v)
        },
        {
            id: 'center-bus',
            label: 'Center on Bus',
            icon: <FaCrosshairs />,
            active: false,
            onClick: handleCenterOnBus
        },
        {
            id: 'fit-route',
            label: 'Fit Full Route',
            icon: <FaSearchLocation />,
            active: false,
            onClick: handleFitRoute
        },
        {
            id: 'toggle-tilt',
            label: pitch3D ? '3D Tilt (60°) · Switch Flat' : 'Flat View (0°) · Switch 3D',
            icon: <FaCube />,
            active: pitch3D,
            onClick: handleToggleTilt
        }
    ];

    return (
        <div className="bus-map-container" style={{ position: 'relative', width: '100%', height }}>
            <div ref={containerRef} style={{ width: '100%', height: '100%', borderRadius: 'inherit' }} />
            <MapIconControls items={navControls} />
            <div
                style={{
                    position: 'absolute',
                    bottom: 12,
                    left: 12,
                    zIndex: 5,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    background: 'rgba(15, 23, 42, 0.85)',
                    color: '#ffffff',
                    padding: '6px 12px',
                    borderRadius: '9999px',
                    fontSize: '12px',
                    fontWeight: 500,
                    backdropFilter: 'blur(6px)'
                }}
            >
                <span>
                    3D Nav {osrmInfo ? `· ${osrmInfo.distanceKm} km · ~${osrmInfo.etaMin}m road` : '· OpenFreeMap'}
                </span>
            </div>
        </div>
    );
}

export default BusMapNav3D;
