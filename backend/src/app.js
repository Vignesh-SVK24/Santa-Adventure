const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const compression = require('compression');
const config = require('./config/env');
const { generalLimiter } = require('./middleware/rateLimit');
const { notFoundHandler, errorHandler, AppError } = require('./middleware/errorHandler');
const apiRoutes = require('./routes');

function createApp({ disableRateLimit = false } = {}) {
    const app = express();

    // Trust Render / reverse-proxy headers for accurate rate-limit IPs
    app.set('trust proxy', 1);

    // Response compression for faster API payloads
    app.use(compression());

    // Security headers
    app.use(helmet({
        crossOriginResourcePolicy: { policy: 'cross-origin' }
    }));

    // Strict CORS allowlisting
    app.use(cors({
        origin(origin, callback) {
            // Allow same-origin / curl / server-to-server requests with no Origin header
            if (!origin) return callback(null, true);
            if (config.corsOrigins.includes(origin)) {
                return callback(null, true);
            }
            return callback(new AppError(403, 'CORS_BLOCKED', 'Origin not allowed by CORS policy'));
        },
        credentials: false,
        methods: ['GET', 'POST', 'PATCH', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization']
    }));

    // Request body size limits (256kb to allow validated 150kb base64 avatars)
    app.use(express.json({ limit: '256kb' }));
    app.use(express.urlencoded({ extended: false, limit: '256kb' }));

    if (!disableRateLimit) {
        app.use('/api', generalLimiter);
    }

    app.use('/api', apiRoutes);

    app.use(notFoundHandler);
    app.use(errorHandler);

    return app;
}

module.exports = createApp;
