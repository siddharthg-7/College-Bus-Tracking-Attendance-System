/**
 * Shared Map Utilities
 * Common geometry, animation, marker DOM builders, and popup templates
 * shared across Google Maps and Leaflet map components.
 */

export const DEFAULT_CENTER = { lat: 17.4124, lng: 78.3970 };
export const DEFAULT_INDIA_CENTER = { lat: 20.5937, lng: 78.9629 };

/**
 * Linear interpolation between two numeric values.
 */
export function lerp(start, end, t) {
    return start + (end - start) * t;
}

/**
 * Calculate bearing (angle in degrees, 0-360) between two coordinates.
 * Accepts either { latitude, longitude } or { lat, lng }.
 */
export function calculateBearing(from, to) {
    const fromLat = from.latitude ?? from.lat;
    const fromLng = from.longitude ?? from.lng;
    const toLat = to.latitude ?? to.lat;
    const toLng = to.longitude ?? to.lng;

    const lat1 = (fromLat * Math.PI) / 180;
    const lat2 = (toLat * Math.PI) / 180;
    const dLon = ((toLng - fromLng) * Math.PI) / 180;

    const y = Math.sin(dLon) * Math.cos(lat2);
    const x =
        Math.cos(lat1) * Math.sin(lat2) -
        Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);

    const bearing = (Math.atan2(y, x) * 180) / Math.PI;
    return (bearing + 360) % 360;
}

/**
 * Compute shortest angular interpolation step across the 0/360 wraparound.
 */
export function interpolateBearing(startBearing, targetBearing, t) {
    let diff = targetBearing - startBearing;
    if (diff > 180) diff -= 360;
    if (diff < -180) diff += 360;
    return startBearing + diff * t;
}

/**
 * Escape HTML special characters before injecting text into popup strings.
 */
export function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

export function getBusColor(status) {
    switch (status) {
        case 'active':
            return '#10b981';
        case 'breakdown':
            return '#ef4444';
        case 'maintenance':
            return '#f59e0b';
        default:
            return '#6366f1';
    }
}

export function createStopPopupHtml(stop, { isMyStop = false, isVisited = false } = {}) {
    const label = isMyStop ? 'Your Stop' : `Stop #${escapeHtml(stop.sequence_order)}`;
    const visitedRow = isVisited
        ? '<p style="color: #10b981; font-weight: bold;">✅ Visited</p>'
        : '';

    return `
        <div class="map-popup">
            <h4>${escapeHtml(stop.name)}</h4>
            <p>${label}</p>
            ${visitedRow}
        </div>
    `;
}

export function createBusPopupHtml(bus) {
    const color = getBusColor(bus.status);
    return `
        <div class="map-popup">
            <h4>Bus ${escapeHtml(bus.bus_number)}</h4>
            <p><strong>Driver:</strong> ${escapeHtml(bus.driver_name || 'Unassigned')}</p>
            <p><strong>Route:</strong> ${escapeHtml(bus.route_name || 'N/A')}</p>
            <p><strong>Status:</strong> <span class="badge" style="background: ${color}; color: white; padding: 2px 6px; border-radius: 4px;">${escapeHtml(bus.status)}</span></p>
            <p class="text-xs text-muted" style="font-size: 0.75rem; margin-top: 5px;">Last update: ${new Date().toLocaleTimeString()}</p>
        </div>
    `;
}

/**
 * Create a DOM element for a stop marker (used by Google AdvancedMarkerElement).
 */
export function createStopMarkerElement({ isMyStop = false, isVisited = false } = {}) {
    const wrapper = document.createElement('div');
    wrapper.className = 'custom-stop-marker';

    let emoji = '🚏';
    let size = 40;
    if (isMyStop) {
        wrapper.classList.add('my-stop');
        emoji = '📍';
        size = 50;
    } else if (isVisited) {
        wrapper.classList.add('visited-stop');
        emoji = '✅';
        size = 45;
    }

    wrapper.style.width = `${size}px`;
    wrapper.style.height = `${size}px`;
    wrapper.style.cursor = 'pointer';

    const inner = document.createElement('div');
    inner.className = 'stop-marker-inner';
    inner.textContent = emoji;
    wrapper.appendChild(inner);

    return wrapper;
}

/**
 * Create a DOM element for the live single-bus marker (used by Google AdvancedMarkerElement).
 */
export function createBusMarkerElement() {
    const wrapper = document.createElement('div');
    wrapper.className = 'custom-bus-marker gmaps-bus-anchor';

    wrapper.innerHTML = `
        <div class="bus-marker-inner">
            <div class="bus-icon" style="transform: rotate(0deg); transition: transform 0.5s ease;">🚌</div>
            <div class="bus-pulse"></div>
        </div>
    `;

    return wrapper;
}

/**
 * Create a DOM element for an admin fleet bus marker (used by Google AdvancedMarkerElement).
 */
export function createAdminBusMarkerElement(status) {
    const wrapper = document.createElement('div');
    wrapper.className = 'custom-bus-marker gmaps-admin-bus-anchor';
    wrapper.style.cursor = 'pointer';

    const color = getBusColor(status);
    wrapper.innerHTML = `
        <div class="bus-marker-inner" style="width: 45px; height: 45px; background: ${color}; border: 2px solid white; box-shadow: 0 0 10px rgba(0,0,0,0.3); border-radius: 50%;">
            <div class="bus-icon" style="font-size: 1.6rem; transition: transform 0.5s ease;">🚌</div>
        </div>
    `;

    return wrapper;
}

export function createUserLocationPopupHtml(userLocation) {
    const accText = Number.isFinite(userLocation?.accuracy)
        ? `<p>Accuracy: ±${Math.round(userLocation.accuracy)}m</p>`
        : '';
    return `
        <div class="map-popup">
            <h4>You Are Here</h4>
            <p>Your current GPS location</p>
            ${accText}
        </div>
    `;
}

/**
 * Create a compact pulsing blue "You are here" marker DOM element for StudentDashboard.
 */
export function createUserLocationMarkerElement() {
    const wrapper = document.createElement('div');
    wrapper.className = 'user-location-marker gmaps-user-anchor';
    wrapper.style.cursor = 'pointer';
    wrapper.innerHTML = `
        <div class="user-location-pulse"></div>
        <div class="user-location-dot" title="You are here"></div>
    `;
    return wrapper;
}
