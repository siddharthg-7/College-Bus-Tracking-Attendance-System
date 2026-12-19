/**
 * Authentication Routes
 * Handles login, logout, and user info
 */

const express = require('express');
const router = express.Router();
const authService = require('../services/auth.service');
const { authenticate } = require('../middleware/auth.middleware');

// In-memory login rate limiter (5 attempts per 15 minutes per IP + username)
const loginAttempts = new Map();
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const MAX_LOGIN_ATTEMPTS = 5;

function checkLoginRateLimit(req, res, next) {
    const key = `${req.ip || 'unknown'}:${(req.body?.username || '').toLowerCase()}`;
    const now = Date.now();
    const record = loginAttempts.get(key);

    if (record && now - record.windowStart < LOGIN_WINDOW_MS) {
        if (record.count >= MAX_LOGIN_ATTEMPTS) {
            const retryAfterSec = Math.ceil((LOGIN_WINDOW_MS - (now - record.windowStart)) / 1000);
            res.setHeader('Retry-After', String(retryAfterSec));
            return res.status(429).json({
                success: false,
                message: 'Too many login attempts. Please try again later.'
            });
        }
        record.count += 1;
    } else {
        loginAttempts.set(key, { count: 1, windowStart: now });
    }
    req._rateLimitKey = key;
    next();
}

/**
 * POST /api/auth/login
 * User login
 */
router.post('/login', checkLoginRateLimit, async (req, res, next) => {
    try {
        const { username, password } = req.body;

        if (!username || !password) {
            return res.status(400).json({
                success: false,
                message: 'Username and password are required'
            });
        }

        const result = await authService.login(username, password);
        if (req._rateLimitKey) {
            loginAttempts.delete(req._rateLimitKey);
        }

        res.json({
            success: true,
            data: result
        });
    } catch (error) {
        if (error.message === 'User not found' || error.message === 'Invalid password') {
            return res.status(401).json({
                success: false,
                message: error.message
            });
        }
        next(error);
    }
});

/**
 * GET /api/auth/me
 * Get current user info
 */
router.get('/me', authenticate, (req, res) => {
    res.json({
        success: true,
        data: req.user
    });
});

/**
 * POST /api/auth/logout
 * User logout (client-side token removal)
 */
router.post('/logout', authenticate, (req, res) => {
    // JWT is stateless, so logout is handled client-side
    res.json({
        success: true,
        message: 'Logged out successfully'
    });
});

/**
 * POST /api/auth/change-password
 * Change password for authenticated user
 */
router.post('/change-password', authenticate, async (req, res, next) => {
    try {
        const { currentPassword, newPassword } = req.body || {};
        if (!currentPassword || !newPassword) {
            return res.status(400).json({
                success: false,
                message: 'Current password and new password are required'
            });
        }

        await authService.changePassword(req.user.id, currentPassword, newPassword);
        res.json({
            success: true,
            message: 'Password updated successfully'
        });
    } catch (error) {
        if (
            error.message === 'Current password is incorrect' ||
            error.message === 'New password must be at least 6 characters'
        ) {
            return res.status(400).json({ success: false, message: error.message });
        }
        next(error);
    }
});

module.exports = router;
