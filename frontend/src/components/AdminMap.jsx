/**
 * Admin Map Component
 * Uses official Google Maps when VITE_GOOGLE_MAPS_API_KEY is configured,
 * and falls back seamlessly to Leaflet if the key is missing or auth fails.
 */

import { useCallback, useEffect, useState } from 'react';
import AdminMapGoogle from './AdminMapGoogle';
import AdminMapLeaflet from './AdminMapLeaflet';
import {
    hasGoogleMapsKey,
    hasGoogleMapsAuthFailed,
    subscribeGoogleMapsAuthFailure
} from '../services/googleMaps.service';
import './BusMap.css';

function AdminMap(props) {
    const [useFallback, setUseFallback] = useState(
        () => !hasGoogleMapsKey() || hasGoogleMapsAuthFailed()
    );

    useEffect(() => {
        return subscribeGoogleMapsAuthFailure(() => setUseFallback(true));
    }, []);

    const handleFallback = useCallback(() => {
        setUseFallback(true);
    }, []);

    if (useFallback) {
        return <AdminMapLeaflet {...props} />;
    }

    return <AdminMapGoogle {...props} onFallback={handleFallback} />;
}

export default AdminMap;
