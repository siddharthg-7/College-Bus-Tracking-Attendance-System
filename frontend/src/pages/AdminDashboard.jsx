/**
 * Admin Dashboard Component
 * Fleet operations, live map, activity logs, and attendance analytics
 */

import { useState, useEffect, useRef, useMemo } from 'react';
import {
    FaBus,
    FaClipboardList,
    FaChartBar,
    FaExclamationTriangle,
    FaClock,
    FaLock,
    FaRegFileAlt,
    FaHourglassHalf,
    FaPlayCircle,
    FaFlagCheckered,
    FaMapMarkerAlt,
    FaSyncAlt,
    FaSearch
} from 'react-icons/fa';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';
import AdminMap from '../components/AdminMap';
import websocketService from '../services/websocket.service';
import './AdminDashboard.css';

// SQLite returns "YYYY-MM-DD HH:MM:SS" in UTC with no zone; mark it UTC so local time is right
const toDate = (value) => {
    if (!value) return null;
    if (typeof value === 'string' && !/[zZ]|[+-]\d\d:?\d\d$/.test(value)) {
        value = value.replace(' ', 'T') + 'Z';
    }
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
};

const formatTime = (value) => {
    const date = toDate(value);
    if (!date) return '—';
    return date.toLocaleString(undefined, {
        day: 'numeric',
        month: 'short',
        hour: 'numeric',
        minute: '2-digit'
    });
};

const formatEventType = (type) => {
    const text = (type || '').replace(/_/g, ' ');
    return text.charAt(0).toUpperCase() + text.slice(1);
};

function AdminDashboard() {
    const { logout } = useAuth();

    const [stats, setStats] = useState(null);
    const [buses, setBuses] = useState([]);
    const [logs, setLogs] = useState([]);
    const [analytics, setAnalytics] = useState(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [pollError, setPollError] = useState(false);
    const [wsConnected, setWsConnected] = useState(() => websocketService.isConnected());
    const [activeTab, setActiveTab] = useState('overview');
    const [fleetSearch, setFleetSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [logFilter, setLogFilter] = useState('all');

    const locationBufferRef = useRef(new Map());

    useEffect(() => {
        const unsubConnect = websocketService.onConnect(() => setWsConnected(true));
        const unsubDisconnect = websocketService.onDisconnect(() => setWsConnected(false));

        fetchDashboardData();
        connectWebSocket();

        const interval = setInterval(fetchDashboardData, 30000);

        return () => {
            clearInterval(interval);
            if (typeof unsubConnect === 'function') unsubConnect();
            if (typeof unsubDisconnect === 'function') unsubDisconnect();
            websocketService.disconnect();
        };
    }, []);

    const connectWebSocket = () => {
        const authToken = localStorage.getItem('token');
        websocketService.connect(authToken);

        websocketService.onLocationUpdate((data) => {
            locationBufferRef.current.set(data.busId, {
                current_lat: data.latitude,
                current_lng: data.longitude,
                last_updated: data.timestamp
            });

            setBuses((currentBuses) =>
                currentBuses.map((bus) =>
                    bus.id === data.busId
                        ? {
                              ...bus,
                              current_lat: data.latitude,
                              current_lng: data.longitude,
                              last_updated: data.timestamp
                          }
                        : bus
                )
            );
        });

        websocketService.onNotification((notification) => {
            const newLog = {
                id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                event_type: notification.type || 'alert',
                description: notification.message,
                created_at: new Date().toISOString()
            };

            setLogs((prevLogs) => [newLog, ...prevLogs].slice(0, 50));

            if (['breakdown', 'trip_start', 'trip_started', 'trip_ended'].includes(notification.type)) {
                fetchDashboardData();
            }
        });
    };

    const fetchDashboardData = async (isManual = false) => {
        if (isManual) setRefreshing(true);
        try {
            const authToken = localStorage.getItem('token');
            const config = {
                headers: { Authorization: `Bearer ${authToken}` }
            };

            const [statsRes, busesRes, logsRes, analyticsRes] = await Promise.all([
                axios.get('/api/admin/dashboard', config),
                axios.get('/api/admin/buses', config),
                axios.get('/api/admin/logs?limit=50', config),
                axios.get('/api/admin/analytics', config)
            ]);

            setStats(statsRes.data.data);

            const busesFromApi = busesRes.data.data.map((bus) => {
                const buffered = locationBufferRef.current.get(bus.id);
                if (buffered) {
                    return {
                        ...bus,
                        current_lat: buffered.current_lat,
                        current_lng: buffered.current_lng,
                        last_updated: buffered.last_updated
                    };
                }
                return bus;
            });

            const activeBusIds = new Set(busesFromApi.filter((b) => b.status === 'active').map((b) => b.id));
            locationBufferRef.current.forEach((_, id) => {
                if (!activeBusIds.has(id)) locationBufferRef.current.delete(id);
            });

            setBuses(busesFromApi);
            setLogs(logsRes.data.data);
            setAnalytics(analyticsRes.data.data);
            setPollError(false);
            setLoading(false);
        } catch (error) {
            console.error('Failed to fetch dashboard data:', error);
            setPollError(true);
            setLoading(false);
        } finally {
            if (isManual) setRefreshing(false);
        }
    };

    const filteredBuses = useMemo(() => {
        const q = fleetSearch.trim().toLowerCase();
        return buses.filter((bus) => {
            const matchesStatus = statusFilter === 'all' || (bus.status || 'idle') === statusFilter;
            const matchesQuery =
                !q ||
                (bus.bus_number || '').toLowerCase().includes(q) ||
                (bus.route_name || '').toLowerCase().includes(q) ||
                (bus.driver_name || '').toLowerCase().includes(q);
            return matchesStatus && matchesQuery;
        });
    }, [buses, fleetSearch, statusFilter]);

    const filteredLogs = useMemo(() => {
        if (logFilter === 'all') return logs;
        return logs.filter((log) => {
            const t = (log.event_type || '').toLowerCase();
            if (logFilter === 'trips') return t.includes('trip') || t.includes('arrival');
            if (logFilter === 'breakdowns') return t.includes('breakdown') || t.includes('delay') || t.includes('sos');
            if (logFilter === 'attendance') return t.includes('attendance');
            return true;
        });
    }, [logs, logFilter]);

    const getBusStatusBadge = (status) => {
        switch (status) {
            case 'active':
                return <span className="ops-badge ops-badge-success">Active</span>;
            case 'breakdown':
                return <span className="ops-badge ops-badge-error">Breakdown</span>;
            case 'maintenance':
                return <span className="ops-badge ops-badge-warning">Maintenance</span>;
            default:
                return <span className="ops-badge ops-badge-neutral">Idle</span>;
        }
    };

    const getEventIcon = (eventType) => {
        switch (eventType) {
            case 'trip_started': return <FaPlayCircle />;
            case 'trip_ended': return <FaFlagCheckered />;
            case 'breakdown': return <FaExclamationTriangle />;
            case 'delay_updated': return <FaClock />;
            case 'bus_arrival': return <FaMapMarkerAlt />;
            case 'attendance_locked': return <FaLock />;
            default: return <FaRegFileAlt />;
        }
    };

    if (loading) {
        return (
            <div className="dashboard-loading">
                <div className="spin"><FaHourglassHalf /></div>
                <p>Loading fleet operations...</p>
            </div>
        );
    }

    if (!stats) {
        return (
            <div className="dashboard-error">
                <h2><FaExclamationTriangle /> Unable to load fleet data</h2>
                <button type="button" className="btn btn-primary" onClick={() => fetchDashboardData(true)}>
                    Retry
                </button>
            </div>
        );
    }

    const presentCount = analytics?.attendance?.present_count || 0;
    const totalAttendance = analytics?.attendance?.total_records || 0;
    const attendancePct = totalAttendance > 0 ? Math.round((presentCount / totalAttendance) * 100) : 0;

    return (
        <div className="admin-ops">
            <header className="ops-header">
                <div className="ops-header-inner">
                    <div className="ops-brand">
                        <div className="ops-title-row">
                            <h1 className="ops-title">Fleet Operations</h1>
                            <span className={`ops-live-pill ${wsConnected ? '' : 'offline'}`}>
                                <span className="ops-live-dot" /> {wsConnected ? 'Live' : 'Offline'}
                            </span>
                        </div>
                        <p className="ops-subtitle">Campus bus tracking, route status, and attendance locks</p>
                    </div>
                    <div className="ops-header-actions">
                        {pollError && (
                            <span className="ops-poll-warn" role="status">
                                Sync delayed
                            </span>
                        )}
                        <button
                            type="button"
                            className="btn btn-secondary ops-btn"
                            onClick={() => fetchDashboardData(true)}
                            disabled={refreshing}
                        >
                            <FaSyncAlt className={refreshing ? 'spin' : ''} />
                            <span>{refreshing ? 'Refreshing' : 'Refresh'}</span>
                        </button>
                        <button type="button" className="btn btn-primary ops-btn" onClick={logout}>
                            Logout
                        </button>
                    </div>
                </div>
            </header>

            <main className="ops-main">
                <section className="ops-kpi-grid" aria-label="Fleet summary">
                    <div className="ops-kpi">
                        <span className="ops-kpi-label">Total Buses</span>
                        <span className="ops-kpi-value">{stats.totalBuses}</span>
                        <span className="ops-kpi-meta ops-meta-good">{stats.activeBuses} active</span>
                    </div>
                    <div className="ops-kpi">
                        <span className="ops-kpi-label">Active Trips</span>
                        <span className="ops-kpi-value">{stats.activeTrips}</span>
                        <span className="ops-kpi-meta">On route now</span>
                    </div>
                    <div className="ops-kpi">
                        <span className="ops-kpi-label">Routes</span>
                        <span className="ops-kpi-value">{stats.totalRoutes}</span>
                        <span className="ops-kpi-meta">Operational</span>
                    </div>
                    <div className="ops-kpi">
                        <span className="ops-kpi-label">Drivers</span>
                        <span className="ops-kpi-value">{stats.totalDrivers}</span>
                        <span className="ops-kpi-meta">Assigned fleet</span>
                    </div>
                    <div className="ops-kpi">
                        <span className="ops-kpi-label">Students</span>
                        <span className="ops-kpi-value">{stats.totalStudents}</span>
                        <span className="ops-kpi-meta">Registered</span>
                    </div>
                    <div className="ops-kpi">
                        <span className="ops-kpi-label">Today&apos;s Attendance</span>
                        <span className="ops-kpi-value">{presentCount}</span>
                        <span className="ops-kpi-meta">of {totalAttendance} ({attendancePct}%)</span>
                    </div>
                </section>

                <section className="ops-workspace">
                    <div className="ops-tabs" role="tablist" aria-label="Operations views">
                        <button
                            type="button"
                            role="tab"
                            aria-selected={activeTab === 'overview'}
                            className={`ops-tab ${activeTab === 'overview' ? 'active' : ''}`}
                            onClick={() => setActiveTab('overview')}
                        >
                            <FaBus /> <span>Fleet &amp; Map</span>
                        </button>
                        <button
                            type="button"
                            role="tab"
                            aria-selected={activeTab === 'logs'}
                            className={`ops-tab ${activeTab === 'logs' ? 'active' : ''}`}
                            onClick={() => setActiveTab('logs')}
                        >
                            <FaClipboardList /> <span>Activity Logs</span>
                            <span className="ops-tab-count">{logs.length}</span>
                        </button>
                        <button
                            type="button"
                            role="tab"
                            aria-selected={activeTab === 'analytics'}
                            className={`ops-tab ${activeTab === 'analytics' ? 'active' : ''}`}
                            onClick={() => setActiveTab('analytics')}
                        >
                            <FaChartBar /> <span>Analytics</span>
                        </button>
                    </div>

                    <div className="ops-panel">
                        {activeTab === 'overview' && (
                            <div className="ops-fleet-view">
                                <div className="ops-map-wrap">
                                    <div className="ops-section-head">
                                        <h2>Live Fleet Map</h2>
                                        <span className="ops-section-note">{filteredBuses.length} of {buses.length} vehicles</span>
                                    </div>
                                    <AdminMap buses={filteredBuses} height="clamp(280px, 45vh, 420px)" />
                                </div>

                                <div className="ops-table-wrap">
                                    <div className="ops-table-toolbar">
                                        <h2>Fleet Status</h2>
                                        <div className="ops-toolbar-controls">
                                            <div className="ops-search">
                                                <FaSearch />
                                                <input
                                                    type="text"
                                                    placeholder="Search bus, route, driver..."
                                                    value={fleetSearch}
                                                    onChange={(e) => setFleetSearch(e.target.value)}
                                                />
                                            </div>
                                            <div className="ops-filter-group" role="group" aria-label="Filter by status">
                                                {['all', 'active', 'idle', 'maintenance', 'breakdown'].map((st) => (
                                                    <button
                                                        key={st}
                                                        type="button"
                                                        className={`ops-filter-btn ${statusFilter === st ? 'active' : ''}`}
                                                        onClick={() => setStatusFilter(st)}
                                                    >
                                                        {st.charAt(0).toUpperCase() + st.slice(1)}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="table-responsive">
                                        <table className="ops-table">
                                            <thead>
                                                <tr>
                                                    <th>Bus Number</th>
                                                    <th>Route</th>
                                                    <th>Driver</th>
                                                    <th>Status</th>
                                                    <th>Trip</th>
                                                    <th>Last Updated</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {filteredBuses.length === 0 ? (
                                                    <tr>
                                                        <td colSpan="6" className="ops-empty-cell">
                                                            No buses match the current filter.
                                                        </td>
                                                    </tr>
                                                ) : (
                                                    filteredBuses.map((bus) => (
                                                        <tr key={bus.id}>
                                                            <td><strong>{bus.bus_number}</strong></td>
                                                            <td>{bus.route_name || '—'}</td>
                                                            <td>{bus.driver_name || 'Unassigned'}</td>
                                                            <td>{getBusStatusBadge(bus.status)}</td>
                                                            <td>
                                                                {bus.active_trip_id ? (
                                                                    <span className="ops-badge ops-badge-success">In Trip</span>
                                                                ) : (
                                                                    <span className="ops-badge ops-badge-neutral">Idle</span>
                                                                )}
                                                            </td>
                                                            <td className="ops-td-time">
                                                                {formatTime(bus.last_updated || bus.trip_started_at)}
                                                            </td>
                                                        </tr>
                                                    ))
                                                )}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            </div>
                        )}

                        {activeTab === 'logs' && (
                            <div className="ops-logs-view">
                                <div className="ops-table-toolbar">
                                    <h2>System Activity Logs</h2>
                                    <div className="ops-filter-group" role="group" aria-label="Filter logs">
                                        {[
                                            { id: 'all', label: 'All' },
                                            { id: 'trips', label: 'Trips' },
                                            { id: 'breakdowns', label: 'Alerts' },
                                            { id: 'attendance', label: 'Attendance' }
                                        ].map((f) => (
                                            <button
                                                key={f.id}
                                                type="button"
                                                className={`ops-filter-btn ${logFilter === f.id ? 'active' : ''}`}
                                                onClick={() => setLogFilter(f.id)}
                                            >
                                                {f.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                                {filteredLogs.length === 0 ? (
                                    <p className="ops-empty-cell">No activity logs match this filter.</p>
                                ) : (
                                    <div className="ops-logs-list">
                                        {filteredLogs.map((log) => (
                                            <div key={log.id} className="ops-log-row">
                                                <div className="ops-log-icon">{getEventIcon(log.event_type)}</div>
                                                <div className="ops-log-body">
                                                    <div className="ops-log-top">
                                                        <span className="ops-log-type">
                                                            {formatEventType(log.event_type)}
                                                        </span>
                                                        <span className="ops-log-time">
                                                            {formatTime(log.created_at)}
                                                        </span>
                                                    </div>
                                                    <p className="ops-log-desc">{log.description}</p>
                                                    {(log.bus_number || log.driver_name) && (
                                                        <div className="ops-log-meta">
                                                            {log.bus_number && <span>Bus {log.bus_number}</span>}
                                                            {log.driver_name && <span>Driver: {log.driver_name}</span>}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}

                        {activeTab === 'analytics' && (
                            <div className="ops-analytics-grid">
                                <div className="ops-analytics-col">
                                <div className="ops-card">
                                    <h3>Attendance Summary</h3>
                                    <div className={`ops-att-bar ${totalAttendance > 0 ? 'has-data' : ''}`} aria-hidden="true">
                                        <div className="ops-att-fill" style={{ width: `${attendancePct}%` }} />
                                    </div>
                                    <div className="ops-att-metrics">
                                        <div>
                                            <span className="ops-kpi-label">Present</span>
                                            <strong className="ops-num ops-meta-good">{presentCount}</strong>
                                        </div>
                                        <div>
                                            <span className="ops-kpi-label">Absent</span>
                                            <strong className="ops-num ops-meta-bad">
                                                {analytics?.attendance?.absent_count || 0}
                                            </strong>
                                        </div>
                                        <div>
                                            <span className="ops-kpi-label">Total</span>
                                            <strong className="ops-num">{totalAttendance}</strong>
                                        </div>
                                    </div>
                                </div>

                                <div className="ops-card">
                                    <h3>Recent Trip Statistics</h3>
                                    {(analytics?.trips || []).length === 0 ? (
                                        <p className="ops-card-empty">No completed trips yet</p>
                                    ) : (
                                        <div className="ops-list">
                                            {analytics.trips.map((trip, index) => (
                                                <div key={index} className="ops-list-row ops-trip-row">
                                                    <strong>{trip.date}</strong>
                                                    <span>{trip.trip_count} trips</span>
                                                    <span>Avg delay: {trip.avg_delay?.toFixed(1) || 0} min</span>
                                                    {trip.breakdown_count > 0 && (
                                                        <span className="ops-badge ops-badge-error">
                                                            {trip.breakdown_count} breakdowns
                                                        </span>
                                                    )}
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                                </div>

                                <div className="ops-card">
                                    <h3>Route Distribution</h3>
                                    <div className="ops-list">
                                        {(analytics?.routeDistribution || []).map((route, index) => (
                                            <div key={index} className="ops-list-row">
                                                <span>{route.route_name}</span>
                                                <span className="ops-list-count">
                                                    {route.student_count} students
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </section>
            </main>
        </div>
    );
}

export default AdminDashboard;
