/**
 * Google Maps Implementation for BusMap
 * Features:
 * - Google Maps JavaScript API with AdvancedMarkerElement
 * - Cached Google Directions API road-snapped route polyline (straight-line fallback)
 * - 60fps LERP marker animation and bearing rotation
 * - Auto-fallback to Leaflet via onFallback if loading or auth fails
 */

import { useEffect, useRef, useState } from 'react';
import { FaLock, FaLockOpen, FaSearchLocation, FaBus, FaTrafficLight, FaCrosshairs } from 'react-icons/fa';
import MapIconControls from './MapIconControls';
import { loadGoogleMaps, getRoadRoutePath } from '../services/googleMaps.service';
import {
    DEFAULT_CENTER,
    lerp,
    calculateBearing,
    interpolateBearing,
    createStopPopupHtml,
    createStopMarkerElement,
    createBusMarkerElement,
    createUserLocationMarkerElement,
    createUserLocationPopupHtml
} from '../services/mapUtils';

function BusMapGoogle({
    stops = [],
    busLocation = null,
    userLocation = null,
    myStopId = null,
    visitedStops = [],
    height = '400px',
    showTraffic = false,
    onFallback
}) {
    const mapRef = useRef(null);
    const googleApiRef = useRef(null);
    const mapInstanceRef = useRef(null);
    const trafficLayerRef = useRef(null);
    const infoWindowRef = useRef(null);
    const busMarkerRef = useRef(null);
    const userMarkerRef = useRef(null);
    const userLocationRef = useRef(userLocation);
    const routeLineRef = useRef(null);
    const routeBoundsRef = useRef(null);
    const stopMarkersRef = useRef([]);
    const lastRouteIdRef = useRef(null);

    const animationRef = useRef(null);
    const currentPositionRef = useRef(null);
    const targetPositionRef = useRef(null);
    const animationStartTimeRef = useRef(null);
    const currentBearingRef = useRef(0);
    const targetBearingRef = useRef(0);

    const [mapReady, setMapReady] = useState(false);
    const [trafficEnabled, setTrafficEnabled] = useState(showTraffic);
    const [isZoomLocked, setIsZoomLocked] = useState(true);
    const isZoomLockedRef = useRef(true);
    const myStopIdRef = useRef(myStopId);
    const visitedStopsRef = useRef(visitedStops);
    const hasInitializedRef = useRef(false);
    const lastUpdateReceivedRef = useRef(0);
    const MIN_UPDATE_INTERVAL = 1000;

    useEffect(() => {
        isZoomLockedRef.current = isZoomLocked;
    }, [isZoomLocked]);

    useEffect(() => {
        myStopIdRef.current = myStopId;
        visitedStopsRef.current = visitedStops;
    }, [myStopId, visitedStops]);

    // Initialize Google Map once
    useEffect(() => {
        let cancelled = false;

        async function initMap() {
            try {
                const gmaps = await loadGoogleMaps();
                if (!gmaps || cancelled || !mapRef.current) {
                    if (!gmaps && onFallback) onFallback();
                    return;
                }

                googleApiRef.current = gmaps;

                const map = new gmaps.Map(mapRef.current, {
                    center: DEFAULT_CENTER,
                    zoom: 13,
                    mapId: gmaps.mapId,
                    mapTypeControl: false,
                    streetViewControl: false,
                    fullscreenControl: false,
                    gestureHandling: 'greedy'
                });

                mapInstanceRef.current = map;
                infoWindowRef.current = new gmaps.InfoWindow();
                setMapReady(true);
            } catch (error) {
                console.warn('Google Maps initialization failed; switching to Leaflet fallback.', error);
                if (!cancelled && onFallback) {
                    onFallback();
                }
            }
        }

        initMap();

        return () => {
            cancelled = true;
            if (animationRef.current) {
                cancelAnimationFrame(animationRef.current);
            }
            stopMarkersRef.current.forEach(({ marker }) => {
                try { marker.map = null; } catch { /* ignore unmount cleanup */ }
            });
            stopMarkersRef.current = [];
            if (busMarkerRef.current) {
                try { busMarkerRef.current.map = null; } catch { /* ignore unmount cleanup */ }
                busMarkerRef.current = null;
            }
            if (userMarkerRef.current) {
                try { userMarkerRef.current.map = null; } catch { /* ignore unmount cleanup */ }
                userMarkerRef.current = null;
            }
            if (routeLineRef.current) {
                try { routeLineRef.current.setMap(null); } catch { /* ignore unmount cleanup */ }
                routeLineRef.current = null;
            }
            if (infoWindowRef.current) {
                try { infoWindowRef.current.close(); } catch { /* ignore unmount cleanup */ }
            }
            if (trafficLayerRef.current) {
                trafficLayerRef.current.setMap(null);
                trafficLayerRef.current = null;
            }
            mapInstanceRef.current = null;
        };
    }, [onFallback]);

    // Sync showTraffic prop
    useEffect(() => {
        setTrafficEnabled(showTraffic);
    }, [showTraffic]);

    // Attach / detach Google Maps TrafficLayer (Driver-only when showTraffic=true)
    useEffect(() => {
        if (!mapReady || !mapInstanceRef.current || !googleApiRef.current?.TrafficLayer) return;

        if (showTraffic && trafficEnabled) {
            if (!trafficLayerRef.current) {
                trafficLayerRef.current = new googleApiRef.current.TrafficLayer();
            }
            trafficLayerRef.current.setMap(mapInstanceRef.current);
        } else if (trafficLayerRef.current) {
            trafficLayerRef.current.setMap(null);
        }

        return () => {
            if (trafficLayerRef.current) {
                trafficLayerRef.current.setMap(null);
            }
        };
    }, [mapReady, showTraffic, trafficEnabled]);

    // Render Student/User "You are here" marker (only when userLocation prop is provided)
    useEffect(() => {
        userLocationRef.current = userLocation;
        if (!mapReady || !mapInstanceRef.current || !googleApiRef.current) return;

        const map = mapInstanceRef.current;
        const gmaps = googleApiRef.current;

        if (!userLocation || !Number.isFinite(userLocation.latitude) || !Number.isFinite(userLocation.longitude)) {
            if (userMarkerRef.current) {
                userMarkerRef.current.map = null;
                userMarkerRef.current = null;
            }
            return;
        }

        const position = {
            lat: Number(userLocation.latitude),
            lng: Number(userLocation.longitude)
        };

        if (!userMarkerRef.current) {
            const marker = new gmaps.AdvancedMarkerElement({
                map,
                position,
                content: createUserLocationMarkerElement(),
                zIndex: 900,
                title: 'You are here',
                gmpClickable: true
            });

            marker.addListener('gmp-click', () => {
                if (!infoWindowRef.current) return;
                infoWindowRef.current.setContent(createUserLocationPopupHtml(userLocationRef.current));
                infoWindowRef.current.open({ anchor: marker, map });
            });

            userMarkerRef.current = marker;
        } else {
            userMarkerRef.current.position = position;
        }
    }, [mapReady, userLocation]);

    // Render stops and road-snapped route polyline
    useEffect(() => {
        if (!mapReady || !mapInstanceRef.current || !googleApiRef.current || !stops.length) return;
        let cancelled = false;

        const map = mapInstanceRef.current;
        const gmaps = googleApiRef.current;

        // Clear existing stop markers
        stopMarkersRef.current.forEach(({ marker }) => {
            marker.map = null;
        });
        stopMarkersRef.current = [];

        if (routeLineRef.current) {
            routeLineRef.current.setMap(null);
            routeLineRef.current = null;
        }

        const bounds = new gmaps.LatLngBounds();

        stops.forEach((stop) => {
            const isMyStop = stop.id === myStopId;
            const isVisited = visitedStops.includes(stop.id);
            const position = {
                lat: Number(stop.latitude),
                lng: Number(stop.longitude)
            };

            const marker = new gmaps.AdvancedMarkerElement({
                map,
                position,
                content: createStopMarkerElement({ isMyStop, isVisited }),
                title: stop.name,
                gmpClickable: true
            });

            const entry = { marker, stop };
            marker.addListener('gmp-click', () => {
                if (!infoWindowRef.current) return;
                const latestIsMyStop = entry.stop.id === myStopIdRef.current;
                const latestIsVisited = visitedStopsRef.current.includes(entry.stop.id);
                infoWindowRef.current.setContent(
                    createStopPopupHtml(entry.stop, {
                        isMyStop: latestIsMyStop,
                        isVisited: latestIsVisited
                    })
                );
                infoWindowRef.current.open({ anchor: marker, map });
            });

            stopMarkersRef.current.push(entry);
            bounds.extend(position);
        });

        const currentRouteId = stops[0].route_id || stops[0].routeId || null;
        const lastRouteId = lastRouteIdRef.current;

        async function drawRoute() {
            const path = await getRoadRoutePath(stops, {
                Route: gmaps.Route,
                DirectionsService: gmaps.DirectionsService,
                TravelMode: gmaps.TravelMode
            });
            if (cancelled || !mapInstanceRef.current) return;

            const pathBounds = new gmaps.LatLngBounds();
            path.forEach((pt) => pathBounds.extend(pt));
            routeBoundsRef.current = pathBounds;

            const routeLine = new gmaps.Polyline({
                path,
                geodesic: true,
                strokeColor: '#4f46e5',
                strokeOpacity: 0.85,
                strokeWeight: 5,
                map
            });

            routeLineRef.current = routeLine;

            if (!hasInitializedRef.current || currentRouteId !== lastRouteId) {
                map.fitBounds(pathBounds, 50);
                hasInitializedRef.current = true;
                lastRouteIdRef.current = currentRouteId;
            }
        }

        if (stops.length > 1) {
            routeBoundsRef.current = bounds;
            drawRoute();
        } else {
            routeBoundsRef.current = bounds;
            if (!hasInitializedRef.current) {
                map.setCenter({ lat: Number(stops[0].latitude), lng: Number(stops[0].longitude) });
                hasInitializedRef.current = true;
            }
        }

        return () => {
            cancelled = true;
        };
    }, [mapReady, stops]);

    // Update stop marker icons when visitedStops or myStopId changes
    useEffect(() => {
        if (!mapReady || !stopMarkersRef.current.length) return;

        stopMarkersRef.current.forEach(({ marker, stop }) => {
            const isMyStop = stop.id === myStopId;
            const isVisited = visitedStops.includes(stop.id);
            marker.content = createStopMarkerElement({ isMyStop, isVisited });
        });
    }, [mapReady, visitedStops, myStopId]);

    // Smoothly animate live bus location
    useEffect(() => {
        if (!mapReady || !mapInstanceRef.current || !googleApiRef.current) return;

        const map = mapInstanceRef.current;
        const gmaps = googleApiRef.current;

        if (!busLocation) {
            if (busMarkerRef.current) {
                busMarkerRef.current.map = null;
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

        const newPosition = {
            latitude: Number(busLocation.latitude),
            longitude: Number(busLocation.longitude)
        };

        if (!busMarkerRef.current) {
            const busElement = createBusMarkerElement();
            busMarkerRef.current = new gmaps.AdvancedMarkerElement({
                map,
                position: { lat: newPosition.latitude, lng: newPosition.longitude },
                content: busElement,
                zIndex: 1000,
                title: 'Live Bus'
            });

            currentPositionRef.current = newPosition;
            targetPositionRef.current = newPosition;
            map.setCenter({ lat: newPosition.latitude, lng: newPosition.longitude });
        } else {
            let dynamicDuration = prevUpdateTime > 0 ? now - prevUpdateTime : 1000;
            if (dynamicDuration < 1000) dynamicDuration = 1000;
            if (dynamicDuration > 15000) dynamicDuration = 5000;

            if (animationRef.current) {
                cancelAnimationFrame(animationRef.current);
                animationRef.current = null;
            }

            const markerPos = busMarkerRef.current.position;
            const actualLat = typeof markerPos?.lat === 'function' ? markerPos.lat() : markerPos?.lat;
            const actualLng = typeof markerPos?.lng === 'function' ? markerPos.lng() : markerPos?.lng;

            currentPositionRef.current = {
                latitude: actualLat ?? currentPositionRef.current?.latitude ?? newPosition.latitude,
                longitude: actualLng ?? currentPositionRef.current?.longitude ?? newPosition.longitude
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
                        busMarkerRef.current.position = { lat: newLat, lng: newLng };
                        const busIconElement = busMarkerRef.current.content?.querySelector?.('.bus-icon');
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
            if (bounds) {
                const ne = bounds.getNorthEast();
                const sw = bounds.getSouthWest();
                const buffer = 0.1;
                const latRange = ne.lat() - sw.lat();
                const lngRange = ne.lng() - sw.lng();

                const innerBounds = new gmaps.LatLngBounds(
                    { lat: sw.lat() + latRange * buffer, lng: sw.lng() + lngRange * buffer },
                    { lat: ne.lat() - latRange * buffer, lng: ne.lng() - lngRange * buffer }
                );

                if (!innerBounds.contains({ lat: newPosition.latitude, lng: newPosition.longitude })) {
                    map.panTo({ lat: newPosition.latitude, lng: newPosition.longitude });
                }
            }
        }
    }, [mapReady, busLocation]);

    return (
        <div className="bus-map-container">
            <div
                ref={mapRef}
                className="bus-map"
                style={{ height, width: '100%', borderRadius: 'var(--radius-lg)' }}
            />

            <MapIconControls
                items={[
                    ...(showTraffic
                        ? [
                              {
                                  id: 'traffic',
                                  icon: <FaTrafficLight />,
                                  label: trafficEnabled ? 'Hide Traffic' : 'Show Traffic',
                                  active: trafficEnabled,
                                  onClick: () => setTrafficEnabled(!trafficEnabled)
                              }
                          ]
                        : []),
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
                            if (mapInstanceRef.current && routeBoundsRef.current) {
                                mapInstanceRef.current.fitBounds(routeBoundsRef.current, 50);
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
                                          mapInstanceRef.current.panTo({
                                              lat: Number(busLocation.latitude),
                                              lng: Number(busLocation.longitude)
                                          });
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
                                          mapInstanceRef.current.panTo({
                                              lat: Number(userLocation.latitude),
                                              lng: Number(userLocation.longitude)
                                          });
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

export default BusMapGoogle;
