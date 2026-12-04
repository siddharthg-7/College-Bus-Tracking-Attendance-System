/**
 * Bus Map Component
 * Uses official Google Maps when configured, and supports explicit 2D/3D viewMode
 * switching (3D MapLibre Navigation vs 2D Google Maps / Leaflet fallback).
 */

import { useCallback, useEffect, useState } from 'react';
import BusMapGoogle from './BusMapGoogle';
import BusMap3D from './BusMap3D';
import BusMapLeaflet from './BusMapLeaflet';
import {
    fetchGoogleMapsConfig,
    hasGoogleMapsKey,
    hasGoogleMapsAuthFailed,
    subscribeGoogleMapsAuthFailure
} from '../services/googleMaps.service';
import './BusMap.css';

function BusMap({ prefer3DFallback = false, viewMode, ...props }) {
    const [useFallback, setUseFallback] = useState(
        () => !hasGoogleMapsKey() || hasGoogleMapsAuthFailed()
    );
    const [force2D, setForce2D] = useState(false);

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

    const want3D = viewMode === '3d' || (viewMode !== '2d' && useFallback && prefer3DFallback);

    if (want3D && !force2D) {
        return <BusMap3D {...props} onFallback={() => setForce2D(true)} />;
    }

    if (useFallback) {
        return <BusMapLeaflet {...props} />;
    }

    return <BusMapGoogle {...props} onFallback={handleFallback} />;
}

export default BusMap;
