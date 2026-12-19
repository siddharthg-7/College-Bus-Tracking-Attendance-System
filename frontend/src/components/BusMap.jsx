/**
 * Bus Map Component
 * Defaults to 2D (Google Maps or Leaflet fallback), with an opt-in free 3D Nav mode
 * powered by MapLibre GL JS + OpenFreeMap + OSRM.
 */

import { Component, Suspense, lazy, useCallback, useEffect, useState } from 'react';
import BusMapGoogle from './BusMapGoogle';
import BusMapLeaflet from './BusMapLeaflet';
import {
    fetchGoogleMapsConfig,
    hasGoogleMapsKey,
    hasGoogleMapsAuthFailed,
    subscribeGoogleMapsAuthFailure
} from '../services/googleMaps.service';
import './BusMap.css';

const BusMapNav3D = lazy(() => import('./BusMapNav3D'));

class Nav3DErrorBoundary extends Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false };
    }
    static getDerivedStateFromError() {
        return { hasError: true };
    }
    componentDidCatch() {
        this.props.onFallback?.();
    }
    render() {
        if (this.state.hasError) return this.props.fallback;
        return this.props.children;
    }
}

function BusMap(props) {
    const [useFallback, setUseFallback] = useState(
        () => !hasGoogleMapsKey() || hasGoogleMapsAuthFailed()
    );
    const [mode3D, setMode3D] = useState(false);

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

    const render2DMap = () =>
        useFallback ? (
            <BusMapLeaflet {...props} />
        ) : (
            <BusMapGoogle {...props} onFallback={handleFallback} />
        );

    return (
        <div style={{ position: 'relative', width: '100%', height: props.height || '400px' }}>
            {mode3D ? (
                <Nav3DErrorBoundary fallback={render2DMap()} onFallback={() => setMode3D(false)}>
                    <Suspense fallback={render2DMap()}>
                        <BusMapNav3D {...props} onError={() => setMode3D(false)} />
                    </Suspense>
                </Nav3DErrorBoundary>
            ) : (
                render2DMap()
            )}
            <button
                type="button"
                onClick={() => setMode3D((v) => !v)}
                title={mode3D ? 'Switch to 2D Map' : 'Switch to 3D Navigation (MapLibre + OpenFreeMap)'}
                style={{
                    position: 'absolute',
                    top: 12,
                    left: 52,
                    zIndex: 450,
                    background: mode3D ? '#0f172a' : '#ffffff',
                    color: mode3D ? '#ffffff' : '#0f172a',
                    border: '1px solid rgba(15, 23, 42, 0.15)',
                    borderRadius: '8px',
                    padding: '6px 10px',
                    fontSize: '12px',
                    fontWeight: 600,
                    boxShadow: '0 2px 6px rgba(15, 23, 42, 0.15)',
                    cursor: 'pointer'
                }}
            >
                {mode3D ? '2D Map' : '3D Nav'}
            </button>
        </div>
    );
}

export default BusMap;
