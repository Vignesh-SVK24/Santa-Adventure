const config = require('../config/env');

class AppError extends Error {
    constructor(statusCode, code, message, details = null) {
        super(message);
        this.statusCode = statusCode;
        this.code = code;
        this.details = details;
    }
}

function notFoundHandler(req, res) {
    res.status(404).json({
        ok: false,
        error: {
            code: 'NOT_FOUND',
            message: `Endpoint ${req.method} ${req.originalUrl} not found`
        }
    });
}

function errorHandler(err, req, res, _next) {
    const statusCode = err.statusCode || 500;
    const code = err.code || 'INTERNAL_SERVER_ERROR';
    const message = statusCode >= 500 && config.nodeEnv === 'production'
        ? 'An unexpected server error occurred'
        : (err.message || 'An unexpected error occurred');

    if (statusCode >= 500 && config.nodeEnv !== 'test') {
        console.error(`[ERROR] ${req.method} ${req.originalUrl}:`, err);
    }

    res.status(statusCode).json({
        ok: false,
        error: {
            code,
            message,
            ...(err.details ? { details: err.details } : {})
        }
    });
}

module.exports = {
    AppError,
    notFoundHandler,
    errorHandler
};
