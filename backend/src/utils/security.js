const crypto = require('crypto');
const config = require('../config/env');

/**
 * Generates a cryptographically random session identifier and signed HMAC token.
 * Only the SHA-256 hash of the token is stored in the database.
 */
function createSessionCredentials(sessionId, playerId) {
    const nonce = crypto.randomBytes(24).toString('hex');
    const payload = `${sessionId}.${playerId || 'guest'}.${nonce}`;
    const signature = crypto
        .createHmac('sha256', config.gameSessionSecret)
        .update(payload)
        .digest('hex');

    const token = `${payload}.${signature}`;
    const tokenHash = hashToken(token);
    return { token, tokenHash };
}

function hashToken(token) {
    return crypto.createHash('sha256').update(String(token)).digest('hex');
}

function verifySessionToken(token, expectedHash) {
    if (!token || !expectedHash || typeof token !== 'string') return false;
    const parts = token.split('.');
    if (parts.length !== 4) return false;

    const payload = `${parts[0]}.${parts[1]}.${parts[2]}`;
    const expectedSig = crypto
        .createHmac('sha256', config.gameSessionSecret)
        .update(payload)
        .digest('hex');

    const sigBuf = Buffer.from(parts[3], 'utf8');
    const expBuf = Buffer.from(expectedSig, 'utf8');
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
        return false;
    }

    const computedHash = Buffer.from(hashToken(token), 'utf8');
    const storedHash = Buffer.from(expectedHash, 'utf8');
    return computedHash.length === storedHash.length && crypto.timingSafeEqual(computedHash, storedHash);
}

/**
 * Strips control characters and trims strings safely.
 */
function sanitizeString(value, maxLength = 64) {
    if (typeof value !== 'string') return '';
    return value.replace(/[\u0000-\u001F\u007F<>]/g, '').trim().slice(0, maxLength);
}

/**
 * Structured security audit logger for suspicious activity.
 */
function logSecurityEvent(eventType, details = {}) {
    const entry = {
        timestamp: new Date().toISOString(),
        level: 'SECURITY_WARN',
        event: eventType,
        ...details
    };
    if (config.nodeEnv !== 'test') {
        console.warn(JSON.stringify(entry));
    }
}

module.exports = {
    createSessionCredentials,
    hashToken,
    verifySessionToken,
    sanitizeString,
    logSecurityEvent
};
