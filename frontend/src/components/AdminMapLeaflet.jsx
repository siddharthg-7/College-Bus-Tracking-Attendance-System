/**
 * Leaflet Fallback for AdminMap
 * Used automatically when VITE_GOOGLE_MAPS_API_KEY is not set or Google Maps fails to authenticate.
 */

import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
    DEFAULT_INDIA_CENTER,
    lerp,
    calculateBearing,
    getBusColor,
    createBusPopupHtml
} from '../services/mapUtils';

function AdminMapLeaflet({ buses = [], height = '500px', selectedBusId = null }) {
    const mapRef = useRef(null);
    const mapInstanceRef = useRef(null);
    const busMarkersRef = useRef(new Map());
    const animationsRef = useRef(new Map());

    useEffect(() => {
        if (!mapRef.current || mapInstanceRef.current) return;

        const map = L.map(mapRef.current).setView(
            [DEFAULT_INDIA_CENTER.lat, DEFAULT_INDIA_CENTER.lng],
            5
        );

        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '© OpenStreetMap contributors',
            maxZoom: 19
        }).addTo(map);

        mapInstanceRef.current = map;

        return () => {
            if (mapInstanceRef.current) {
                mapInstanceRef.current.remove();
                mapInstanceRef.current = null;
            }
            animationsRef.current.forEach((id) => cancelAnimationFrame(id));
            animationsRef.current.clear();
            busMarkersRef.current.clear();
        };
    }, []);

    useEffect(() => {
        if (!mapInstanceRef.current) return;
        const map = mapInstanceRef.current;

        const incomingIds = new Set(
            buses.filter((b) => b.current_lat && b.current_lng).map((b) => b.id)
        );
        busMarkersRef.current.forEach((marker, id) => {
            if (!incomingIds.has(id)) {
                if (animationsRef.current.has(id)) {
                    cancelAnimationFrame(animationsRef.current.get(id));
                    animationsRef.current.delete(id);
                }
                marker.remove();
                busMarkersRef.current.delete(id);
            }
        });

        buses.forEach((bus) => {
            if (!bus.current_lat || !bus.current_lng) return;

            if (busMarkersRef.current.has(bus.id)) {
                const marker = busMarkersRef.current.get(bus.id);
                const startPos = marker.getLatLng();
                const targetLat = bus.current_lat;
                const targetLng = bus.current_lng;
                const startTime = performance.now();
                const duration = 2000;

                const bearing = calculateBearing(
                    { lat: startPos.lat, lng: startPos.lng },
                    { lat: targetLat, lng: targetLng }
                );

                if (animationsRef.current.has(bus.id)) {
                    cancelAnimationFrame(animationsRef.current.get(bus.id));
                }

                function animate(currentTime) {
                    const elapsed = currentTime - startTime;
                    const progress = Math.min(elapsed / duration, 1);
                    const easeProgress = 1 - Math.pow(1 - progress, 3);

                    const currentLat = lerp(startPos.lat, targetLat, easeProgress);
                    const currentLng = lerp(startPos.lng, targetLng, easeProgress);

                    marker.setLatLng([currentLat, currentLng]);

                    const element = marker.getElement();
                    const iconEl = element?.querySelector('.bus-icon');
                    if (iconEl) iconEl.style.transform = `rotate(${bearing}deg)`;

                    if (progress < 1) {
                        animationsRef.current.set(bus.id, requestAnimationFrame(animate));
                    }
                }

                animationsRef.current.set(bus.id, requestAnimationFrame(animate));
                marker.setPopupContent(createBusPopupHtml(bus));
            } else {
                const busIcon = L.divIcon({
                    className: 'custom-bus-marker',
                    html: `
                        <div class="bus-marker-inner" style="background: ${getBusColor(bus.status)}; border: 2px solid white; box-shadow: 0 2px 8px rgba(15,23,42,0.28); border-radius: 50%; display: flex; align-items: center; justify-content: center;">
                            <div class="bus-icon" style="display:flex;align-items:center;justify-content:center;color:#ffffff;transition: transform 0.3s ease;">
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6v6"/><path d="M15 6v6"/><path d="M2 12h19.6"/><path d="M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3"/><circle cx="7" cy="18" r="2"/><path d="M9 18h5"/><circle cx="16" cy="18" r="2"/></svg>
                            </div>
                        </div>
                    `,
                    iconSize: [45, 45],
                    iconAnchor: [22, 22]
                });

                const marker = L.marker([bus.current_lat, bus.current_lng], {
                    icon: busIcon,
                    zIndexOffset: 1000
                }).addTo(map);

                marker.bindPopup(createBusPopupHtml(bus));
                busMarkersRef.current.set(bus.id, marker);

                if (busMarkersRef.current.size === 1) {
                    map.setView([bus.current_lat, bus.current_lng], 13);
                }
            }
        });
    }, [buses]);

    useEffect(() => {
        if (!mapInstanceRef.current || !selectedBusId) return;
        const marker = busMarkersRef.current.get(selectedBusId);
        if (!marker) return;
        mapInstanceRef.current.setView(marker.getLatLng(), 15, { animate: true });
        marker.openPopup();
    }, [selectedBusId]);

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

export default AdminMapLeaflet;
