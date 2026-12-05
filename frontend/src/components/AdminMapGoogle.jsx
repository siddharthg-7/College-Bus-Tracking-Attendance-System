/**
 * Google Maps Implementation for AdminMap
 * Multi-bus fleet monitor using Google Maps AdvancedMarkerElement with smooth LERP
 * and automatic fallback to Leaflet if loading or auth fails.
 */

import { useEffect, useRef, useState } from 'react';
import { loadGoogleMaps } from '../services/googleMaps.service';
import {
    DEFAULT_INDIA_CENTER,
    lerp,
    calculateBearing,
    getBusColor,
    createBusPopupHtml,
    createAdminBusMarkerElement
} from '../services/mapUtils';

function AdminMapGoogle({ buses = [], height = '500px', selectedBusId = null, onFallback }) {
    const mapRef = useRef(null);
    const googleApiRef = useRef(null);
    const mapInstanceRef = useRef(null);
    const infoWindowRef = useRef(null);
    const busMarkersRef = useRef(new Map()); // busId -> { marker, bus }
    const animationsRef = useRef(new Map());
    const hasCenteredRef = useRef(false);

    const [mapReady, setMapReady] = useState(false);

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
                    center: DEFAULT_INDIA_CENTER,
                    zoom: 5,
                    mapId: gmaps.mapId,
                    mapTypeControl: false,
                    streetViewControl: false,
                    fullscreenControl: true,
                    gestureHandling: 'greedy'
                });

                mapInstanceRef.current = map;
                infoWindowRef.current = new gmaps.InfoWindow();
                setMapReady(true);
            } catch (error) {
                console.warn('Google Maps initialization failed in AdminMap; switching to Leaflet fallback.', error);
                if (!cancelled && onFallback) {
                    onFallback();
                }
            }
        }

        initMap();

        return () => {
            cancelled = true;
            animationsRef.current.forEach((id) => cancelAnimationFrame(id));
            animationsRef.current.clear();
            busMarkersRef.current.forEach(({ marker }) => {
                try { marker.map = null; } catch { /* ignore unmount cleanup */ }
            });
            busMarkersRef.current.clear();
            if (infoWindowRef.current) {
                try { infoWindowRef.current.close(); } catch { /* ignore unmount cleanup */ }
            }
            mapInstanceRef.current = null;
        };
    }, [onFallback]);

    useEffect(() => {
        if (!mapReady || !mapInstanceRef.current || !googleApiRef.current) return;
        const map = mapInstanceRef.current;
        const gmaps = googleApiRef.current;

        const incomingIds = new Set(
            buses.filter((b) => b.current_lat && b.current_lng).map((b) => b.id)
        );
        busMarkersRef.current.forEach((entry, id) => {
            if (!incomingIds.has(id)) {
                if (animationsRef.current.has(id)) {
                    cancelAnimationFrame(animationsRef.current.get(id));
                    animationsRef.current.delete(id);
                }
                entry.marker.map = null;
                busMarkersRef.current.delete(id);
            }
        });

        buses.forEach((bus) => {
            if (!bus.current_lat || !bus.current_lng) return;
            const targetLat = Number(bus.current_lat);
            const targetLng = Number(bus.current_lng);

            if (busMarkersRef.current.has(bus.id)) {
                const entry = busMarkersRef.current.get(bus.id);
                entry.bus = bus;
                const { marker } = entry;

                const pos = marker.position;
                const startLat = typeof pos?.lat === 'function' ? pos.lat() : pos?.lat ?? targetLat;
                const startLng = typeof pos?.lng === 'function' ? pos.lng() : pos?.lng ?? targetLng;
                const startTime = performance.now();
                const duration = 2000;

                // Update marker status ring color if status changed
                const inner = marker.content?.querySelector?.('.bus-marker-inner');
                if (inner) {
                    inner.style.background = getBusColor(bus.status);
                }

                const bearing = calculateBearing(
                    { lat: startLat, lng: startLng },
                    { lat: targetLat, lng: targetLng }
                );

                if (animationsRef.current.has(bus.id)) {
                    cancelAnimationFrame(animationsRef.current.get(bus.id));
                }

                function animate(currentTime) {
                    const elapsed = currentTime - startTime;
                    const progress = Math.min(elapsed / duration, 1);
                    const easeProgress = 1 - Math.pow(1 - progress, 3);

                    const currentLat = lerp(startLat, targetLat, easeProgress);
                    const currentLng = lerp(startLng, targetLng, easeProgress);

                    marker.position = { lat: currentLat, lng: currentLng };

                    const iconEl = marker.content?.querySelector?.('.bus-icon');
                    if (iconEl) {
                        iconEl.style.transform = `rotate(${bearing}deg)`;
                    }

                    if (progress < 1) {
                        animationsRef.current.set(bus.id, requestAnimationFrame(animate));
                    }
                }

                animationsRef.current.set(bus.id, requestAnimationFrame(animate));
            } else {
                const marker = new gmaps.AdvancedMarkerElement({
                    map,
                    position: { lat: targetLat, lng: targetLng },
                    content: createAdminBusMarkerElement(bus.status),
                    zIndex: 1000,
                    title: `Bus ${bus.bus_number}`,
                    gmpClickable: true
                });

                const entry = { marker, bus };
                marker.addListener('gmp-click', () => {
                    if (!infoWindowRef.current) return;
                    infoWindowRef.current.setContent(createBusPopupHtml(entry.bus));
                    infoWindowRef.current.open({ anchor: marker, map });
                });

                busMarkersRef.current.set(bus.id, entry);
            }
        });

        // Fit map to active fleet on first load
        if (!hasCenteredRef.current && busMarkersRef.current.size > 0) {
            if (busMarkersRef.current.size === 1) {
                const onlyEntry = Array.from(busMarkersRef.current.values())[0];
                const pos = onlyEntry.marker.position;
                map.setCenter(pos);
                map.setZoom(13);
            } else {
                const bounds = new gmaps.LatLngBounds();
                busMarkersRef.current.forEach(({ marker }) => {
                    bounds.extend(marker.position);
                });
                map.fitBounds(bounds, 60);
            }
            hasCenteredRef.current = true;
        }
    }, [mapReady, buses]);

    useEffect(() => {
        if (!mapReady || !mapInstanceRef.current || !selectedBusId) return;
        const entry = busMarkersRef.current.get(selectedBusId);
        if (!entry || !entry.marker?.position) return;
        mapInstanceRef.current.panTo(entry.marker.position);
        mapInstanceRef.current.setZoom(15);
        if (infoWindowRef.current) {
            infoWindowRef.current.setContent(createBusPopupHtml(entry.bus));
            infoWindowRef.current.open({ anchor: entry.marker, map: mapInstanceRef.current });
        }
    }, [mapReady, selectedBusId]);

    return (
        <div className="admin-map-container">
            <div
                ref={mapRef}
                className="admin-map"
                style={{ height, width: '100%', borderRadius: '1rem', border: '1px solid var(--border)' }}
            />
        </div>
    );
}

export default AdminMapGoogle;
