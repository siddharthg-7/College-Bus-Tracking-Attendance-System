/**
 * Leaflet Fallback for BusMap
 * Used automatically when VITE_GOOGLE_MAPS_API_KEY is not set or Google Maps fails to authenticate.
 */

import { useEffect, useRef, useState } from 'react';
import { FaLock, FaLockOpen, FaSearchLocation, FaBus, FaCrosshairs } from 'react-icons/fa';
import MapIconControls from './MapIconControls';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
    DEFAULT_CENTER,
    lerp,
    calculateBearing,
    interpolateBearing,
    createStopPopupHtml,
    createUserLocationPopupHtml
} from '../services/mapUtils';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
    iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
    iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png'
});

function createLeafletStopIcon({ isMyStop, isVisited }) {
    if (isMyStop) {
        return L.divIcon({
            className: 'custom-stop-marker my-stop',
            html: '<div class="stop-marker-inner" style="width:32px;height:32px;border-radius:50%;background:#2563eb;border:2.5px solid #ffffff;box-shadow:0 2px 8px rgba(37,99,235,0.35);display:flex;align-items:center;justify-content:center;color:#fff;"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg></div>',
            iconSize: [32, 32],
            iconAnchor: [16, 16]
        });
    }
    if (isVisited) {
        return L.divIcon({
            className: 'custom-stop-marker visited-stop',
            html: '<div class="stop-marker-inner" style="width:26px;height:26px;border-radius:50%;background:#10b981;border:2px solid #ffffff;box-shadow:0 2px 6px rgba(15,23,42,0.2);display:flex;align-items:center;justify-content:center;color:#fff;"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg></div>',
            iconSize: [26, 26],
            iconAnchor: [13, 13]
        });
    }
    return L.divIcon({
        className: 'custom-stop-marker',
        html: '<div class="stop-marker-inner" style="width:22px;height:22px;border-radius:50%;background:#ffffff;border:2.5px solid #64748b;box-shadow:0 1px 4px rgba(15,23,42,0.2);"></div>',
        iconSize: [22, 22],
        iconAnchor: [11, 11]
    });
}

function BusMapLeaflet({ stops = [], busLocation = null, userLocation = null, myStopId = null, visitedStops = [], height = '400px' }) {
    const mapRef = useRef(null);
    const mapInstanceRef = useRef(null);
    const busMarkerRef = useRef(null);
    const userMarkerRef = useRef(null);
    const routeLineRef = useRef(null);
    const stopMarkersRef = useRef([]);
    const lastRouteIdRef = useRef(null);

    const animationRef = useRef(null);
    const currentPositionRef = useRef(null);
    const targetPositionRef = useRef(null);
    const animationStartTimeRef = useRef(null);
    const currentBearingRef = useRef(0);
    const targetBearingRef = useRef(0);

    const [isZoomLocked, setIsZoomLocked] = useState(true);
    const isZoomLockedRef = useRef(true);
    const hasInitializedRef = useRef(false);
    const lastUpdateReceivedRef = useRef(0);
    const MIN_UPDATE_INTERVAL = 1000;

    useEffect(() => {
        isZoomLockedRef.current = isZoomLocked;
    }, [isZoomLocked]);

    useEffect(() => {
        if (!mapRef.current || mapInstanceRef.current) return;

        const map = L.map(mapRef.current, {
            zoomControl: true,
            scrollWheelZoom: true
        }).setView([DEFAULT_CENTER.lat, DEFAULT_CENTER.lng], 13);

        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '© OpenStreetMap contributors',
            maxZoom: 19
        }).addTo(map);

        mapInstanceRef.current = map;

        return () => {
            if (animationRef.current) {
                cancelAnimationFrame(animationRef.current);
            }
            if (userMarkerRef.current) {
                userMarkerRef.current.remove();
                userMarkerRef.current = null;
            }
            if (mapInstanceRef.current) {
                mapInstanceRef.current.remove();
                mapInstanceRef.current = null;
            }
        };
    }, []);

    // Render Student/User "You are here" marker (only when userLocation prop is provided)
    useEffect(() => {
        if (!mapInstanceRef.current) return;
        const map = mapInstanceRef.current;

        if (!userLocation || !Number.isFinite(userLocation.latitude) || !Number.isFinite(userLocation.longitude)) {
            if (userMarkerRef.current) {
                userMarkerRef.current.remove();
                userMarkerRef.current = null;
            }
            return;
        }

        const latLng = [Number(userLocation.latitude), Number(userLocation.longitude)];
        if (!userMarkerRef.current) {
            const userIcon = L.divIcon({
                className: 'user-location-marker',
                html: '<div class="user-location-pulse"></div><div class="user-location-dot" title="You are here"></div>',
                iconSize: [28, 28],
                iconAnchor: [14, 14]
            });

            userMarkerRef.current = L.marker(latLng, {
                icon: userIcon,
                zIndexOffset: 900
            }).addTo(map);
            userMarkerRef.current.bindPopup(createUserLocationPopupHtml(userLocation));
        } else {
            userMarkerRef.current.setLatLng(latLng);
            userMarkerRef.current.setPopupContent(createUserLocationPopupHtml(userLocation));
        }
    }, [userLocation]);

    // Render stops and route polyline
    useEffect(() => {
        if (!mapInstanceRef.current || !stops.length) return;
        const map = mapInstanceRef.current;

        stopMarkersRef.current.forEach((marker) => marker.remove());
        stopMarkersRef.current = [];

        if (routeLineRef.current) {
            routeLineRef.current.remove();
            routeLineRef.current = null;
        }

        const coordinates = [];
        stops.forEach((stop) => {
            const isMyStop = stop.id === myStopId;
            const isVisited = visitedStops.includes(stop.id);

            const marker = L.marker([stop.latitude, stop.longitude], {
                icon: createLeafletStopIcon({ isMyStop, isVisited })
            }).addTo(map);

            marker.bindPopup(createStopPopupHtml(stop, { isMyStop, isVisited }));
            stopMarkersRef.current.push(marker);
            coordinates.push([stop.latitude, stop.longitude]);
        });

        const currentRouteId = stops[0].route_id || stops[0].routeId || null;
        const lastRouteId = lastRouteIdRef.current;

        if (coordinates.length > 1) {
            const routeLine = L.polyline(coordinates, {
                color: '#6366f1',
                weight: 5,
                opacity: 0.6,
                smoothFactor: 1
            }).addTo(map);

            routeLineRef.current = routeLine;

            if (!hasInitializedRef.current || currentRouteId !== lastRouteId) {
                map.fitBounds(routeLine.getBounds(), { padding: [50, 50] });
                hasInitializedRef.current = true;
                lastRouteIdRef.current = currentRouteId;
            }
        }
    }, [stops]);

    // Update stop states without refitting bounds
    useEffect(() => {
        if (!mapInstanceRef.current || !stops.length) return;

        stopMarkersRef.current.forEach((marker, index) => {
            const stop = stops[index];
            if (!stop) return;

            const isMyStop = stop.id === myStopId;
            const isVisited = visitedStops.includes(stop.id);
            marker.setIcon(createLeafletStopIcon({ isMyStop, isVisited }));
            marker.setPopupContent(createStopPopupHtml(stop, { isMyStop, isVisited }));
        });
    }, [visitedStops, myStopId, stops]);

    // Animate bus marker smoothly using LERP
    useEffect(() => {
        if (!mapInstanceRef.current) return;

        if (!busLocation) {
            if (busMarkerRef.current) {
                busMarkerRef.current.remove();
                busMarkerRef.current = null;
                currentPositionRef.current = null;
                targetPositionRef.current = null;
            }
            return;
        }

        const now = Date.now();
        if (now - lastUpdateReceivedRef.current < MIN_UPDATE_INTERVAL && lastUpdateReceivedRef.current !== 0) {
            return;
        }
        const prevUpdateTime = lastUpdateReceivedRef.current;
        lastUpdateReceivedRef.current = now;

        const map = mapInstanceRef.current;
        const newPosition = {
            latitude: busLocation.latitude,
            longitude: busLocation.longitude
        };

        if (!busMarkerRef.current) {
            const busIcon = L.divIcon({
                className: 'custom-bus-marker',
                html: `
                    <div class="bus-marker-inner" style="background:#2563eb;border:2.5px solid #ffffff;border-radius:50%;box-shadow:0 3px 10px rgba(37,99,235,0.35);display:flex;align-items:center;justify-content:center;">
                        <div class="bus-icon" style="transform: rotate(0deg); transition: transform 0.3s ease; display:flex;align-items:center;justify-content:center;color:#ffffff;">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6v6"/><path d="M15 6v6"/><path d="M2 12h19.6"/><path d="M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3"/><circle cx="7" cy="18" r="2"/><path d="M9 18h5"/><circle cx="16" cy="18" r="2"/></svg>
                        </div>
                        <div class="bus-pulse"></div>
                    </div>
                `,
                iconSize: [60, 60],
                iconAnchor: [30, 30]
            });

            busMarkerRef.current = L.marker([newPosition.latitude, newPosition.longitude], {
                icon: busIcon,
                zIndexOffset: 1000
            }).addTo(map);

            currentPositionRef.current = newPosition;
            targetPositionRef.current = newPosition;
            map.setView([newPosition.latitude, newPosition.longitude], map.getZoom());
        } else {
            let dynamicDuration = prevUpdateTime > 0 ? now - prevUpdateTime : 1000;
            if (dynamicDuration < 1000) dynamicDuration = 1000;
            if (dynamicDuration > 15000) dynamicDuration = 5000;

            if (animationRef.current) {
                cancelAnimationFrame(animationRef.current);
                animationRef.current = null;
            }
            const actualLatLng = busMarkerRef.current.getLatLng();
            currentPositionRef.current = {
                latitude: actualLatLng.lat,
                longitude: actualLatLng.lng
            };

            targetPositionRef.current = newPosition;
            targetBearingRef.current = calculateBearing(currentPositionRef.current, newPosition);
            const segmentDuration = dynamicDuration;

            const animateSegment = (timestamp) => {
                if (!animationStartTimeRef.current) animationStartTimeRef.current = timestamp;
                const elapsed = timestamp - animationStartTimeRef.current;
                const progress = Math.min(elapsed / segmentDuration, 1);
                const easeProgress = 1 - Math.pow(1 - progress, 3);

                if (currentPositionRef.current && targetPositionRef.current) {
                    const newLat = lerp(currentPositionRef.current.latitude, targetPositionRef.current.latitude, easeProgress);
                    const newLng = lerp(currentPositionRef.current.longitude, targetPositionRef.current.longitude, easeProgress);
                    const newBearing = interpolateBearing(currentBearingRef.current, targetBearingRef.current, easeProgress);

                    if (busMarkerRef.current) {
                        busMarkerRef.current.setLatLng([newLat, newLng]);
                        const markerElement = busMarkerRef.current.getElement();
                        const busIconElement = markerElement?.querySelector('.bus-icon');
                        if (busIconElement) {
                            busIconElement.style.transform = `rotate(${newBearing}deg)`;
                        }
                    }

                    if (progress < 1) {
                        animationRef.current = requestAnimationFrame(animateSegment);
                    } else {
                        currentPositionRef.current = { ...targetPositionRef.current };
                        currentBearingRef.current = targetBearingRef.current;
                        animationStartTimeRef.current = null;
                    }
                }
            };

            animationStartTimeRef.current = null;
            animationRef.current = requestAnimationFrame(animateSegment);
        }

        if (isZoomLockedRef.current) {
            const bounds = map.getBounds();
            const buffer = 0.1;
            const latRange = bounds.getNorth() - bounds.getSouth();
            const lngRange = bounds.getEast() - bounds.getWest();

            const innerBounds = L.latLngBounds(
                [bounds.getSouth() + latRange * buffer, bounds.getWest() + lngRange * buffer],
                [bounds.getNorth() - latRange * buffer, bounds.getEast() - lngRange * buffer]
            );

            if (!innerBounds.contains([newPosition.latitude, newPosition.longitude])) {
                map.panTo([newPosition.latitude, newPosition.longitude], {
                    animate: true,
                    duration: 1.5
                });
            }
        }
    }, [busLocation]);

    useEffect(() => {
        return () => {
            if (animationRef.current) {
                cancelAnimationFrame(animationRef.current);
            }
        };
    }, []);

    return (
        <div className="bus-map-container">
            <div
                ref={mapRef}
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
                        onClick: () => setIsZoomLocked(!isZoomLocked)
                    },
                    {
                        id: 'fit',
                        icon: <FaSearchLocation />,
                        label: 'Fit Route',
                        active: false,
                        onClick: () => {
                            if (mapInstanceRef.current && routeLineRef.current) {
                                mapInstanceRef.current.fitBounds(routeLineRef.current.getBounds(), { padding: [50, 50] });
                            }
                        }
                    },
                    ...(busLocation
                        ? [
                              {
                                  id: 'bus',
                                  icon: <FaBus />,
                                  label: 'Center Bus',
                                  active: false,
                                  onClick: () => {
                                      if (mapInstanceRef.current) {
                                          mapInstanceRef.current.panTo([busLocation.latitude, busLocation.longitude], { animate: true });
                                      }
                                  }
                              }
                          ]
                        : []),
                    ...(userLocation
                        ? [
                              {
                                  id: 'me',
                                  icon: <FaCrosshairs />,
                                  label: 'My Location',
                                  active: false,
                                  onClick: () => {
                                      if (mapInstanceRef.current) {
                                          mapInstanceRef.current.panTo([userLocation.latitude, userLocation.longitude], { animate: true });
                                      }
                                  }
                              }
                          ]
                        : [])
                ]}
            />

            {!busLocation && (
                <div className="map-overlay">
                    <p><FaBus /> Waiting for bus to start trip...</p>
                </div>
            )}
        </div>
    );
}

export default BusMapLeaflet;
