/**
 * Admin Map Component
 * Uses official Google Maps when VITE_GOOGLE_MAPS_API_KEY is configured,
 * and falls back seamlessly to Leaflet if the key is missing or auth fails.
 */

import { useCallback, useEffect, useState } from 'react';
import AdminMapGoogle from './AdminMapGoogle';
import AdminMapLeaflet from './AdminMapLeaflet';
import {
    fetchGoogleMapsConfig,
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
        let active = true;
        fetchGoogleMapsConfig().then(() => {
            if (active && hasGoogleMapsKey() && !hasGoogleMapsAuthFailed()) {
                setUseFallback(false);
            }
        });
        const unsub = subscribeGoogleMapsAuthFailure(() => setUseFallback(true));
        return () => {
            active = false;
            unsub();
        };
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
