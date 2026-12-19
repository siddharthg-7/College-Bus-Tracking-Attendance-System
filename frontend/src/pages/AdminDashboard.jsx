/**
 * Admin Dashboard Component
 * Fleet operations, live map, TanStack Data Table, Command (⌘K), Sheet drawer,
 * Recharts analytics, and AI Attendance Trust & Anomaly Monitor.
 */

import { useState, useEffect, useRef, useMemo } from 'react';
import {
    useReactTable,
    getCoreRowModel,
    getSortedRowModel,
    getPaginationRowModel,
    flexRender
} from '@tanstack/react-table';
import {
    BarChart,
    Bar,
    Cell,
    LineChart,
    Line,
    XAxis,
    YAxis,
    CartesianGrid,
    ResponsiveContainer,
    Tooltip as RechartsTooltip
} from 'recharts';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import {
    Bus,
    Search,
    RefreshCw,
    LogOut,
    MoreHorizontal,
    MapPin,
    Eye,
    ArrowUpDown,
    AlertTriangle,
    Clock,
    Lock,
    PlayCircle,
    Flag,
    FileText,
    ChevronLeft,
    ChevronRight,
    ShieldAlert,
    Leaf,
    Check,
    X,
    Download
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import axios from 'axios';
import AdminMap from '@/components/AdminMap';
import websocketService from '@/services/websocket.service';
import { Button } from '@/components/ui/button';
import { RippleButton } from '@/components/ui/ripple-button';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { ScrollArea } from '@/components/ui/scroll-area';
import { HoverCard, HoverCardTrigger, HoverCardContent } from '@/components/ui/hover-card';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Tooltip, TooltipProvider, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip';
import { Toaster } from '@/components/ui/sonner';
import {
    Table,
    TableHeader,
    TableBody,
    TableRow,
    TableHead,
    TableCell
} from '@/components/ui/table';
import {
    Sheet,
    SheetContent,
    SheetHeader,
    SheetTitle,
    SheetDescription
} from '@/components/ui/sheet';
import {
    CommandDialog,
    CommandInput,
    CommandList,
    CommandEmpty,
    CommandGroup,
    CommandItem
} from '@/components/ui/command';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuTrigger,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator
} from '@/components/ui/dropdown-menu';
import {
    AlertDialog,
    AlertDialogContent,
    AlertDialogHeader,
    AlertDialogFooter,
    AlertDialogTitle,
    AlertDialogDescription,
    AlertDialogAction,
    AlertDialogCancel
} from '@/components/ui/alert-dialog';
import { NumberTicker } from '@/components/ui/number-ticker';
import { AnimatedList } from '@/components/ui/animated-list';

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
    const [opHealth, setOpHealth] = useState(null);
    const [intelligence, setIntelligence] = useState(null);
    const [decisions, setDecisions] = useState({});
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [pollError, setPollError] = useState(false);
    const [wsConnected, setWsConnected] = useState(() => websocketService.isConnected());

    const [activeTab, setActiveTab] = useState('overview');
    const [fleetSearch, setFleetSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [logFilter, setLogFilter] = useState('all');

    // Interactive overlays
    const [commandOpen, setCommandOpen] = useState(false);
    const [logoutOpen, setLogoutOpen] = useState(false);
    const [manageOpen, setManageOpen] = useState(false);
    const [routesList, setRoutesList] = useState([]);
    const [driversList, setDriversList] = useState([]);
    const [newBus, setNewBus] = useState({ busNumber: '', routeId: '', driverId: '' });
    const [assignForm, setAssignForm] = useState({ busId: '', driverId: '' });
    const [newUser, setNewUser] = useState({ username: '', password: '', role: 'student', fullName: '' });
    const [selectedBus, setSelectedBus] = useState(null);
    const [focusedBusId, setFocusedBusId] = useState(null);
    const [sorting, setSorting] = useState([]);
    const [isMobile, setIsMobile] = useState(() => (typeof window !== 'undefined' ? window.innerWidth < 640 : false));

    const locationBufferRef = useRef(new Map());
    const busesRef = useRef([]);

    useEffect(() => {
        busesRef.current = buses;
    }, [buses]);

    useEffect(() => {
        const onResize = () => setIsMobile(window.innerWidth < 640);
        const onKeyDown = (e) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                setCommandOpen((open) => !open);
            }
        };
        window.addEventListener('resize', onResize);
        window.addEventListener('keydown', onKeyDown);
        return () => {
            window.removeEventListener('resize', onResize);
            window.removeEventListener('keydown', onKeyDown);
        };
    }, []);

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

            if (notification.type === 'breakdown' || notification.type === 'sos') {
                const matchedBus = busesRef.current.find(
                    (b) => notification.busId === b.id || (notification.message || '').includes(b.bus_number)
                );
                toast.error(notification.title || 'Fleet Alert', {
                    description: notification.message,
                    action: matchedBus
                        ? {
                              label: 'View',
                              onClick: () => {
                                  setSelectedBus(matchedBus);
                                  setFocusedBusId(matchedBus.id);
                              }
                          }
                        : undefined
                });
            }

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

            const [statsRes, busesRes, logsRes, analyticsRes, intelRes, healthRes] = await Promise.all([
                axios.get('/api/admin/dashboard', config),
                axios.get('/api/admin/buses', config),
                axios.get('/api/admin/logs?limit=50', config),
                axios.get('/api/admin/analytics', config),
                axios.get('/api/admin/intelligence', config).catch(() => ({ data: { data: null } })),
                axios.get('/api/admin/health', config).catch(() => ({ data: { data: null } }))
            ]);

            setStats(statsRes.data.data);
            if (intelRes?.data?.data) {
                setIntelligence(intelRes.data.data);
            }
            if (healthRes?.data?.data) {
                setOpHealth(healthRes.data.data);
            }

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

    const downloadCsvReport = async (endpoint, fallbackFilename) => {
        try {
            const authToken = localStorage.getItem('token');
            const res = await axios.get(endpoint, {
                headers: { Authorization: `Bearer ${authToken}` },
                responseType: 'blob'
            });
            const disposition = res.headers?.['content-disposition'] || '';
            const match = disposition.match(/filename="?([^"]+)"?/i);
            const filename = match?.[1] || fallbackFilename;
            const url = window.URL.createObjectURL(new Blob([res.data], { type: 'text/csv;charset=utf-8;' }));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', filename);
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(url);
            toast.success(`Downloaded ${filename}`);
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to export CSV report');
        }
    };

    const statusCounts = useMemo(() => {
        const counts = { all: buses.length, active: 0, idle: 0, maintenance: 0, breakdown: 0 };
        buses.forEach((b) => {
            const st = b.status || 'idle';
            if (counts[st] !== undefined) counts[st] += 1;
        });
        return counts;
    }, [buses]);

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
                return <Badge variant="success">Active</Badge>;
            case 'breakdown':
                return <Badge variant="destructive">Breakdown</Badge>;
            case 'maintenance':
                return <Badge variant="warning">Maintenance</Badge>;
            default:
                return <Badge variant="secondary">Idle</Badge>;
        }
    };

    const getEventIcon = (eventType) => {
        switch (eventType) {
            case 'trip_started':
                return <PlayCircle className="h-4 w-4 text-emerald-600" />;
            case 'trip_ended':
                return <Flag className="h-4 w-4 text-slate-600" />;
            case 'breakdown':
                return <AlertTriangle className="h-4 w-4 text-red-600" />;
            case 'delay_updated':
                return <Clock className="h-4 w-4 text-amber-600" />;
            case 'bus_arrival':
                return <MapPin className="h-4 w-4 text-blue-600" />;
            case 'attendance_locked':
                return <Lock className="h-4 w-4 text-slate-600" />;
            case 'attendance_flagged':
                return <ShieldAlert className="h-4 w-4 text-amber-600" />;
            default:
                return <FileText className="h-4 w-4 text-slate-500" />;
        }
    };

    const jumpToBus = (bus, openSheet = false) => {
        setActiveTab('overview');
        setFocusedBusId(bus.id);
        if (openSheet) setSelectedBus(bus);
    };

    const exportEsgCsv = () => {
        if (!intelligence?.routes?.length) return;
        const headers = ['Route', 'Bus', 'Assigned', 'Predicted Demand', 'Expected Boarders', 'Boarding Prob %', 'Utilization %', 'Recommendation', 'Est Fuel Saved (L)', 'Est CO2 Saved (kg)'];
        const rows = intelligence.routes.map((r) => [
            `"${r.routeName}"`,
            `"${r.busNumber}"`,
            r.assignedStudents,
            r.predictedDemand,
            r.expectedBoarders,
            r.boardingProbabilityPct,
            r.utilizationPct,
            `"${r.recommendedVehicle}"`,
            r.estFuelSavedL,
            r.estCo2SavedKg
        ]);
        const csv = [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `routelock_esg_report_${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        toast.success('Exported Campus ESG Sustainability CSV');
    };

    const openManageFleet = async () => {
        setManageOpen(true);
        try {
            const authToken = localStorage.getItem('token');
            const cfg = { headers: { Authorization: `Bearer ${authToken}` } };
            const [rRes, dRes] = await Promise.all([
                axios.get('/api/admin/routes', cfg),
                axios.get('/api/admin/users?role=driver', cfg)
            ]);
            setRoutesList(rRes.data.data || []);
            setDriversList(dRes.data.data || []);
        } catch {
            // Keep dialog open even if optional lists fail
        }
    };

    const handleCreateBus = async (e) => {
        e.preventDefault();
        try {
            const authToken = localStorage.getItem('token');
            await axios.post('/api/admin/buses', newBus, { headers: { Authorization: `Bearer ${authToken}` } });
            toast.success(`Bus ${newBus.busNumber} created`);
            setNewBus({ busNumber: '', routeId: '', driverId: '' });
            fetchDashboardData(true);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to create bus');
        }
    };

    const handleAssignDriver = async (e) => {
        e.preventDefault();
        if (!assignForm.busId) return;
        try {
            const authToken = localStorage.getItem('token');
            await axios.put(
                `/api/admin/buses/${assignForm.busId}/assign`,
                { driverId: assignForm.driverId || null },
                { headers: { Authorization: `Bearer ${authToken}` } }
            );
            toast.success('Bus driver assignment updated');
            fetchDashboardData(true);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to assign driver');
        }
    };

    const handleCreateUser = async (e) => {
        e.preventDefault();
        try {
            const authToken = localStorage.getItem('token');
            await axios.post('/api/admin/users', newUser, { headers: { Authorization: `Bearer ${authToken}` } });
            toast.success(`User ${newUser.username} created`);
            setNewUser({ username: '', password: '', role: 'student', fullName: '' });
            fetchDashboardData(true);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to create user');
        }
    };

    const handleRecommendationDecision = async (route, decision) => {
        try {
            const authToken = localStorage.getItem('token');
            await axios.post(
                '/api/admin/intelligence/decision',
                {
                    routeId: route.routeId,
                    recommendation: route.recommendedVehicle,
                    decision
                },
                { headers: { Authorization: `Bearer ${authToken}` } }
            );
            setDecisions((prev) => ({ ...prev, [route.routeId]: decision }));
            toast.success(`${route.routeName}: Recommendation ${decision}`);
            fetchDashboardData();
        } catch (err) {
            toast.error('Failed to record decision');
        }
    };

    const columns = useMemo(
        () => [
            {
                accessorKey: 'bus_number',
                header: ({ column }) => (
                    <button
                        type="button"
                        className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-slate-900"
                        onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
                    >
                        Bus <ArrowUpDown className="h-3.5 w-3.5" />
                    </button>
                ),
                cell: ({ row }) => <span className="font-semibold text-slate-900">{row.original.bus_number}</span>
            },
            {
                accessorKey: 'route_name',
                header: ({ column }) => (
                    <button
                        type="button"
                        className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-slate-900"
                        onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
                    >
                        Route <ArrowUpDown className="h-3.5 w-3.5" />
                    </button>
                ),
                cell: ({ row }) => row.original.route_name || '—'
            },
            {
                accessorKey: 'driver_name',
                header: 'Driver',
                cell: ({ row }) => row.original.driver_name || <span className="text-slate-400">Unassigned</span>
            },
            {
                accessorKey: 'status',
                header: ({ column }) => (
                    <button
                        type="button"
                        className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-slate-900"
                        onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
                    >
                        Status <ArrowUpDown className="h-3.5 w-3.5" />
                    </button>
                ),
                cell: ({ row }) => getBusStatusBadge(row.original.status)
            },
            {
                accessorKey: 'last_updated',
                header: 'Updated',
                cell: ({ row }) => (
                    <span className="text-xs text-slate-500 tabular-nums">
                        {row.original.last_updated ? formatTime(row.original.last_updated) : '—'}
                    </span>
                )
            },
            {
                id: 'actions',
                header: '',
                cell: ({ row }) => {
                    const bus = row.original;
                    return (
                        <div className="flex justify-end" onClick={(e) => e.stopPropagation()}>
                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <Button variant="ghost" size="icon" aria-label={`Actions for ${bus.bus_number}`}>
                                        <MoreHorizontal className="h-4 w-4" />
                                    </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                    <DropdownMenuItem onClick={() => jumpToBus(bus, false)}>
                                        <MapPin className="h-4 w-4 text-blue-600" />
                                        View on map
                                    </DropdownMenuItem>
                                    <DropdownMenuItem onClick={() => setSelectedBus(bus)}>
                                        <Eye className="h-4 w-4 text-slate-600" />
                                        Bus details
                                    </DropdownMenuItem>
                                </DropdownMenuContent>
                            </DropdownMenu>
                        </div>
                    );
                }
            }
        ],
        []
    );

    const table = useReactTable({
        data: filteredBuses,
        columns,
        state: { sorting },
        onSortingChange: setSorting,
        getCoreRowModel: getCoreRowModel(),
        getSortedRowModel: getSortedRowModel(),
        getPaginationRowModel: getPaginationRowModel(),
        initialState: { pagination: { pageSize: 10 } }
    });

    if (loading) {
        return (
            <div className="min-h-screen bg-slate-50 p-6">
                <div className="mx-auto max-w-[1440px] space-y-6">
                    <div className="flex items-center justify-between">
                        <Skeleton className="h-10 w-56" />
                        <Skeleton className="h-9 w-40" />
                    </div>
                    <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
                        {Array.from({ length: 6 }).map((_, i) => (
                            <Skeleton key={i} className="h-24 rounded-xl" />
                        ))}
                    </div>
                    <Skeleton className="h-[360px] w-full rounded-xl" />
                    <Skeleton className="h-[260px] w-full rounded-xl" />
                </div>
            </div>
        );
    }

    if (!stats) {
        return (
            <div className="min-h-screen bg-slate-50 p-8 flex items-center justify-center">
                <Alert variant="destructive" className="max-w-md">
                    <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
                    <div className="flex-1">
                        <AlertTitle>Unable to load fleet data</AlertTitle>
                        <AlertDescription className="mb-3">
                            Could not connect to the fleet operations backend.
                        </AlertDescription>
                        <Button size="sm" onClick={() => fetchDashboardData(true)}>
                            Retry
                        </Button>
                    </div>
                </Alert>
            </div>
        );
    }

    const presentCount = analytics?.attendance?.present_count || 0;
    const totalAttendance = analytics?.attendance?.total_records || 0;
    const attendancePct = totalAttendance > 0 ? Math.round((presentCount / totalAttendance) * 100) : 0;

    const routeChartData = (analytics?.routeDistribution || []).map((r) => ({
        name: r.route_name,
        students: r.student_count || 0
    }));
    const maxRouteStudents = Math.max(0, ...routeChartData.map((r) => r.students));

    const tripChartData = [...(analytics?.trips || [])].reverse().map((t) => ({
        date: t.date,
        trips: t.trip_count || 0,
        delay: Number((t.avg_delay || 0).toFixed(1))
    }));

    const kpiCards = [
        {
            label: 'Total Buses',
            value: stats.totalBuses,
            sub: `${stats.activeBuses} active`,
            hover: `Active: ${statusCounts.active} · Idle: ${statusCounts.idle} · Maint: ${statusCounts.maintenance} · Breakdown: ${statusCounts.breakdown}`
        },
        {
            label: 'Active Trips',
            value: stats.activeTrips,
            sub: 'On route now',
            hover: buses.filter((b) => b.status === 'active').map((b) => b.bus_number).join(', ') || 'No active trips right now'
        },
        {
            label: 'Routes',
            value: stats.totalRoutes,
            sub: 'Operational',
            hover: `${routeChartData.length} active campus corridors configured`
        },
        {
            label: 'Drivers',
            value: stats.totalDrivers,
            sub: 'Assigned fleet',
            hover: `${buses.filter((b) => b.driver_name).length} drivers linked to vehicles`
        },
        {
            label: 'Students',
            value: stats.totalStudents,
            sub: 'Registered',
            hover: 'Total students enrolled across campus routes'
        },
        {
            label: "Today's Attendance",
            value: presentCount,
            sub: `of ${totalAttendance} (${attendancePct}%)`,
            hover: `${presentCount} confirmed present out of ${totalAttendance} records today`
        }
    ];

    return (
        <TooltipProvider delayDuration={200}>
            <div className="min-h-screen bg-slate-50 text-slate-900">
                <Toaster position="top-right" />

                {/* Sticky Header */}
                <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
                    <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-6 py-3">
                        <div className="flex items-center gap-3 min-w-0">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-white">
                                <Bus className="h-4 w-4" />
                            </div>
                            <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                    <h1 className="text-lg font-semibold tracking-tight text-slate-900">
                                        Fleet Operations
                                    </h1>
                                    <Badge variant={wsConnected ? 'success' : 'secondary'}>
                                        <span
                                            className={`h-2 w-2 rounded-full ${
                                                wsConnected ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'
                                            }`}
                                        />
                                        {wsConnected ? 'Live' : 'Reconnecting'}
                                    </Badge>
                                </div>
                                <p className="truncate text-xs text-slate-500">
                                    Campus bus tracking, route status, and AI attendance trust
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                            {pollError && <Badge variant="warning">Sync delayed</Badge>}

                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => setCommandOpen(true)}
                                        className="hidden sm:inline-flex text-slate-600"
                                    >
                                        <Search className="h-3.5 w-3.5" />
                                        <span>Search</span>
                                        <kbd className="ml-1 rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
                                            ⌘K
                                        </kbd>
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent>Jump to any bus, route, or driver</TooltipContent>
                            </Tooltip>

                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <RippleButton
                                        variant="outline"
                                        size="sm"
                                        onClick={() => fetchDashboardData(true)}
                                        disabled={refreshing}
                                    >
                                        <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                                        <span>{refreshing ? 'Refreshing' : 'Refresh'}</span>
                                    </RippleButton>
                                </TooltipTrigger>
                                <TooltipContent>Refresh fleet metrics and logs</TooltipContent>
                            </Tooltip>

                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <Button variant="ghost" size="sm" className="gap-2 pl-1.5 pr-2.5">
                                        <Avatar className="h-7 w-7">
                                            <AvatarFallback>AD</AvatarFallback>
                                        </Avatar>
                                        <span className="hidden sm:inline text-sm font-medium text-slate-700">Admin</span>
                                    </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                    <DropdownMenuLabel>Fleet Administrator</DropdownMenuLabel>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem
                                        className="text-red-600 focus:bg-red-50 focus:text-red-700"
                                        onSelect={() => setLogoutOpen(true)}
                                    >
                                        <LogOut className="h-4 w-4" />
                                        Logout
                                    </DropdownMenuItem>
                                </DropdownMenuContent>
                            </DropdownMenu>
                        </div>
                    </div>
                </header>

                <main className="mx-auto max-w-[1440px] space-y-5 px-6 py-5">
                    {/* 6 Stat Cards with NumberTicker + HoverCard */}
                    <section className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6" aria-label="Fleet summary">
                        {kpiCards.map((kpi) => (
                            <HoverCard key={kpi.label} openDelay={150}>
                                <HoverCardTrigger asChild>
                                    <Card className="cursor-default transition-colors hover:border-slate-300">
                                        <CardHeader className="p-4 pb-1">
                                            <CardTitle className="text-xs font-medium text-slate-500">
                                                {kpi.label}
                                            </CardTitle>
                                        </CardHeader>
                                        <CardContent className="p-4 pt-0">
                                            <div className="text-2xl font-semibold text-slate-900">
                                                <NumberTicker value={kpi.value} />
                                            </div>
                                            <p className="mt-1 text-xs text-slate-500">{kpi.sub}</p>
                                        </CardContent>
                                    </Card>
                                </HoverCardTrigger>
                                <HoverCardContent>
                                    <div className="text-xs font-semibold text-slate-900 mb-1">{kpi.label} Breakdown</div>
                                    <p className="text-xs text-slate-600 leading-relaxed">{kpi.hover}</p>
                                </HoverCardContent>
                            </HoverCard>
                        ))}
                    </section>

                    {/* Main Workspace Tabs */}
                    <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                        <TabsList>
                            {[
                                { id: 'overview', label: 'Fleet & Map' },
                                { id: 'logs', label: `Activity Logs (${logs.length})` },
                                { id: 'analytics', label: 'Analytics' },
                                { id: 'sustainability', label: 'AI Sustainability' }
                            ].map((t) => (
                                <TabsTrigger key={t.id} value={t.id} className="relative">
                                    <span>{t.label}</span>
                                    {activeTab === t.id && (
                                        <motion.div
                                            layoutId="admin-tab-underline"
                                            className="absolute inset-x-2 -bottom-[3px] h-[2px] rounded-full bg-blue-600"
                                        />
                                    )}
                                </TabsTrigger>
                            ))}
                        </TabsList>

                        {/* Tab 1: Fleet & Map */}
                        <TabsContent value="overview" className="space-y-4">
                            <Card>
                                <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 py-3">
                                    <CardTitle className="text-base">Live Fleet Map</CardTitle>
                                    <span className="text-xs text-slate-500 tabular-nums">
                                        {filteredBuses.length} of {buses.length} vehicles
                                    </span>
                                </CardHeader>
                                <CardContent className="p-3">
                                    <AdminMap
                                        buses={filteredBuses}
                                        selectedBusId={focusedBusId}
                                        height="clamp(280px, 44vh, 420px)"
                                    />
                                </CardContent>
                            </Card>

                            <Card>
                                <CardHeader className="flex flex-col gap-3 border-b border-slate-100 py-3.5 md:flex-row md:items-center md:justify-between">
                                    <CardTitle className="text-base">Fleet Status</CardTitle>
                                    <div className="flex flex-wrap items-center gap-2.5">
                                        <Button size="sm" variant="outline" onClick={openManageFleet}>
                                            Manage Fleet
                                        </Button>
                                        <div className="relative w-full sm:w-60">
                                            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                                            <Input
                                                placeholder="Search bus, route, driver..."
                                                value={fleetSearch}
                                                onChange={(e) => setFleetSearch(e.target.value)}
                                                className="pl-8 h-8 text-xs"
                                            />
                                        </div>
                                        <ToggleGroup
                                            type="single"
                                            value={statusFilter}
                                            onValueChange={(val) => val && setStatusFilter(val)}
                                        >
                                            {['all', 'active', 'idle', 'maintenance', 'breakdown'].map((st) => (
                                                <ToggleGroupItem key={st} value={st}>
                                                    <span className="capitalize">{st}</span>
                                                    <span className="text-[11px] text-slate-400 tabular-nums">
                                                        {statusCounts[st]}
                                                    </span>
                                                </ToggleGroupItem>
                                            ))}
                                        </ToggleGroup>
                                    </div>
                                </CardHeader>

                                <CardContent className="p-0">
                                    <Table>
                                        <TableHeader>
                                            {table.getHeaderGroups().map((hg) => (
                                                <TableRow key={hg.id}>
                                                    {hg.headers.map((header) => (
                                                        <TableHead key={header.id}>
                                                            {header.isPlaceholder
                                                                ? null
                                                                : flexRender(header.column.columnDef.header, header.getContext())}
                                                        </TableHead>
                                                    ))}
                                                </TableRow>
                                            ))}
                                        </TableHeader>
                                        <TableBody>
                                            {table.getRowModel().rows.length === 0 ? (
                                                <TableRow>
                                                    <TableCell colSpan={columns.length} className="h-24 text-center text-slate-500">
                                                        No buses match the current filter.
                                                    </TableCell>
                                                </TableRow>
                                            ) : (
                                                table.getRowModel().rows.map((row) => (
                                                    <TableRow
                                                        key={row.id}
                                                        className="cursor-pointer"
                                                        onClick={() => setSelectedBus(row.original)}
                                                    >
                                                        {row.getVisibleCells().map((cell) => (
                                                            <TableCell key={cell.id}>
                                                                {flexRender(cell.column.columnDef.cell, cell.getContext())}
                                                            </TableCell>
                                                        ))}
                                                    </TableRow>
                                                ))
                                            )}
                                        </TableBody>
                                    </Table>

                                    {table.getPageCount() > 1 && (
                                        <div className="flex items-center justify-between border-t border-slate-100 px-4 py-2.5 text-xs text-slate-500">
                                            <span className="tabular-nums">
                                                Page {table.getState().pagination.pageIndex + 1} of {table.getPageCount()}
                                            </span>
                                            <div className="flex items-center gap-1.5">
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() => table.previousPage()}
                                                    disabled={!table.getCanPreviousPage()}
                                                >
                                                    <ChevronLeft className="h-3.5 w-3.5" /> Prev
                                                </Button>
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() => table.nextPage()}
                                                    disabled={!table.getCanNextPage()}
                                                >
                                                    Next <ChevronRight className="h-3.5 w-3.5" />
                                                </Button>
                                            </div>
                                        </div>
                                    )}
                                </CardContent>
                            </Card>

                            <Card className="md:col-span-2">
                                <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 py-3">
                                    <CardTitle className="text-base">Operational Health &amp; GPS Telemetry</CardTitle>
                                    <Badge variant={opHealth?.dbStatus === 'ok' ? 'success' : 'secondary'}>
                                        {opHealth ? `DB: ${opHealth.dbStatus.toUpperCase()}` : 'Checking...'}
                                    </Badge>
                                </CardHeader>
                                <CardContent className="grid gap-3 pt-4 sm:grid-cols-2 lg:grid-cols-4">
                                    <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3">
                                        <div className="text-xs text-slate-500">Cache Mode</div>
                                        <div className="mt-1 text-base font-semibold capitalize text-slate-900">
                                            {opHealth?.cacheMode || 'memory'}
                                        </div>
                                    </div>
                                    <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3">
                                        <div className="text-xs text-slate-500">Active Trips</div>
                                        <div className="mt-1 text-base font-semibold tabular-nums text-slate-900">
                                            {opHealth?.activeTripsCount ?? 0}
                                        </div>
                                    </div>
                                    <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3">
                                        <div className="text-xs text-slate-500">Stale GPS Buses (&gt;2m)</div>
                                        <div className="mt-1 text-base font-semibold tabular-nums text-slate-900">
                                            {opHealth?.staleGpsCount ?? 0}
                                        </div>
                                    </div>
                                    <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3">
                                        <div className="text-xs text-slate-500">GPS Anomalies (24h)</div>
                                        <div className="mt-1 text-base font-semibold tabular-nums text-slate-900">
                                            {opHealth?.recentAnomaliesCount ?? 0}
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        </TabsContent>

                        {/* Tab 2: Activity Logs */}
                        <TabsContent value="logs">
                            <Card>
                                <CardHeader className="flex flex-col gap-3 border-b border-slate-100 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                                    <CardTitle className="text-base">Recent Activity</CardTitle>
                                    <ToggleGroup
                                        type="single"
                                        value={logFilter}
                                        onValueChange={(val) => val && setLogFilter(val)}
                                    >
                                        {['all', 'trips', 'breakdowns', 'attendance'].map((lf) => (
                                            <ToggleGroupItem key={lf} value={lf} className="capitalize">
                                                {lf}
                                            </ToggleGroupItem>
                                        ))}
                                    </ToggleGroup>
                                </CardHeader>
                                <CardContent className="p-0">
                                    {filteredLogs.length === 0 ? (
                                        <p className="py-10 text-center text-sm text-slate-500">No activity logs recorded.</p>
                                    ) : (
                                        <ScrollArea className="h-[440px]">
                                            <AnimatedList
                                                items={filteredLogs}
                                                getKey={(log) => log.id}
                                                className="divide-y divide-slate-100"
                                                renderItem={(log) => (
                                                    <div className="flex items-start gap-3 px-4 py-3 hover:bg-slate-50/70">
                                                        <div className="mt-0.5 rounded-lg border border-slate-200 bg-white p-1.5">
                                                            {getEventIcon(log.event_type)}
                                                        </div>
                                                        <div className="min-w-0 flex-1">
                                                            <div className="flex items-center justify-between gap-2">
                                                                <span className="text-sm font-medium text-slate-900">
                                                                    {formatEventType(log.event_type)}
                                                                </span>
                                                                <span className="text-xs text-slate-400 tabular-nums">
                                                                    {formatTime(log.created_at)}
                                                                </span>
                                                            </div>
                                                            <p className="mt-0.5 text-xs text-slate-600">
                                                                {log.description}
                                                            </p>
                                                        </div>
                                                    </div>
                                                )}
                                            />
                                        </ScrollArea>
                                    )}
                                </CardContent>
                            </Card>

                            <Card className="md:col-span-2">
                                <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 py-3">
                                    <CardTitle className="text-base">Operational Health &amp; GPS Telemetry</CardTitle>
                                    <Badge variant={opHealth?.dbStatus === 'ok' ? 'success' : 'secondary'}>
                                        {opHealth ? `DB: ${opHealth.dbStatus.toUpperCase()}` : 'Checking...'}
                                    </Badge>
                                </CardHeader>
                                <CardContent className="grid gap-3 pt-4 sm:grid-cols-2 lg:grid-cols-4">
                                    <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3">
                                        <div className="text-xs text-slate-500">Cache Mode</div>
                                        <div className="mt-1 text-base font-semibold capitalize text-slate-900">
                                            {opHealth?.cacheMode || 'memory'}
                                        </div>
                                    </div>
                                    <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3">
                                        <div className="text-xs text-slate-500">Active Trips</div>
                                        <div className="mt-1 text-base font-semibold tabular-nums text-slate-900">
                                            {opHealth?.activeTripsCount ?? 0}
                                        </div>
                                    </div>
                                    <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3">
                                        <div className="text-xs text-slate-500">Stale GPS Buses (&gt;2m)</div>
                                        <div className="mt-1 text-base font-semibold tabular-nums text-slate-900">
                                            {opHealth?.staleGpsCount ?? 0}
                                        </div>
                                    </div>
                                    <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3">
                                        <div className="text-xs text-slate-500">GPS Anomalies (24h)</div>
                                        <div className="mt-1 text-base font-semibold tabular-nums text-slate-900">
                                            {opHealth?.recentAnomaliesCount ?? 0}
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        </TabsContent>

                        {/* Tab 3: Analytics */}
                        <TabsContent value="analytics" className="grid gap-4 md:grid-cols-2">
                            <Card>
                                <CardHeader className="flex flex-row items-center justify-between gap-2 border-b border-slate-100 py-3">
                                    <CardTitle className="text-base">Today&apos;s Attendance Summary</CardTitle>
                                    <div className="flex items-center gap-2">
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            onClick={() => downloadCsvReport('/api/admin/reports/attendance.csv', 'attendance-report.csv')}
                                        >
                                            <Download className="mr-1.5 h-3.5 w-3.5" />
                                            Attendance CSV
                                        </Button>
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            onClick={() => downloadCsvReport('/api/admin/reports/trips.csv', 'trips-report.csv')}
                                        >
                                            <Download className="mr-1.5 h-3.5 w-3.5" />
                                            Trips CSV
                                        </Button>
                                    </div>
                                </CardHeader>
                                <CardContent className="space-y-4 pt-4">
                                    <Tooltip>
                                        <TooltipTrigger asChild>
                                            <div className="cursor-pointer space-y-2">
                                                <Progress value={attendancePct} />
                                                <div className="flex justify-between text-xs text-slate-600 tabular-nums">
                                                    <span>{presentCount} present</span>
                                                    <span>{attendancePct}% of {totalAttendance}</span>
                                                </div>
                                            </div>
                                        </TooltipTrigger>
                                        <TooltipContent>
                                            {presentCount} present of {totalAttendance} confirmed today
                                        </TooltipContent>
                                    </Tooltip>

                                    <div className="border-t border-slate-100 pt-3">
                                        <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                                            Recent Trip Statistics
                                        </h4>
                                        {tripChartData.length === 0 ? (
                                            <p className="text-sm text-slate-500">No completed trips in the last 7 days.</p>
                                        ) : (
                                            <div className="h-48 w-full">
                                                <ResponsiveContainer width="100%" height="100%">
                                                    <LineChart data={tripChartData}>
                                                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                                                        <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748b' }} />
                                                        <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                                                        <RechartsTooltip />
                                                        <Line type="monotone" dataKey="trips" name="Trips" stroke="#2563eb" strokeWidth={2} dot={{ r: 3 }} />
                                                        <Line type="monotone" dataKey="delay" name="Avg Delay (m)" stroke="#94a3b8" strokeWidth={2} dot={{ r: 3 }} />
                                                    </LineChart>
                                                </ResponsiveContainer>
                                            </div>
                                        )}
                                    </div>
                                </CardContent>
                            </Card>

                            <Card>
                                <CardHeader className="border-b border-slate-100 py-3">
                                    <CardTitle className="text-base">Route Distribution</CardTitle>
                                </CardHeader>
                                <CardContent className="pt-4">
                                    {routeChartData.length === 0 ? (
                                        <p className="text-sm text-slate-500">No route distribution data.</p>
                                    ) : (
                                        <div className="h-64 w-full">
                                            <ResponsiveContainer width="100%" height="100%">
                                                <BarChart data={routeChartData} layout="vertical" margin={{ left: 10, right: 16 }}>
                                                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                                                    <XAxis type="number" tick={{ fontSize: 11, fill: '#64748b' }} />
                                                    <YAxis dataKey="name" type="category" width={110} tick={{ fontSize: 11, fill: '#334155' }} />
                                                    <RechartsTooltip />
                                                    <Bar dataKey="students" name="Students" radius={[0, 4, 4, 0]}>
                                                        {routeChartData.map((entry, idx) => (
                                                            <Cell
                                                                key={`cell-${idx}`}
                                                                fill={entry.students === maxRouteStudents && maxRouteStudents > 0 ? '#2563eb' : '#cbd5e1'}
                                                            />
                                                        ))}
                                                    </Bar>
                                                </BarChart>
                                            </ResponsiveContainer>
                                        </div>
                                    )}
                                </CardContent>
                            </Card>

                            <Card className="md:col-span-2">
                                <CardHeader className="border-b border-slate-100 py-3">
                                    <CardTitle className="text-base">Attendance Trust &amp; Anomaly Flags</CardTitle>
                                </CardHeader>
                                <CardContent className="pt-4">
                                    {!analytics?.trustFlags || analytics.trustFlags.length === 0 ? (
                                        <p className="text-sm text-slate-500">No suspicious or flagged confirmations today.</p>
                                    ) : (
                                        <div className="divide-y divide-slate-100">
                                            {analytics.trustFlags.map((flag) => (
                                                <div key={flag.id} className="flex items-center justify-between gap-4 py-2.5">
                                                    <div>
                                                        <div className="text-sm font-medium text-slate-900">
                                                            {flag.student_name || flag.username}
                                                        </div>
                                                        <div className="text-xs text-slate-500">
                                                            {flag.stop_name} · {flag.reason}
                                                        </div>
                                                    </div>
                                                    <Badge variant={flag.verdict === 'flagged' ? 'destructive' : 'warning'}>
                                                        {flag.trust_score}/100 · {flag.verdict}
                                                    </Badge>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </CardContent>
                            </Card>

                            <Card className="md:col-span-2">
                                <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 py-3">
                                    <CardTitle className="text-base">Operational Health &amp; GPS Telemetry</CardTitle>
                                    <Badge variant={opHealth?.dbStatus === 'ok' ? 'success' : 'secondary'}>
                                        {opHealth ? `DB: ${opHealth.dbStatus.toUpperCase()}` : 'Checking...'}
                                    </Badge>
                                </CardHeader>
                                <CardContent className="grid gap-3 pt-4 sm:grid-cols-2 lg:grid-cols-4">
                                    <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3">
                                        <div className="text-xs text-slate-500">Cache Mode</div>
                                        <div className="mt-1 text-base font-semibold capitalize text-slate-900">
                                            {opHealth?.cacheMode || 'memory'}
                                        </div>
                                    </div>
                                    <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3">
                                        <div className="text-xs text-slate-500">Active Trips</div>
                                        <div className="mt-1 text-base font-semibold tabular-nums text-slate-900">
                                            {opHealth?.activeTripsCount ?? 0}
                                        </div>
                                    </div>
                                    <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3">
                                        <div className="text-xs text-slate-500">Stale GPS Buses (&gt;2m)</div>
                                        <div className="mt-1 text-base font-semibold tabular-nums text-slate-900">
                                            {opHealth?.staleGpsCount ?? 0}
                                        </div>
                                    </div>
                                    <div className="rounded-lg border border-slate-100 bg-slate-50/70 p-3">
                                        <div className="text-xs text-slate-500">GPS Anomalies (24h)</div>
                                        <div className="mt-1 text-base font-semibold tabular-nums text-slate-900">
                                            {opHealth?.recentAnomaliesCount ?? 0}
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        </TabsContent>

                        {/* Tab 4: RouteLock Sustainability Intelligence Engine */}
                        <TabsContent value="sustainability" className="space-y-4">
                            {!intelligence ? (
                                <Card>
                                    <CardContent className="py-8 text-center text-sm text-slate-500">
                                        Loading sustainability intelligence...
                                    </CardContent>
                                </Card>
                            ) : (
                                <>
                                    <Card>
                                        <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 py-3">
                                            <div className="flex items-center gap-2">
                                                <Leaf className="h-4 w-4 text-emerald-600" />
                                                <CardTitle className="text-base">RouteLock Intelligence Engine</CardTitle>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <Badge variant="success">
                                                    {intelligence.aiBrief?.provider === 'groq'
                                                        ? 'Groq AI Brief'
                                                        : intelligence.aiBrief?.provider === 'gemini'
                                                        ? 'Gemini AI Brief'
                                                        : 'Predictive Model'}
                                                </Badge>
                                                <Button size="sm" variant="outline" onClick={exportEsgCsv}>
                                                    Export ESG CSV
                                                </Button>
                                            </div>
                                        </CardHeader>
                                        <CardContent className="pt-4">
                                            <p className="text-sm leading-relaxed text-slate-700">
                                                {intelligence.aiBrief?.text}
                                            </p>
                                            <p className="mt-2 text-[11px] text-slate-400">
                                                Operational estimates derived from route distances, historical attendance, and boarding probability. Human approval required before dispatch changes.
                                            </p>
                                        </CardContent>
                                    </Card>

                                    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                                        <Card>
                                            <CardHeader className="p-4 pb-1">
                                                <CardTitle className="text-xs font-medium text-slate-500">Predicted Boarders</CardTitle>
                                            </CardHeader>
                                            <CardContent className="p-4 pt-0">
                                                <div className="text-2xl font-semibold text-slate-900">
                                                    <NumberTicker value={intelligence.summary.totalExpectedBoarders} />
                                                </div>
                                                <p className="mt-1 text-xs text-slate-500">
                                                    of {intelligence.summary.totalPredictedDemand} predicted demand
                                                </p>
                                            </CardContent>
                                        </Card>
                                        <Card>
                                            <CardHeader className="p-4 pb-1">
                                                <CardTitle className="text-xs font-medium text-slate-500">Predicted No-Shows</CardTitle>
                                            </CardHeader>
                                            <CardContent className="p-4 pt-0">
                                                <div className="text-2xl font-semibold text-amber-700">
                                                    <NumberTicker value={intelligence.summary.totalPredictedNoShows} />
                                                </div>
                                                <p className="mt-1 text-xs text-slate-500">Uncertainty-adjusted buffer</p>
                                            </CardContent>
                                        </Card>
                                        <Card>
                                            <CardHeader className="p-4 pb-1">
                                                <CardTitle className="text-xs font-medium text-slate-500">Est. Fuel Savings</CardTitle>
                                            </CardHeader>
                                            <CardContent className="p-4 pt-0">
                                                <div className="text-2xl font-semibold text-emerald-700 tabular-nums">
                                                    {intelligence.summary.totalEstFuelSavedL} L
                                                </div>
                                                <p className="mt-1 text-xs text-slate-500">
                                                    {intelligence.summary.downsizeCandidates} optimization candidates
                                                </p>
                                            </CardContent>
                                        </Card>
                                        <Card>
                                            <CardHeader className="p-4 pb-1">
                                                <CardTitle className="text-xs font-medium text-slate-500">Est. CO₂ Reduction</CardTitle>
                                            </CardHeader>
                                            <CardContent className="p-4 pt-0">
                                                <div className="text-2xl font-semibold text-emerald-700 tabular-nums">
                                                    {intelligence.summary.totalEstCo2SavedKg} kg
                                                </div>
                                                <p className="mt-1 text-xs text-slate-500">Per morning cycle</p>
                                            </CardContent>
                                        </Card>
                                    </div>

                                    <Card>
                                        <CardHeader className="border-b border-slate-100 py-3">
                                            <CardTitle className="text-base">Demand, Boarding Probability &amp; Fleet Allocation</CardTitle>
                                        </CardHeader>
                                        <CardContent className="p-0">
                                            <Table>
                                                <TableHeader>
                                                    <TableRow>
                                                        <TableHead>Route</TableHead>
                                                        <TableHead>Bus</TableHead>
                                                        <TableHead>Predicted / Boarders</TableHead>
                                                        <TableHead>Utilization</TableHead>
                                                        <TableHead>AI Recommendation</TableHead>
                                                        <TableHead className="text-right">Human Approval</TableHead>
                                                    </TableRow>
                                                </TableHeader>
                                                <TableBody>
                                                    {intelligence.routes.map((r) => {
                                                        const decided = decisions[r.routeId];
                                                        return (
                                                            <TableRow key={r.routeId}>
                                                                <TableCell className="font-medium text-slate-900">
                                                                    {r.routeName}
                                                                    <div className="text-xs text-slate-400">{r.routeKm} km · {r.assignedStudents} assigned</div>
                                                                </TableCell>
                                                                <TableCell>{r.busNumber}</TableCell>
                                                                <TableCell className="tabular-nums">
                                                                    <span className="font-semibold">{r.expectedBoarders}</span> / {r.predictedDemand}
                                                                    <div className="text-xs text-slate-500">{r.boardingProbabilityPct}% boarding prob.</div>
                                                                </TableCell>
                                                                <TableCell className="w-36">
                                                                    <div className="space-y-1">
                                                                        <Progress value={r.utilizationPct} />
                                                                        <div className="text-[11px] text-slate-500 tabular-nums">
                                                                            {r.utilizationPct}% of {r.capacity} seats
                                                                        </div>
                                                                    </div>
                                                                </TableCell>
                                                                <TableCell>
                                                                    <Badge variant={r.actionType === 'retain' ? 'secondary' : 'success'}>
                                                                        {r.recommendedVehicle}
                                                                    </Badge>
                                                                    {r.estCo2SavedKg > 0 && (
                                                                        <div className="mt-1 text-[11px] text-emerald-700 tabular-nums">
                                                                            ~{r.estFuelSavedL} L · {r.estCo2SavedKg} kg CO₂
                                                                        </div>
                                                                    )}
                                                                </TableCell>
                                                                <TableCell className="text-right">
                                                                    {decided ? (
                                                                        <Badge variant={decided === 'approved' ? 'success' : 'secondary'} className="capitalize">
                                                                            {decided}
                                                                        </Badge>
                                                                    ) : (
                                                                        <div className="inline-flex items-center gap-1.5">
                                                                            <Button
                                                                                size="sm"
                                                                                variant="outline"
                                                                                onClick={() => handleRecommendationDecision(r, 'approved')}
                                                                            >
                                                                                <Check className="h-3.5 w-3.5 text-emerald-600" />
                                                                                Approve
                                                                            </Button>
                                                                            <Button
                                                                                size="sm"
                                                                                variant="ghost"
                                                                                onClick={() => handleRecommendationDecision(r, 'dismissed')}
                                                                            >
                                                                                <X className="h-3.5 w-3.5 text-slate-500" />
                                                                            </Button>
                                                                        </div>
                                                                    )}
                                                                </TableCell>
                                                            </TableRow>
                                                        );
                                                    })}
                                                </TableBody>
                                            </Table>
                                        </CardContent>
                                    </Card>
                                </>
                            )}
                        </TabsContent>
                    </Tabs>
                </main>

                {/* Command (⌘K) Quick Jump Palette */}
                <CommandDialog open={commandOpen} onOpenChange={setCommandOpen}>
                    <CommandInput placeholder="Search bus (e.g. R1), route, or driver..." />
                    <CommandList>
                        <CommandEmpty>No matching buses found.</CommandEmpty>
                        <CommandGroup heading="Fleet Vehicles">
                            {buses.map((bus) => (
                                <CommandItem
                                    key={bus.id}
                                    value={`${bus.bus_number} ${bus.route_name || ''} ${bus.driver_name || ''}`}
                                    onSelect={() => {
                                        setCommandOpen(false);
                                        jumpToBus(bus, true);
                                    }}
                                >
                                    <div className="flex items-center gap-2.5">
                                        <Bus className="h-4 w-4 text-slate-500" />
                                        <div>
                                            <div className="font-medium text-slate-900">{bus.bus_number}</div>
                                            <div className="text-xs text-slate-500">
                                                {bus.route_name || 'No route'} · {bus.driver_name || 'Unassigned'}
                                            </div>
                                        </div>
                                    </div>
                                    {getBusStatusBadge(bus.status)}
                                </CommandItem>
                            ))}
                        </CommandGroup>
                    </CommandList>
                </CommandDialog>

                {/* Bus Detail Sheet Drawer */}
                <Sheet open={Boolean(selectedBus)} onOpenChange={(open) => !open && setSelectedBus(null)}>
                    <SheetContent side={isMobile ? 'bottom' : 'right'}>
                        {selectedBus && (
                            <>
                                <SheetHeader>
                                    <div className="flex items-center gap-2.5">
                                        <SheetTitle>{selectedBus.bus_number}</SheetTitle>
                                        {getBusStatusBadge(selectedBus.status)}
                                    </div>
                                    <SheetDescription>
                                        {selectedBus.route_name || 'Unassigned route'}
                                    </SheetDescription>
                                </SheetHeader>

                                <div className="mt-5 space-y-4 text-sm">
                                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-2">
                                        <div className="flex justify-between">
                                            <span className="text-slate-500">Driver</span>
                                            <span className="font-medium text-slate-900">
                                                {selectedBus.driver_name || 'Unassigned'}
                                            </span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-slate-500">Last GPS Update</span>
                                            <span className="font-medium text-slate-900 tabular-nums">
                                                {formatTime(selectedBus.last_updated)}
                                            </span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-slate-500">Coordinates</span>
                                            <span className="font-mono text-xs text-slate-700">
                                                {selectedBus.current_lat && selectedBus.current_lng
                                                    ? `${Number(selectedBus.current_lat).toFixed(4)}, ${Number(selectedBus.current_lng).toFixed(4)}`
                                                    : 'Unavailable'}
                                            </span>
                                        </div>
                                    </div>

                                    <Button
                                        className="w-full"
                                        onClick={() => {
                                            jumpToBus(selectedBus, false);
                                            setSelectedBus(null);
                                        }}
                                    >
                                        <MapPin className="h-4 w-4" />
                                        Focus on Fleet Map
                                    </Button>
                                </div>
                            </>
                        )}
                    </SheetContent>
                </Sheet>

                {/* Manage Fleet & Users Dialog (D5) */}
                <Dialog open={manageOpen} onOpenChange={setManageOpen}>
                    <DialogContent className="max-w-xl max-h-[85vh] overflow-y-auto">
                        <div className="space-y-5">
                            <div>
                                <h3 className="text-base font-semibold text-slate-900">Manage Fleet &amp; Users</h3>
                                <p className="text-xs text-slate-500">Add buses, assign drivers, or register accounts.</p>
                            </div>

                            <form onSubmit={handleCreateBus} className="space-y-2.5 rounded-lg border border-slate-200 p-3.5">
                                <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Add Bus</div>
                                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                                    <Input
                                        placeholder="Bus # (e.g. TS-08-VNR-R15)"
                                        value={newBus.busNumber}
                                        onChange={(e) => setNewBus((p) => ({ ...p, busNumber: e.target.value }))}
                                        required
                                    />
                                    <select
                                        className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-sm"
                                        value={newBus.routeId}
                                        onChange={(e) => setNewBus((p) => ({ ...p, routeId: e.target.value }))}
                                        required
                                    >
                                        <option value="">Select Route</option>
                                        {routesList.map((r) => (
                                            <option key={r.id} value={r.id}>{r.name}</option>
                                        ))}
                                    </select>
                                    <Button type="submit" size="sm">Create Bus</Button>
                                </div>
                            </form>

                            <form onSubmit={handleAssignDriver} className="space-y-2.5 rounded-lg border border-slate-200 p-3.5">
                                <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Assign Driver</div>
                                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                                    <select
                                        className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-sm"
                                        value={assignForm.busId}
                                        onChange={(e) => setAssignForm((p) => ({ ...p, busId: e.target.value }))}
                                        required
                                    >
                                        <option value="">Select Bus</option>
                                        {buses.map((b) => (
                                            <option key={b.id} value={b.id}>{b.bus_number}</option>
                                        ))}
                                    </select>
                                    <select
                                        className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-sm"
                                        value={assignForm.driverId}
                                        onChange={(e) => setAssignForm((p) => ({ ...p, driverId: e.target.value }))}
                                    >
                                        <option value="">Unassigned</option>
                                        {driversList.map((d) => (
                                            <option key={d.id} value={d.id}>{d.full_name || d.username}</option>
                                        ))}
                                    </select>
                                    <Button type="submit" size="sm" variant="outline">Save Assignment</Button>
                                </div>
                            </form>

                            <form onSubmit={handleCreateUser} className="space-y-2.5 rounded-lg border border-slate-200 p-3.5">
                                <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Add User</div>
                                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                    <Input
                                        placeholder="Username"
                                        value={newUser.username}
                                        onChange={(e) => setNewUser((p) => ({ ...p, username: e.target.value }))}
                                        required
                                    />
                                    <Input
                                        placeholder="Full name"
                                        value={newUser.fullName}
                                        onChange={(e) => setNewUser((p) => ({ ...p, fullName: e.target.value }))}
                                    />
                                    <Input
                                        type="password"
                                        placeholder="Password"
                                        value={newUser.password}
                                        onChange={(e) => setNewUser((p) => ({ ...p, password: e.target.value }))}
                                        required
                                    />
                                    <select
                                        className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-sm"
                                        value={newUser.role}
                                        onChange={(e) => setNewUser((p) => ({ ...p, role: e.target.value }))}
                                    >
                                        <option value="student">Student</option>
                                        <option value="driver">Driver</option>
                                        <option value="admin">Admin</option>
                                    </select>
                                </div>
                                <Button type="submit" size="sm">Create User</Button>
                            </form>
                        </div>
                    </DialogContent>
                </Dialog>

                {/* Logout Confirmation AlertDialog */}
                <AlertDialog open={logoutOpen} onOpenChange={setLogoutOpen}>
                    <AlertDialogContent>
                        <AlertDialogHeader>
                            <AlertDialogTitle>Sign out of Fleet Operations?</AlertDialogTitle>
                            <AlertDialogDescription>
                                You will be disconnected from live fleet updates and redirected to the sign-in screen.
                            </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction onClick={logout}>Logout</AlertDialogAction>
                        </AlertDialogFooter>
                    </AlertDialogContent>
                </AlertDialog>
            </div>
        </TooltipProvider>
    );
}

export default AdminDashboard;
