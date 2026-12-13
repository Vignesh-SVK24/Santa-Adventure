/**
 * ============================================================================
 * PRODUCTION & LOCAL API CONFIGURATION
 * Set PRODUCTION_API_URL to your deployed Render backend URL before publishing.
 * ============================================================================
 */
(function () {
    const PRODUCTION_API_URL = ''; // e.g. 'https://santa-adventure-api.onrender.com/api'
    const isLocal = window.location.hostname === 'localhost' ||
        window.location.hostname === '127.0.0.1' ||
        window.location.protocol === 'file:';

    if (!window.SANTA_API_URL) {
        window.SANTA_API_URL = isLocal
            ? 'http://localhost:3001/api'
            : (PRODUCTION_API_URL || '/api');
    }
})();
