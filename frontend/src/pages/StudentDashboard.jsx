/**
 * Student Dashboard Component
 * Shows bus location, ETA, and attendance confirmation
 */

import { useState, useEffect, useRef } from 'react';
import {
    FaBus,
    FaGraduationCap,
    FaBell,
    FaMapMarkerAlt,
    FaCheckCircle,
    FaTimesCircle,
    FaClock,
    FaLock,
    FaExclamationTriangle,
    FaChevronDown,
    FaSignOutAlt
} from 'react-icons/fa';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';
import websocketService from '../services/websocket.service';
import BusMap from '../components/BusMap';
import NotificationPanel from '../components/NotificationPanel';
import { AppShell, Badge, Button, Toast } from '../components/ui';
import './StudentDashboard.css';

// Advanced tracking features
import { AdaptiveGeofence } from '../services/location.service';

function StudentDashboard() {
    const { user, logout } = useAuth();
    const [dashboardData, setDashboardData] = useState(null);
    const [busLocation, setBusLocation] = useState(null);
    const [userLocation, setUserLocation] = useState(null);
    const [eta, setEta] = useState(null);
    const [etaMeta, setEtaMeta] = useState({ trafficDelayMin: 0, etaSource: 'dijkstra' });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [attendanceStatus, setAttendanceStatus] = useState('absent');
    const [isLocked, setIsLocked] = useState(false);
    const [showNotifications, setShowNotifications] = useState(false);
    const [visitedStops, setVisitedStops] = useState([]); // Track visited stops
    const [locationSource, setLocationSource] = useState('driver_gps');
    const [crowdSharing, setCrowdSharing] = useState(false);
    const crowdTimerRef = useRef(null);
    const [toast, setToast] = useState(null);

    const showToast = (type, message) => {
        setToast({ type, message });
        setTimeout(() => {
            setToast((prev) => (prev?.message === message ? null : prev));
        }, 4000);
    };

    // Geofencing
    const geofenceRef = useRef(null);
    const wsConnectedRef = useRef(false); // Guard: prevent duplicate WS connections
    const [busDistance, setBusDistance] = useState(null);

    // Ref to track the student's assigned bus ID so the WebSocket callback
    // can filter location updates to only the relevant bus.
    const myBusIdRef = useRef(null);
    // Ref to track the student's route ID, used to discover the bus ID via
    // ETA updates when the bus starts a trip after the page was loaded.
    const myRouteIdRef = useRef(null);
    const myStopIdRef = useRef(null);

    // Selection State
    const [availableRoutes, setAvailableRoutes] = useState([]);
    const [selectedRouteId, setSelectedRouteId] = useState('');
    const [routeStopsForSelection, setRouteStopsForSelection] = useState([]);
    const [selectedStopId, setSelectedStopId] = useState('');
    const [isSelectionLoading, setIsSelectionLoading] = useState(false);
    const [isChangingStop, setIsChangingStop] = useState(false);
    const [mobileOpen, setMobileOpen] = useState({ stop: false, route: false });

    useEffect(() => {
        fetchDashboardData();
        return () => {
            if (crowdTimerRef.current) {
                clearInterval(crowdTimerRef.current);
            }
            websocketService.disconnect();
        };
    }, []);

    // Track student's own current location locally for the "You are here" map pin
    useEffect(() => {
        if (!navigator.geolocation) return;

        const watchId = navigator.geolocation.watchPosition(
            (position) => {
                setUserLocation({
                    latitude: position.coords.latitude,
                    longitude: position.coords.longitude,
                    accuracy: position.coords.accuracy
                });
            },
            () => {
                // Silent fallback if user denies location permission
            },
            {
                enableHighAccuracy: true,
                timeout: 15000,
                maximumAge: 10000
            }
        );

        return () => {
            navigator.geolocation.clearWatch(watchId);
        };
    }, []);

    const fetchDashboardData = async () => {
        try {
            setError(null);
            const response = await axios.get('/api/student/dashboard');
            const data = response.data.data;
            if (!data) {
                throw new Error('Dashboard response has no data');
            }
            setDashboardData(data);

            if (data.hasSelection) {
                setAttendanceStatus(data.attendance?.status || 'absent');
                setIsLocked(data.attendance?.isLocked || false);

                // Store bus/route IDs in refs so the WebSocket callbacks can
                // filter updates correctly. This must happen before
                // connectWebSocket() registers the callbacks.
                if (data.bus?.id) {
                    myBusIdRef.current = data.bus.id;
                }
                if (data.stop?.routeId) {
                    myRouteIdRef.current = data.stop.routeId;
                }
                if (data.stop?.id) {
                    myStopIdRef.current = data.stop.id;
                }

                connectWebSocket(); // Connect only if we have a selection to finish setup

                // Immediately show bus on map using coordinates already in dashboard data.
                // This avoids the delay / separate HTTP round-trip before the map renders.
                if (data.bus?.current_lat && data.bus?.current_lng) {
                    setBusLocation({
                        latitude: data.bus.current_lat,
                        longitude: data.bus.current_lng
                    });
                }

                // Fetch ETA and verify active-trip status via the dedicated endpoint
                if (data.bus) {
                    await fetchBusLocation();
                }

                // Cache static route/stops bundle for offline schedule fallback
                try {
                    localStorage.setItem('offline_route_bundle', JSON.stringify(data));
                } catch {
                    // Ignore storage quota errors
                }
            } else {
                setAvailableRoutes(data.availableRoutes || []);
            }

            setLoading(false);
        } catch (error) {
            console.error('Failed to fetch dashboard data:', error);
            try {
                const cached = localStorage.getItem('offline_route_bundle');
                if (cached) {
                    const parsed = JSON.parse(cached);
                    setDashboardData(parsed);
                    setLocationSource('schedule_estimate');
                    setLoading(false);
                    showToast('error', 'Offline mode: showing cached route schedule.');
                    return;
                }
            } catch {
                // Ignore corrupt cache
            }
            setError(error.message || 'Failed to load dashboard');
            setLoading(false);
        }
    };

    const fetchBusLocation = async () => {
        try {
            const response = await axios.get('/api/student/bus-location');
            if (response.data.data?.busActive) {
                const locData = response.data.data;
                setBusLocation(locData.location);
                setEta(locData.eta);
                if (typeof locData.isLocked === 'boolean') {
                    setIsLocked(locData.isLocked);
                }
                setEtaMeta({
                    trafficDelayMin: locData.trafficDelayMin || 0,
                    etaSource: locData.etaSource || 'dijkstra'
                });
            }
        } catch (error) {
            // Non-critical: bus location will be received via WebSocket once the driver is active.
            // Do NOT set global error state here — it would replace the whole dashboard.
            console.warn('Could not fetch initial bus location (non-critical):', error.message);
        }
    };

    const connectWebSocket = () => {
        const token = localStorage.getItem('token');
        websocketService.connect(token);

        // Listen for bus location updates — only process updates for the
        // student's own bus (identified via myBusIdRef).
        // If we don't know our bus ID yet we skip the update; the ETA handler
        // below will set myBusIdRef as soon as the bus starts a trip and the
        // next location update will be accepted.
        websocketService.onLocationUpdate((data) => {
            if (!data || !data.latitude || !data.longitude) return;

            if (myBusIdRef.current !== null && String(data.busId) !== String(myBusIdRef.current)) {
                return;
            }
            if (myBusIdRef.current === null && data.busId) {
                myBusIdRef.current = data.busId;
            }

            setBusLocation({
                latitude: data.latitude,
                longitude: data.longitude
            });
            setLocationSource(data.source || 'driver_gps');
        });

        // Listen for ETA updates (includes visited stops)
        websocketService.onETAUpdate((data) => {
            // Update visited stops from ETA update
            if (data.visitedStops) {
                setVisitedStops(data.visitedStops);
            }

            // If we don't know our bus ID yet (bus started a trip after page
            // load) but this ETA update is for our route, learn the bus ID so
            // subsequent receive-location events are accepted.
            if (myBusIdRef.current === null && myRouteIdRef.current !== null
                    && data.routeId === myRouteIdRef.current) {
                myBusIdRef.current = data.busId;
            }

            if (myRouteIdRef.current !== null && data.routeId !== myRouteIdRef.current) {
                return;
            }

            if (Array.isArray(data.stops) && myStopIdRef.current !== null) {
                const myStop = data.stops.find(s => s.stopId === myStopIdRef.current);
                if (myStop) {
                    setEta(myStop.eta);
                    setIsLocked(myStop.isLocked);
                    setEtaMeta({
                        trafficDelayMin: myStop.trafficDelayMin || 0,
                        etaSource: myStop.etaSource || data.etaSource || 'dijkstra'
                    });
                }
            }
        });

        // Listen for stop visit events
        websocketService.onStopVisited((data) => {
            console.log('Stop visited:', data);
            const newStopIds = data.stops.map(s => s.stopId);
            setVisitedStops(prev => [...new Set([...prev, ...newStopIds])]);
        });

        // Listen for notifications
        websocketService.onNotification((notification) => {
            if (typeof window !== 'undefined' && 'Notification' in window && window.Notification.permission === 'granted') {
                new window.Notification(notification.title, {
                    body: notification.message,
                    icon: ''
                });
            }
        });

        // Listen for trip status changes (start/end)
        websocketService.onTripStatus((data) => {
            const myBusId = myBusIdRef.current;
            if (myBusId === null || String(data.busId) !== String(myBusId)) return;
            
            if (data.status === 'ended') {
                setBusLocation(null);
                setEta(null);
                setBusDistance(null);
                setDashboardData(prev => ({
                    ...prev,
                    bus: null
                }));
            } else if (data.status === 'active') {
                // Fetch fresh dashboard mapping when driver boots trip
                fetchDashboardData();
            }
        });
    };

    const requestNotificationPermission = async () => {
        if (typeof window !== 'undefined' && 'Notification' in window && window.Notification.permission === 'default') {
            await window.Notification.requestPermission();
        }
    };

    useEffect(() => {
        requestNotificationPermission();
    }, []);

    // Setup geofence when stop data is available
    useEffect(() => {
        if (dashboardData?.stop && dashboardData.hasSelection) {
            const { stop } = dashboardData;

            // Create geofence around student's stop (500m radius)
            geofenceRef.current = new AdaptiveGeofence(
                { latitude: stop.latitude, longitude: stop.longitude },
                500  // 500 meters
            );

            // Register entry callback
            geofenceRef.current.onEntry((data) => {
                // Show browser notification
                if (typeof window !== 'undefined' && 'Notification' in window && window.Notification.permission === 'granted') {
                    new window.Notification('Bus Approaching', {
                        body: `Your bus is ${Math.round(data.distance)} meters away from your stop`,
                        icon: '',
                        tag: 'bus-proximity'
                    });
                }
            });

            // Register exit callback
            geofenceRef.current.onExit((data) => {
                console.log(`Bus left geofence! Distance: ${Math.round(data.distance)}m`);
            });

            // Adapt radius based on ETA
            if (eta !== null && eta < 5) {
                // Shrink radius when bus is very close
                geofenceRef.current.adaptRadius(0.5);  // 250m
            }
        }

        return () => {
            if (geofenceRef.current) {
                geofenceRef.current.reset();
            }
        };
    }, [dashboardData, eta]);

    // Monitor bus location with geofence
    useEffect(() => {
        console.log("BUS LOCATION:", busLocation);
        
        if (busLocation && geofenceRef.current) {
            const status = geofenceRef.current.checkPosition(
                busLocation.latitude,
                busLocation.longitude
            );

            setBusDistance(Math.round(status.distance));

            if (status.isInside) {
                console.log(`Bus is ${Math.round(status.distance)}m from your stop`);
            }
        }
    }, [busLocation]);


    // --- Selection Handlers ---

    const handleRouteSelect = async (e, preserveStopId = '') => {
        const routeId = e.target.value;
        setSelectedRouteId(routeId);
        setSelectedStopId(preserveStopId);

        if (routeId) {
            setIsSelectionLoading(true);
            try {
                const response = await axios.get(`/api/student/routes/${routeId}/stops`);
                const stops = response.data.data;
                // Filter out duplicates by Name (safety measure for UI)
                const uniqueStops = stops.filter((stop, index, self) =>
                    index === self.findIndex((t) => t.name === stop.name)
                );
                setRouteStopsForSelection(uniqueStops);
            } catch (error) {
                console.error("Failed to fetch stops", error);
                showToast('error', 'Failed to load stops for this route.');
            } finally {
                setIsSelectionLoading(false);
            }
        } else {
            setRouteStopsForSelection([]);
        }
    };

    const handleConfirmSelection = async () => {
        if (!selectedRouteId || !selectedStopId) {
            showToast('error', 'Please select a route and a stop.');
            return;
        }

        try {
            const response = await axios.post('/api/student/select-stop', {
                stopId: selectedStopId
            });

            if (response.data.success) {
                const savedData = response.data.data;
                setIsChangingStop(false);
                setEta(savedData?.eta ?? null);
                setIsLocked(Boolean(savedData?.isLocked));
                setEtaMeta({
                    trafficDelayMin: savedData?.trafficDelayMin || 0,
                    etaSource: savedData?.etaSource || 'dijkstra'
                });
                setBusDistance(null);
                setLoading(true);
                await fetchDashboardData();
                showToast('success', 'Stop selection saved!');
            }
        } catch (error) {
            showToast('error', error.response?.data?.message || 'Failed to save selection');
        }
    };

    const confirmAttendance = async (status) => {
        try {
            const payload = {
                status,
                location: userLocation
                    ? {
                        latitude: userLocation.latitude,
                        longitude: userLocation.longitude,
                        accuracy: userLocation.accuracy || 15
                    }
                    : null
            };
            const response = await axios.post('/api/student/attendance', payload);
            const resData = response.data.data;

            if (resData) {
                if (resData.eta !== undefined) {
                    setEta(resData.eta);
                }
                if (typeof resData.isLocked === 'boolean') {
                    setIsLocked(resData.isLocked);
                }
                setEtaMeta({
                    trafficDelayMin: resData.trafficDelayMin || 0,
                    etaSource: resData.etaSource || 'dijkstra'
                });
            }

            if (response.data.success) {
                setAttendanceStatus(status);
                await fetchBusLocation();
                const trust = resData?.trust;
                if (trust?.verdict === 'flagged') {
                    showToast('error', `Marked present, but flagged for review (Trust ${trust.trustScore}/100: ${trust.reason}).`);
                } else if (trust) {
                    showToast('success', `${response.data.message} · Trust ${trust.trustScore}/100 (${trust.verdict})`);
                } else {
                    showToast('success', response.data.message);
                }
            } else {
                showToast('error', response.data.message || 'Attendance update rejected');
            }
        } catch (error) {
            showToast('error', error.response?.data?.message || 'Failed to confirm attendance');
        }
    };

    if (loading) {
        return (
            <div className="dashboard-loading">
                <div className="spin"><FaClock /></div>
                <p>Loading dashboard...</p>
            </div>
        );
    }

    if (error) {
        return (
            <div className="dashboard-error" style={{ minHeight: '100vh', padding: '40px', background: 'var(--bg)', color: 'var(--text)' }}>
                <h2>Unable to load dashboard</h2>
                <p>{error}</p>
                <button className="btn btn-primary" onClick={() => { setLoading(true); setError(null); fetchDashboardData(); }}>
                    Retry
                </button>
            </div>
        );
    }

    // --- RENDER: Selection View (if no selection or changing) ---
    if (!dashboardData?.hasSelection || isChangingStop) {
        // Use availableRoutes from dashboardData if not changing, or if changing we might need to fetch them?
        // Actually fetchDashboardData sets availableRoutes only if !hasSelection.
        // If isChangingStop is true, we assume user might want to change within same route or different?
        // Prompt says: "Student can change stop only within the same route".
        // So if Changing Stop, we should pre-fill selectedRouteId with current route and only allow stop change?
        // Or if simple "Selection" view:

        const routesToList = availableRoutes.length > 0 ? availableRoutes : (dashboardData?.hasSelection ? [{ id: dashboardData.stop.routeId, name: dashboardData.stop.routeName }] : []);

        // If changing stop, optimize experience:
        // If we are changing stop, we should load stops for current route immediately if not loaded.
        // But for simplicity, let's just show the standard selection UI. 
        // Note: For "Change Stop" within SAME route, we should lock Route dropdown or pre-select it.

        return (
            <div className="stu-page">
                <header className="stu-header">
                    <div className="stu-header-inner">
                        <div className="stu-brand">
                            <div className="stu-brand-icon"><FaBus /></div>
                            <div>
                                <h1 className="stu-title">{isChangingStop ? 'Change Your Stop' : 'Select Your Route'}</h1>
                                <p className="stu-subtitle">Choose your pickup stop to start live tracking</p>
                            </div>
                        </div>
                        <button type="button" className="stu-logout-btn" onClick={logout}>
                            <FaSignOutAlt /> Logout
                        </button>
                    </div>
                </header>

                <main className="stu-setup-wrap">
                    <div className="stu-card">
                        <div className="stu-field">
                            <label htmlFor="stu-route-sel">Route</label>
                            <select
                                id="stu-route-sel"
                                className="stu-select"
                                value={selectedRouteId}
                                onChange={handleRouteSelect}
                                disabled={isChangingStop}
                            >
                                <option value="">-- Choose Route --</option>
                                {routesToList.map((r) => (
                                    <option key={r.id} value={r.id}>{r.name}</option>
                                ))}
                            </select>
                        </div>

                        {selectedRouteId && (
                            <div className="stu-field">
                                <label htmlFor="stu-stop-sel">Pickup Stop</label>
                                {isSelectionLoading ? (
                                    <p className="stu-muted">Loading stops...</p>
                                ) : (
                                    <select
                                        id="stu-stop-sel"
                                        className="stu-select"
                                        value={selectedStopId}
                                        onChange={(e) => setSelectedStopId(e.target.value)}
                                    >
                                        <option value="">-- Choose Stop --</option>
                                        {routeStopsForSelection.map((s) => (
                                            <option key={s.id} value={s.id}>{s.name}</option>
                                        ))}
                                    </select>
                                )}
                            </div>
                        )}

                        {selectedRouteId && selectedStopId && (
                            <div className="stu-sel-summary">
                                Stop #{routeStopsForSelection.find((s) => s.id == selectedStopId)?.sequence_order} ·{' '}
                                <strong>{routeStopsForSelection.find((s) => s.id == selectedStopId)?.name}</strong>
                            </div>
                        )}

                        <div className="stu-setup-actions">
                            <button
                                type="button"
                                className="stu-btn-primary"
                                onClick={handleConfirmSelection}
                                disabled={!selectedRouteId || !selectedStopId}
                            >
                                Confirm Selection
                            </button>
                            {isChangingStop && (
                                <button type="button" className="stu-btn-ghost" onClick={() => setIsChangingStop(false)}>
                                    Cancel
                                </button>
                            )}
                        </div>
                    </div>
                </main>
            </div>
        );
    }

    // --- RENDER: Main Dashboard ---
    const { student, stop, bus, routeStops = [] } = dashboardData;

    const arrivalLabel = eta !== null
        ? (eta <= 1 ? 'Arriving now' : `${eta} min away`)
        : (bus ? 'On route' : 'Not started');

    const distNum = Number(busDistance);
    const distText = Number.isFinite(distNum) && busDistance !== null && busLocation
        ? (distNum < 1000 ? `${Math.round(distNum)}m away` : `${(distNum / 1000).toFixed(1)} km away`)
        : null;

    const openChangeStop = () => {
        setIsChangingStop(true);
        setSelectedRouteId(stop.routeId);
        handleRouteSelect({ target: { value: stop.routeId } }, stop.id);
    };

    const renderAttendanceButtons = () => (
        <div className="stu-att-box">
            <div className="stu-att-head">
                <h2>Confirm Attendance</h2>
                <span className={`stu-att-badge ${attendanceStatus === 'present' ? 'present' : 'absent'}`}>
                    {attendanceStatus === 'present' ? 'Coming' : 'Not Coming'}
                </span>
            </div>
            <p className="stu-att-desc">
                {isLocked
                    ? 'Locked — bus is within 10 minutes of your stop.'
                    : 'Let your driver know if you are boarding today.'}
            </p>
            <div className="stu-att-btns">
                <button
                    type="button"
                    className={`stu-btn-come ${attendanceStatus === 'present' ? 'active' : ''}`}
                    onClick={() => confirmAttendance('present')}
                    disabled={isLocked || attendanceStatus === 'present'}
                >
                    <FaCheckCircle /> I&apos;m Coming
                </button>
                <button
                    type="button"
                    className={`stu-btn-skip ${attendanceStatus === 'absent' ? 'active' : ''}`}
                    onClick={() => confirmAttendance('absent')}
                    disabled={isLocked || attendanceStatus === 'absent'}
                >
                    <FaTimesCircle /> Not Coming
                </button>
            </div>
        </div>
    );

    const renderRouteStops = () => (
        <div className="stu-stops-list">
            {routeStops.map((s) => {
                const isVisited = visitedStops.includes(s.id);
                const isMine = s.id === stop.id;
                return (
                    <div key={s.id} className={`stu-stop-row ${isMine ? 'is-mine' : ''}`}>
                        <div className="stu-stop-left">
                            <span className={`stu-stop-dot ${isVisited ? 'visited' : isMine ? 'mine' : ''}`} />
                            <span className="stu-stop-name">{s.name}</span>
                        </div>
                        {isVisited ? (
                            <span className="stu-tag visited">Visited</span>
                        ) : isMine ? (
                            <span className="stu-tag mine">My Stop</span>
                        ) : null}
                    </div>
                );
            })}
        </div>
    );

    const toggleCrowdSharing = () => {
        if (crowdSharing) {
            if (crowdTimerRef.current) {
                clearInterval(crowdTimerRef.current);
                crowdTimerRef.current = null;
            }
            setCrowdSharing(false);
            showToast('success', 'Crowd GPS sharing stopped.');
            return;
        }

        const sendPing = () => {
            if (navigator.geolocation) {
                navigator.geolocation.getCurrentPosition(
                    (pos) => {
                        websocketService.sendCrowdLocation(
                            pos.coords.latitude,
                            pos.coords.longitude,
                            pos.coords.speed ? Math.round(pos.coords.speed * 3.6) : 25
                        );
                    },
                    () => {
                        const fallbackLat = busLocation?.latitude || dashboardData?.stop?.latitude;
                        const fallbackLng = busLocation?.longitude || dashboardData?.stop?.longitude;
                        if (fallbackLat && fallbackLng) {
                            websocketService.sendCrowdLocation(fallbackLat, fallbackLng, 25);
                        }
                    },
                    { enableHighAccuracy: true, timeout: 4000 }
                );
            }
        };

        setCrowdSharing(true);
        showToast('success', 'Crowd GPS active: assisting route tracking if driver signal drops.');
        sendPing();
        crowdTimerRef.current = setInterval(sendPing, 5000);
    };

    const sourceBadgeMap = {
        driver_gps: { tone: 'success', label: 'Driver GPS' },
        crowd_gps: { tone: 'info', label: 'Crowdsourced GPS' },
        cell_tower: { tone: 'warning', label: 'Cell Tower' },
        schedule_estimate: { tone: 'warning', label: 'Estimated (Schedule)' }
    };
    const activeSourceBadge = sourceBadgeMap[locationSource] || sourceBadgeMap.driver_gps;

    return (
        <AppShell
            icon={<FaGraduationCap />}
            title="Student Mobility"
            subtitle={`${student.name} · ${stop.name}`}
            statusDot={<Badge tone={activeSourceBadge.tone}>{activeSourceBadge.label}</Badge>}
            actions={
                <>
                    {attendanceStatus === 'present' && (
                        <Button
                            variant={crowdSharing ? 'primary' : 'secondary'}
                            size="sm"
                            onClick={toggleCrowdSharing}
                            title="Share anonymized GPS if driver signal drops"
                        >
                            {crowdSharing ? 'Crowd GPS On' : 'Share Crowd GPS'}
                        </Button>
                    )}
                    <Button
                        variant="secondary"
                        onClick={() => setShowNotifications(!showNotifications)}
                        aria-label="Notifications"
                        title="Notifications"
                    >
                        <FaBell />
                    </Button>
                    <Button variant="primary" onClick={logout}>
                        <FaSignOutAlt /> Logout
                    </Button>
                </>
            }
        >
            {showNotifications && (
                <NotificationPanel onClose={() => setShowNotifications(false)} />
            )}

            <Toast toast={toast} onClose={() => setToast(null)} />
                {/* Desktop 3-Card Top Summary */}
                <section className="stu-kpi-strip" aria-label="Trip summary">
                    <div className="stu-kpi-card">
                        <div className="stu-kpi-ico"><FaMapMarkerAlt /></div>
                        <div className="stu-kpi-body">
                            <span className="stu-kpi-label">My Stop</span>
                            <span className="stu-kpi-val">{stop.name}</span>
                            <div className="stu-kpi-row">
                                <span className="stu-kpi-sub">{stop.routeName}</span>
                                <button type="button" className="stu-link-btn" onClick={openChangeStop}>
                                    Change
                                </button>
                            </div>
                        </div>
                    </div>

                    <div className="stu-kpi-card stu-kpi-highlight">
                        <div className="stu-kpi-ico stu-kpi-ico-blue"><FaClock /></div>
                        <div className="stu-kpi-body">
                            <span className="stu-kpi-label">Bus Arrival</span>
                            <span className={`stu-kpi-val ${eta !== null && eta <= 10 ? 'urgent' : ''}`}>
                                {arrivalLabel}
                            </span>
                            <span className="stu-kpi-sub">
                                {bus ? `Bus ${bus.bus_number}` : 'Waiting for driver'}
                                {etaMeta.trafficDelayMin > 0 ? ` · +${etaMeta.trafficDelayMin}m traffic` : ''}
                            </span>
                        </div>
                    </div>

                    <div className="stu-kpi-card">
                        <div className={`stu-kpi-ico ${isLocked ? 'stu-kpi-ico-warn' : 'stu-kpi-ico-ok'}`}>
                            {isLocked ? <FaLock /> : <FaCheckCircle />}
                        </div>
                        <div className="stu-kpi-body">
                            <span className="stu-kpi-label">Attendance</span>
                            <span className="stu-kpi-val">
                                {attendanceStatus === 'present' ? 'Coming Today' : 'Not Coming'}
                            </span>
                            <span className="stu-kpi-sub">
                                {isLocked ? 'Locked (bus nearby)' : (distText || 'Open to update')}
                            </span>
                        </div>
                    </div>
                </section>

                {/* Mobile Priority 1: Arrival + Attendance Card */}
                <section className="stu-mobile-hero" aria-label="Arrival and attendance">
                    <div className="stu-mobile-arrival">
                        <div>
                            <span className="stu-kpi-label">Bus Arrival</span>
                            <div className="stu-mobile-eta">{arrivalLabel}</div>
                            <span className="stu-kpi-sub">
                                {bus ? `Bus ${bus.bus_number}` : 'Trip not started'}
                                {distText ? ` · ${distText}` : ''}
                            </span>
                        </div>
                        {isLocked && (
                            <span className="stu-lock-pill"><FaLock /> Locked</span>
                        )}
                    </div>
                    {renderAttendanceButtons()}
                </section>

                {/* Primary Cockpit: Live Map on Left, Attendance + Stops on Right */}
                <section className="stu-cockpit">
                    <div className="stu-map-card">
                        <div className="stu-map-head">
                            <span className="stu-map-title"><FaBus /> Live Bus Tracking</span>
                            {bus && (
                                <span className="stu-bus-pill">Bus {bus.bus_number}</span>
                            )}
                        </div>
                        <div className="stu-map-body">
                            <BusMap
                                stops={routeStops}
                                busLocation={busLocation}
                                userLocation={userLocation}
                                myStopId={stop.id}
                                visitedStops={visitedStops}
                                role="student"
                                height="410px"
                            />
                            {bus && (eta !== null || distText) && (
                                <div className="stu-map-bar">
                                    <div>
                                        <div className="stu-map-bar-title">{stop.name}</div>
                                        <div className="stu-map-bar-sub">{distText || stop.routeName}</div>
                                    </div>
                                    <span className={`stu-map-bar-pill ${eta !== null && eta <= 10 ? 'urgent' : ''}`}>
                                        {arrivalLabel}
                                    </span>
                                </div>
                            )}
                        </div>
                    </div>

                    <aside className="stu-side-col stu-desktop-only">
                        <div className="stu-card">
                            {renderAttendanceButtons()}
                        </div>
                        <div className="stu-card">
                            <h2 className="stu-side-heading">Route Stops ({routeStops.length})</h2>
                            {renderRouteStops()}
                        </div>
                    </aside>
                </section>

                {/* Mobile Priority 2: Structured Dropdowns */}
                <section className="stu-mobile-accordions" aria-label="Stop and route details">
                    <div className="stu-acc-card">
                        <button
                            type="button"
                            className="stu-acc-trigger"
                            onClick={() => setMobileOpen((p) => ({ ...p, stop: !p.stop }))}
                        >
                            <span><FaMapMarkerAlt /> My Stop · {stop.name}</span>
                            <FaChevronDown className={`stu-chev ${mobileOpen.stop ? 'open' : ''}`} />
                        </button>
                        {mobileOpen.stop && (
                            <div className="stu-acc-body">
                                <p className="stu-muted" style={{ margin: '0 0 10px' }}>Route: {stop.routeName}</p>
                                <button type="button" className="stu-btn-ghost" onClick={openChangeStop}>
                                    Change Stop
                                </button>
                            </div>
                        )}
                    </div>

                    <div className="stu-acc-card">
                        <button
                            type="button"
                            className="stu-acc-trigger"
                            onClick={() => setMobileOpen((p) => ({ ...p, route: !p.route }))}
                        >
                            <span><FaBus /> Route Stops ({routeStops.length})</span>
                            <FaChevronDown className={`stu-chev ${mobileOpen.route ? 'open' : ''}`} />
                        </button>
                        {mobileOpen.route && (
                            <div className="stu-acc-body">
                                {renderRouteStops()}
                            </div>
                        )}
                    </div>
                </section>
        </AppShell>
    );
}

export default StudentDashboard;
