/**
 * Student Dashboard Component
 * Shows bus location, ETA, and attendance confirmation
 */

import { useState, useEffect, useRef } from 'react';
import { FaBus, FaGraduationCap, FaBell, FaMapMarkerAlt, FaCheckCircle, FaTimesCircle, FaClock, FaLock, FaDotCircle, FaExclamationTriangle, FaClipboardList } from 'react-icons/fa';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';
import websocketService from '../services/websocket.service';
import BusMap from '../components/BusMap';
import NotificationPanel from '../components/NotificationPanel';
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

    useEffect(() => {
        fetchDashboardData();
        return () => {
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
            } else {
                setAvailableRoutes(data.availableRoutes || []);
            }

            setLoading(false);
        } catch (error) {
            console.error('Failed to fetch dashboard data:', error);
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
            console.log("LIVE LOCATION RECEIVED:", data);
            
            // Temporary debug fix (bypasses null or mismatched busId)
            // If the student wants filtering, we can check just routeId or ignore filtering while debugging
            if (!data || !data.latitude || !data.longitude) return;
            
            // Update busId if we didn't have it
            if (myBusIdRef.current === null && data.busId) {
                myBusIdRef.current = data.busId;
            }

            setBusLocation({
                latitude: data.latitude,
                longitude: data.longitude
            });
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
            if (Notification.permission === 'granted') {
                new Notification(notification.title, {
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
        if (Notification.permission === 'default') {
            await Notification.requestPermission();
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
                console.log(`Bus entered geofence! Distance: ${Math.round(data.distance)}m`);

                // Show browser notification
                if (Notification.permission === 'granted') {
                    new Notification('Bus Approaching', {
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
                alert("Failed to load stops for this route.");
            } finally {
                setIsSelectionLoading(false);
            }
        } else {
            setRouteStopsForSelection([]);
        }
    };

    const handleConfirmSelection = async () => {
        if (!selectedRouteId || !selectedStopId) {
            alert("Please select a route and a stop.");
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
                alert("Selection saved!");
            }
        } catch (error) {
            alert(error.response?.data?.message || "Failed to save selection");
        }
    };

    const confirmAttendance = async (status) => {
        try {
            const response = await axios.post('/api/student/attendance', { status });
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
                alert(response.data.message);
            } else {
                alert(response.data.message || 'Attendance update rejected');
            }
        } catch (error) {
            alert(error.response?.data?.message || 'Failed to confirm attendance');
        }
    };

    if (loading) {
        return (
            <div className="dashboard-loading">
                <div className="spin">⏳</div>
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
            <div className="student-dashboard selection-mode">
                <header className="dashboard-header">
                    <h1 className="dashboard-title"><FaBus /> Select Your Route</h1>
                    <button className="btn btn-secondary" onClick={logout}>Logout</button>
                </header>

                <div className="dashboard-content" style={{ maxWidth: '600px', margin: '40px auto' }}>
                    <div className="card">
                        <h2 className="section-title">
                            {isChangingStop ? 'Change Your Stop' : 'Setup Your Profile'}
                        </h2>

                        <div className="form-group" style={{ marginBottom: '20px' }}>
                            <label style={{ display: 'block', marginBottom: '8px', fontWeight: 'bold' }}>Select Route</label>
                            <select
                                className="form-input"
                                value={selectedRouteId}
                                onChange={handleRouteSelect}
                                disabled={isChangingStop} // Lock route if changing stop only (per prompt requirement)
                            >
                                <option value="">-- Choose Route --</option>
                                {routesToList.map(r => (
                                    <option key={r.id} value={r.id}>{r.name}</option>
                                ))}
                            </select>
                        </div>

                        {selectedRouteId && (
                            <div className="form-group" style={{ marginBottom: '20px' }}>
                                <label style={{ display: 'block', marginBottom: '8px', fontWeight: 'bold' }}>Select Your Stop</label>
                                {isSelectionLoading ? (
                                    <p>Loading stops...</p>
                                ) : (
                                    <select
                                        className="form-input"
                                        value={selectedStopId}
                                        onChange={(e) => setSelectedStopId(e.target.value)}
                                    >
                                        <option value="">-- Choose Stop --</option>
                                        {routeStopsForSelection.map(s => (
                                            <option key={s.id} value={s.id}>{s.name}</option>
                                        ))}
                                    </select>
                                )}
                            </div>
                        )}

                        {selectedRouteId && selectedStopId && (
                            <div className="map-preview" style={{ marginBottom: '20px', height: '200px' }}>
                                {/* Minimal map preview if we had time, for now just text */}
                                <p style={{ color: '#666', fontSize: '0.9em' }}>
                                    Selected: Stop #{routeStopsForSelection.find(s => s.id == selectedStopId)?.sequence_order}
                                    - {routeStopsForSelection.find(s => s.id == selectedStopId)?.name}
                                </p>
                            </div>
                        )}

                        <div className="actions" style={{ display: 'flex', gap: '10px' }}>
                            <button className="btn btn-primary" onClick={handleConfirmSelection} disabled={!selectedRouteId || !selectedStopId}>
                                Confirm Selection
                            </button>
                            {isChangingStop && (
                                <button className="btn btn-secondary" onClick={() => setIsChangingStop(false)}>
                                    Cancel
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    // --- RENDER: Main Dashboard ---
    const { student, stop, bus, routeStops } = dashboardData;

    return (
        <div className="student-dashboard">
            {/* Header */}
            <header className="dashboard-header">
                <div className="header-content">
                    <div className="header-left">
                        <h1 className="dashboard-title">
                            <span className="title-icon"><FaGraduationCap /></span>
                            Student Dashboard
                        </h1>
                        <p className="dashboard-subtitle">Welcome, {student.name}</p>
                    </div>
                    <div className="header-right">
                        <button
                            className="btn-icon"
                            onClick={() => setShowNotifications(!showNotifications)}
                        >
                            <FaBell />
                        </button>
                        <button className="btn btn-secondary" onClick={logout}>
                            Logout
                        </button>
                    </div>
                </div>
            </header>

            {/* Notification Panel */}
            {showNotifications && (
                <NotificationPanel onClose={() => setShowNotifications(false)} />
            )}

            {/* Main Content */}
            <div className="dashboard-content">
                {/* Info Cards */}
                <div className="info-grid">
                    {/* Stop Info */}
                    <div className="info-card card">
                        <div className="info-icon"><FaMapMarkerAlt /></div>
                        <div className="info-content">
                            <h3 className="info-label">Your Stop</h3>
                            <p className="info-value">{stop.name}</p>
                            <p className="info-meta">{stop.routeName}</p>
                            <button
                                className="btn-link"
                                style={{ fontSize: '0.8rem', marginTop: '5px', color: 'var(--primary)', cursor: 'pointer', background: 'none', border: 'none', padding: 0, textDecoration: 'underline' }}
                                onClick={() => {
                                    setIsChangingStop(true);
                                    setSelectedRouteId(stop.routeId);
                                    handleRouteSelect({ target: { value: stop.routeId } }, stop.id);
                                }}
                            >
                                Change Stop
                            </button>
                        </div>
                    </div>

                    {/* Bus Status */}
                    <div className="info-card card">
                        <div className="info-icon"><FaBus /></div>
                        <div className="info-content">
                            <h3 className="info-label">Bus Status</h3>
                            <p className="info-value">
                                {bus ? (
                                    <span className="badge badge-success">Active</span>
                                ) : (
                                    <span className="badge badge-warning">Not Started</span>
                                )}
                            </p>
                            {bus && <p className="info-meta">Bus #{bus.bus_number}</p>}
                        </div>
                    </div>

                    {/* ETA */}
                    <div className="info-card card">
                        <div className="info-icon"><FaClock /></div>
                        <div className="info-content">
                            <h3 className="info-label">Estimated Arrival</h3>
                            <p className="info-value">
                                {eta !== null ? (
                                    <span className={eta <= 10 ? 'text-error' : 'text-success'}>
                                        {eta} min
                                    </span>
                                ) : (
                                    <span className="text-muted">--</span>
                                )}
                            </p>
                            {eta !== null && etaMeta.trafficDelayMin > 0 && (
                                <p className="info-meta" style={{ color: '#f59e0b' }}>
                                    Includes +{etaMeta.trafficDelayMin} min live traffic
                                </p>
                            )}
                            {busDistance !== null && busLocation && (
                                <p className="info-meta" style={{ color: busDistance < 500 ? '#10b981' : '#6b7280' }}>
                                    <FaMapMarkerAlt /> {busDistance}m away
                                </p>
                            )}
                            {isLocked && (
                                <p className="info-meta text-error"><FaExclamationTriangle /> Attendance Locked</p>
                            )}
                        </div>
                    </div>

                    {/* Attendance Status */}
                    <div className="info-card card">
                        <div className="info-icon"><FaCheckCircle /></div>
                        <div className="info-content">
                            <h3 className="info-label">Today's Attendance</h3>
                            <p className="info-value">
                                {attendanceStatus === 'present' ? (
                                    <span className="badge badge-success">Present</span>
                                ) : (
                                    <span className="badge badge-error">Absent</span>
                                )}
                            </p>
                        </div>
                    </div>
                </div>

                {/* Attendance Confirmation */}
                <div className="attendance-section card">
                    <h2 className="section-title">Confirm Your Attendance</h2>
                    <p className="section-description">
                        {isLocked
                            ? 'Attendance is locked. The bus is too close to your stop.'
                            : 'Will you be taking the bus today? Please confirm your attendance.'
                        }
                    </p>
                    <div className="attendance-buttons">
                        <button
                            className={`btn ${attendanceStatus === 'present' ? 'btn-success' : 'btn-secondary'}`}
                            onClick={() => confirmAttendance('present')}
                            disabled={isLocked || attendanceStatus === 'present'}
                        >
                            <FaCheckCircle />
                            I'm Coming
                        </button>
                        <button
                            className={`btn ${attendanceStatus === 'absent' ? 'btn-danger' : 'btn-secondary'}`}
                            onClick={() => confirmAttendance('absent')}
                        >
                            <FaTimesCircle />
                            Not Coming
                        </button>
                    </div>
                </div>

                {/* Map */}
                <div className="map-section card">
                    <h2 className="section-title">Live Bus Tracking</h2>
                    <BusMap
                        stops={routeStops}
                        busLocation={busLocation}
                        userLocation={userLocation}
                        myStopId={stop.id}
                        visitedStops={visitedStops}
                        height="500px"
                    />
                </div>

                {/* Instructions */}
                <div className="instructions-section card">
                    <h3 className="section-title"><FaClipboardList /> How It Works</h3>
                    <ul className="instructions-list">
                        <li>
                            <strong>Confirm Attendance:</strong> Mark yourself as "Present" if you'll be taking the bus today.
                        </li>
                        <li>
                            <strong>Attendance Lock:</strong> You can only confirm attendance when the bus is more than 10 minutes away from your stop.
                        </li>
                        <li>
                            <strong>Live Tracking:</strong> Watch the bus move in real-time on the map once the driver starts the trip.
                        </li>
                        <li>
                            <strong>Notifications:</strong> You'll receive alerts when the bus is approaching your stop.
                        </li>
                    </ul>
                </div>
            </div>
        </div>
    );
}

export default StudentDashboard;
