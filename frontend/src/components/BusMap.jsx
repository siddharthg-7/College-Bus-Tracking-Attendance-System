/**
 * Bus Map Component
 * Uses official Google Maps when VITE_GOOGLE_MAPS_API_KEY is configured,
 * and falls back seamlessly to Leaflet if the key is missing or auth fails.
 */

import { useCallback, useEffect, useState } from 'react';
import BusMapGoogle from './BusMapGoogle';
import BusMapLeaflet from './BusMapLeaflet';
import {
    fetchGoogleMapsConfig,
    hasGoogleMapsKey,
    hasGoogleMapsAuthFailed,
    subscribeGoogleMapsAuthFailure
} from '../services/googleMaps.service';
import './BusMap.css';

function BusMap(props) {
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
        return <BusMapLeaflet {...props} />;
    }

    return <BusMapGoogle {...props} onFallback={handleFallback} />;
}

export default BusMap;
