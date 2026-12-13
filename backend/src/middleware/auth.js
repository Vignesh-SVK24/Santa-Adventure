const store = require('../db/store');
const { logSecurityEvent } = require('../utils/security');

function extractBearerToken(req) {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return null;
    }
    return authHeader.slice(7).trim();
}

async function optionalAuth(req, _res, next) {
    const token = extractBearerToken(req);
    if (!token) {
        req.user = null;
        return next();
    }
    try {
        const user = await store.verifyAccessToken(token);
        if (user) {
            const profile = await store.getProfile(user.id).catch(() => null);
            if (profile && profile.is_suspended) {
                req.user = null;
            } else {
                req.user = user;
                req.profile = profile;
                req.accessToken = token;
            }
        } else {
            req.user = null;
        }
    } catch (err) {
        req.user = null;
    }
    next();
}

async function requireAuth(req, res, next) {
    const token = extractBearerToken(req);
    if (!token) {
        return res.status(401).json({
            ok: false,
            error: { code: 'UNAUTHORIZED', message: 'Authentication required' }
        });
    }
    try {
        const user = await store.verifyAccessToken(token);
        if (!user) {
            logSecurityEvent('INVALID_BEARER_TOKEN', { ip: req.ip, path: req.originalUrl });
            return res.status(401).json({
                ok: false,
                error: { code: 'INVALID_TOKEN', message: 'Session is invalid or expired' }
            });
        }
        const profile = await store.getProfile(user.id).catch(() => null);
        if (profile && profile.is_suspended) {
            return res.status(403).json({
                ok: false,
                error: {
                    code: 'ACCOUNT_SUSPENDED',
                    message: profile.suspended_reason || 'Account has been suspended by an administrator'
                }
            });
        }
        req.user = user;
        req.profile = profile;
        req.accessToken = token;
        next();
    } catch (err) {
        next(err);
    }
}

async function requireAdmin(req, res, next) {
    if (!req.user || !req.profile || req.profile.role !== 'admin') {
        logSecurityEvent('UNAUTHORIZED_ADMIN_ACCESS', {
            ip: req.ip,
            path: req.originalUrl,
            userId: req.user?.id || 'anonymous'
        });
        return res.status(403).json({
            ok: false,
            error: { code: 'ADMIN_REQUIRED', message: 'Administrator privileges required' }
        });
    }
    next();
}

module.exports = {
    optionalAuth,
    requireAuth,
    requireAdmin
};
