/**
 * Main Server File
 * Integrates Express, Socket.IO, and all services
 */

require('dotenv').config();
const express = require('express');
const http = require('http');
const socketIO = require('socket.io');
const cors = require('cors');
const path = require('path');

// Services
const { getInstance } = require('./services/database.service');
const attendanceLockService = require('./services/attendanceLock.service');
const notificationService = require('./services/notification.service');
const authService = require('./services/auth.service');
const stopVerificationService = require('./services/stopVerification.service');
const attendanceTrustService = require('./services/attendanceTrust.service');
const cacheService = require('./services/cache.service');
const crowdLocationService = require('./services/crowdLocation.service');
const gpsAnomalyService = require('./services/gpsAnomaly.service');

// Middleware
const errorHandler = require('./middleware/error.middleware');

// Routes
const authRoutes = require('./routes/auth.routes');
const studentRoutes = require('./routes/student.routes');
const driverRoutes = require('./routes/driver.routes');
const adminRoutes = require('./routes/admin.routes');
const setupRoutes = require('./routes/setup.routes');

// Initialize Express app
const app = express();
const server = http.createServer(app);

const allowedOrigins = process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean)
    : null;

// Initialize Socket.IO
const io = socketIO(server, {
    cors: {
        origin: allowedOrigins || "*",
        methods: ['GET', 'POST']
    }
});

// Security headers & request body limits
app.disable('x-powered-by');
app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    next();
});

// Middleware
app.use(cors({
    origin: allowedOrigins || true,
    credentials: true
}));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// API Routes (MUST come before static file serving)
app.use('/api/auth', authRoutes);
app.use('/api/student', studentRoutes);
app.use('/api/driver', driverRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/setup', setupRoutes);

// Health check
app.get('/api/health', (req, res) => {
    res.json({
        success: true,
        message: 'Server is running',
        timestamp: new Date().toISOString()
    });
});

// Public Maps runtime configuration sourced from backend/.env
app.get('/api/config/maps', (req, res) => {
    const apiKey = (process.env.GOOGLE_MAPS_API_KEY || '').trim();
    const mapId = (process.env.GOOGLE_MAPS_MAP_ID || '').trim() || 'DEMO_MAP_ID';
    res.json({
        success: true,
        data: { apiKey, mapId }
    });
});

// Serve static files from the React frontend app
app.use(express.static(path.join(__dirname, '../frontend/dist')));

// Serve index.html for all non-API routes (React Router)
// This MUST be after API routes to avoid catching API requests
app.get('*', (req, res, next) => {
    // Skip if it's an API request
    if (req.path.startsWith('/api/')) {
        return next();
    }
    res.sendFile(path.join(__dirname, '../frontend/dist/index.html'));
});

// Error handler (must be last)
app.use(errorHandler);

// Set Socket.IO for notification service
notificationService.setSocketIO(io);

// Database instance
const db = getInstance();

// Store active connections
const activeConnections = new Map(); // socketId -> { userId, role, busId }

/**
 * Emit an event only to authenticated sockets
 */
function emitToAuthenticated(event, payload) {
    for (const sid of activeConnections.keys()) {
        io.to(sid).emit(event, payload);
    }
}

/**
 * Emit route-scoped telemetry to admins and clients subscribed to that route
 */
function emitToRoute(routeId, event, payload) {
    if (routeId) {
        io.to('admin').to(`route:${routeId}`).emit(event, payload);
    } else {
        emitToAuthenticated(event, payload);
    }
}

/**
 * Socket.IO Connection Handler
 */
io.on('connection', (socket) => {
    console.log(`🔌 Client connected: ${socket.id}`);

    /**
     * Authenticate socket connection
     */
    socket.on('authenticate', async (data) => {
        try {
            const { token } = data;

            if (!token) {
                socket.emit('auth-error', { message: 'No token provided' });
                return;
            }

            const user = authService.verifyToken(token);

            // Store connection info
            activeConnections.set(socket.id, {
                userId: user.id,
                role: user.role,
                socketId: socket.id
            });

            // Join user-specific room for notifications
            socket.join(`user-${user.id}`);

            // Join role & route-scoped rooms (D6)
            let userRouteId = null;
            let userBusId = null;
            if (user.role === 'admin') {
                socket.join('admin');
            } else if (user.role === 'driver') {
                const driverBus = db.queryOne('SELECT id, route_id FROM buses WHERE driver_id = ?', [user.id]);
                if (driverBus?.route_id) {
                    userRouteId = driverBus.route_id;
                    userBusId = driverBus.id;
                    socket.join(`route:${userRouteId}`);
                }
            } else if (user.role === 'student') {
                const studentRoute = db.queryOne(
                    `SELECT s.route_id, b.id as bus_id
                     FROM student_stops ss
                     JOIN stops s ON ss.stop_id = s.id
                     LEFT JOIN buses b ON b.route_id = s.route_id
                     WHERE ss.student_id = ?`,
                    [user.id]
                );
                if (studentRoute?.route_id) {
                    userRouteId = studentRoute.route_id;
                    userBusId = studentRoute.bus_id || null;
                    socket.join(`route:${userRouteId}`);
                }
            }

            socket.emit('authenticated', {
                userId: user.id,
                role: user.role,
                routeId: userRouteId
            });

            console.log(`✅ User authenticated: ${user.username} (${user.role})`);

            // If student or admin, immediately push last known locations (scoped for students)
            if (user.role === 'admin') {
                const locations = await cacheService.getAllBusLocations();
                locations.forEach(loc => {
                    socket.emit('receive-location', loc);
                });
            } else if (user.role === 'student' && userBusId) {
                const locations = await cacheService.getAllBusLocations();
                locations
                    .filter(loc => String(loc.busId) === String(userBusId))
                    .forEach(loc => {
                        socket.emit('receive-location', loc);
                    });
            }
        } catch (error) {
            socket.emit('auth-error', { message: 'Invalid token' });
        }
    });

    /**
     * Driver sends GPS location
     */
    socket.on('send-location', async (data) => {
        try {
            const connection = activeConnections.get(socket.id);
            if (!connection || connection.role !== 'driver') return;

            const { latitude, longitude, speed } = data;

            // Get driver's bus and active trip
            const bus = db.queryOne(
                `SELECT b.id, b.route_id, t.id as trip_id
                 FROM buses b
                 LEFT JOIN trips t ON b.id = t.bus_id AND t.status = 'active'
                 WHERE b.driver_id = ?`,
                [connection.userId]
            );

            if (!bus || !bus.trip_id) return;

            const gpsCheck = gpsAnomalyService.inspectLocationPing({
                busId: bus.id,
                tripId: bus.trip_id,
                latitude,
                longitude
            });
            if (!gpsCheck.valid) return;

            // Update live location
            db.execute(
                `UPDATE buses SET current_lat = ?, current_lng = ?, last_updated = CURRENT_TIMESTAMP WHERE id = ?`,
                [latitude, longitude, bus.id]
            );

            // Log to history
            db.execute(
                `INSERT INTO trip_history (trip_id, latitude, longitude, speed) VALUES (?, ?, ?, ?)`,
                [bus.trip_id, latitude, longitude, speed || 0]
            );

            // Check automatic stop visit geofencing
            const newlyVisited = stopVerificationService.checkStopVisits(
                bus.trip_id,
                bus.route_id,
                latitude,
                longitude
            );
            if (newlyVisited.length > 0) {
                attendanceTrustService.recordStopArrivalOutcomes(bus.trip_id, bus.route_id, newlyVisited);
                emitToRoute(bus.route_id, 'stops-visited', {
                    busId: bus.id,
                    routeId: bus.route_id,
                    stops: newlyVisited
                });
            }

            // Broadcast updates using shared traffic-aware ETA source
            const { stopsStatus, etaSource } = await attendanceLockService.updateAttendanceLocksWithTraffic(
                bus.trip_id,
                bus.route_id,
                { lat: latitude, lng: longitude }
            );
            
            const payload = { 
                busId: bus.id, 
                latitude, 
                longitude, 
                speed: speed || 0,
                source: 'driver_gps',
                timestamp: new Date().toISOString() 
            };

            crowdLocationService.recordDriverPing(bus.id, {
                latitude,
                longitude,
                routeId: bus.route_id,
                tripId: bus.trip_id
            });

            // Store in Redis Cache for instant load
            cacheService.setBusLocation(bus.id, payload);
            
            emitToRoute(bus.route_id, 'receive-location', payload);
            emitToRoute(bus.route_id, 'eta-update', {
                busId: bus.id,
                routeId: bus.route_id,
                etaSource,
                stops: stopsStatus,
                updatedAt: payload.timestamp
            });

        } catch (error) {
            console.error('Error processing location:', error);
        }
    });

    /**
     * Join a specific room (for targeted broadcasts)
     */
    socket.on('join-room', (data) => {
        if (!activeConnections.get(socket.id)) return;
        const { room } = data || {};
        if (!room || typeof room !== 'string') return;
        socket.join(room);
    });

    /**
     * Leave a room
     */
    socket.on('leave-room', (data) => {
        if (!activeConnections.get(socket.id)) return;
        const { room } = data || {};
        if (!room || typeof room !== 'string') return;
        socket.leave(room);
    });

    /**
     * Heartbeat ping/pong to keep connection alive
     */
    socket.on('ping', () => {
        socket.emit('pong');
    });

    /**
     * Handle batch location upload (offline/throttled GPS points)
     */
    socket.on('send-location-batch', async (data) => {
        try {
            const connection = activeConnections.get(socket.id);
            if (!connection || connection.role !== 'driver') return;

            const { points } = data;
            if (!Array.isArray(points) || points.length === 0) return;

            const bus = db.queryOne(
                `SELECT b.id, b.route_id, t.id as trip_id FROM buses b 
                 LEFT JOIN trips t ON b.id = t.bus_id AND t.status = 'active'
                 WHERE b.driver_id = ?`,
                [connection.userId]
            );

            if (!bus || !bus.trip_id) return;

            console.log(`📦 Batch Processing: ${points.length} points from Driver ${connection.userId}`);

            // Use transaction for efficient batch history insertion
            db.transaction(() => {
                for (const point of points) {
                    db.execute(
                        `INSERT INTO trip_history (trip_id, latitude, longitude, speed, timestamp) VALUES (?, ?, ?, ?, ?)`,
                        [bus.trip_id, point.latitude, point.longitude, point.speed || 0, new Date(point.timestamp).toISOString()]
                    );
                }
            });

            // Update live location with the MOST RECENT point in the batch
            const latest = points[points.length - 1];
            db.execute(
                `UPDATE buses SET current_lat = ?, current_lng = ?, last_updated = ? WHERE id = ?`,
                [latest.latitude, latest.longitude, new Date(latest.timestamp).toISOString(), bus.id]
            );

            // Check automatic stop visit geofencing for latest point
            const newlyVisited = stopVerificationService.checkStopVisits(
                bus.trip_id,
                bus.route_id,
                latest.latitude,
                latest.longitude
            );
            if (newlyVisited.length > 0) {
                attendanceTrustService.recordStopArrivalOutcomes(bus.trip_id, bus.route_id, newlyVisited);
                emitToRoute(bus.route_id, 'stops-visited', {
                    busId: bus.id,
                    routeId: bus.route_id,
                    stops: newlyVisited
                });
            }

            // Broadcast the latest state for live tracking using shared traffic-aware ETA
            const { stopsStatus, etaSource } = await attendanceLockService.updateAttendanceLocksWithTraffic(
                bus.trip_id,
                bus.route_id,
                { lat: latest.latitude, lng: latest.longitude }
            );
            
            const payload = { 
                busId: bus.id, 
                latitude: latest.latitude, 
                longitude: latest.longitude, 
                speed: latest.speed || 0,
                source: 'driver_gps',
                timestamp: new Date(latest.timestamp).toISOString() 
            };

            crowdLocationService.recordDriverPing(bus.id, {
                latitude: latest.latitude,
                longitude: latest.longitude,
                routeId: bus.route_id,
                tripId: bus.trip_id
            });

            // Store in Redis Cache
            cacheService.setBusLocation(bus.id, payload);
            
            emitToRoute(bus.route_id, 'receive-location', payload);
            emitToRoute(bus.route_id, 'eta-update', {
                busId: bus.id,
                routeId: bus.route_id,
                etaSource,
                stops: stopsStatus,
                updatedAt: payload.timestamp
            });

        } catch (error) {
            console.error('Error processing batch location:', error);
        }
    });

    /**
     * Tier 2 Fallback: Crowdsourced Student GPS when Driver GPS is stale
     */
    socket.on('crowd-location', async (data) => {
        try {
            const connection = activeConnections.get(socket.id);
            if (!connection || connection.role !== 'student') return;

            const { latitude, longitude, speed } = data || {};
            const studentStop = db.queryOne(
                `SELECT ss.stop_id, s.route_id, b.id as bus_id, t.id as trip_id
                 FROM student_stops ss
                 JOIN stops s ON ss.stop_id = s.id
                 JOIN buses b ON b.route_id = s.route_id
                 JOIN trips t ON t.bus_id = b.id AND t.status = 'active'
                 WHERE ss.student_id = ?`,
                [connection.userId]
            );
            if (!studentStop) return;

            // Only accept crowdsourced GPS if Driver GPS has gone stale (> 20s)
            if (!crowdLocationService.isDriverStale(studentStop.bus_id)) {
                socket.emit('crowd-location-ack', { accepted: false, reason: 'Driver GPS is active' });
                return;
            }

            const result = crowdLocationService.addCrowdPing(
                studentStop.bus_id,
                connection.userId,
                studentStop.route_id,
                { latitude, longitude, speed }
            );
            if (!result.accepted) {
                socket.emit('crowd-location-ack', { accepted: false, reason: result.reason });
                return;
            }

            const { stopsStatus, etaSource } = await attendanceLockService.updateAttendanceLocksWithTraffic(
                studentStop.trip_id,
                studentStop.route_id,
                { lat: result.latitude, lng: result.longitude }
            );

            cacheService.setBusLocation(studentStop.bus_id, result);
            emitToRoute(studentStop.route_id, 'receive-location', result);
            emitToRoute(studentStop.route_id, 'eta-update', {
                busId: studentStop.bus_id,
                routeId: studentStop.route_id,
                etaSource,
                stops: stopsStatus,
                updatedAt: result.timestamp
            });
            socket.emit('crowd-location-ack', { accepted: true, contributors: result.contributors });
        } catch (error) {
            console.error('Error processing crowd location:', error);
        }
    });

    /**
     * Handle Emergency SOS
     */
    socket.on('emergency-sos', async (data) => {
        try {
            const connection = activeConnections.get(socket.id);

            if (!connection || connection.role !== 'driver') {
                return;
            }

            const { message, location, timestamp } = data;

            console.log(`🚨 EMERGENCY SOS from driver ${connection.userId}: ${message}`);

            // Get driver info
            const driver = db.queryOne(
                `SELECT u.id, u.full_name as name, b.bus_number, b.route_id, r.name as route_name
                 FROM users u
                 JOIN buses b ON b.driver_id = u.id
                 JOIN routes r ON r.id = b.route_id
                 WHERE u.id = ?`,
                [connection.userId]
            );

            if (!driver) {
                return;
            }

            // Create SOS notification in database
            const sosData = {
                driverId: driver.id,
                driverName: driver.name,
                busNumber: driver.bus_number,
                routeName: driver.route_name,
                message: message || 'Emergency assistance required',
                latitude: location.latitude,
                longitude: location.longitude,
                timestamp: new Date(timestamp).toISOString()
            };

            // Broadcast SOS to authenticated users (students, drivers, admins)
            emitToAuthenticated('sos-alert', sosData);

            // Send notifications to all students on this route
            const students = db.queryAll(
                `SELECT DISTINCT u.id
                 FROM users u
                 JOIN student_stops ss ON ss.student_id = u.id
                 JOIN stops s ON s.id = ss.stop_id
                 WHERE s.route_id = ? AND u.role = 'student'`,
                [driver.route_id]
            );

            students.forEach(student => {
                notificationService.createNotification(
                    student.id,
                    'general',
                    'EMERGENCY ALERT',
                    `Driver ${driver.name} (${driver.bus_number}) has sent an emergency SOS: ${sosData.message}`
                );
            });

            // Notify all admins
            const admins = db.queryAll(
                `SELECT id FROM users WHERE role = 'admin'`
            );

            admins.forEach(admin => {
                notificationService.createNotification(
                    admin.id,
                    'general',
                    'DRIVER EMERGENCY SOS',
                    `Driver ${driver.name} (${driver.bus_number}, ${driver.route_name}) sent SOS: ${sosData.message}. Location: ${location.latitude}, ${location.longitude}`
                );
            });

            console.log(`✅ SOS broadcasted to all users`);

        } catch (error) {
            console.error('Error processing SOS:', error);
        }
    });

    /**
     * Handle disconnection
     */
    socket.on('disconnect', () => {
        const connection = activeConnections.get(socket.id);

        if (connection) {
            console.log(`👋 User disconnected: ${connection.userId} (${connection.role})`);
            activeConnections.delete(socket.id);
        } else {
            console.log(`🔌 Client disconnected: ${socket.id}`);
        }

        emitToAuthenticated('user-disconnected', socket.id);
    });
});

// Start server
const PORT = process.env.PORT || 5000;

server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
        console.error(`\n❌ Port ${PORT} is already in use!`);
        console.error(`   Run this to fix it: Get-Process -Name "node" | Stop-Process -Force`);
        console.error(`   Then restart the server.\n`);
        process.exit(1);
    } else {
        throw err;
    }
});

server.listen(PORT, () => {
    console.log('\n🚀 ========================================');
    console.log(`   College Bus Tracker Backend`);
    console.log('   ========================================');
    console.log(`   🌐 Server running on port ${PORT}`);
    console.log(`   📡 WebSocket enabled`);
    console.log(`   🗄️  Database connected`);
    console.log(`   🔐 JWT authentication enabled`);
    
    // Initialize Redis
    cacheService.connect();
    
    console.log('   ========================================\n');
});

// Graceful shutdown
process.on('SIGINT', () => {
    console.log('\n🛑 Shutting down gracefully...');
    db.close();
    server.close(() => {
        console.log('✅ Server closed');
        process.exit(0);
    });
});

module.exports = { app, server, io };
