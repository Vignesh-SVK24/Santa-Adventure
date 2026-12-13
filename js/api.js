/**
 * ============================================================================
 * FRONTEND API CLIENT, CONNECTION STATUS, RETRY & OFFLINE FALLBACK
 * Never exposes any server secrets or service-role keys.
 * ============================================================================
 */
class SantaApiClient {
    constructor() {
        // Default to local backend when running on localhost, or configured window.SANTA_API_URL
        const isLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1' || window.location.protocol === 'file:';
        this.baseUrl = window.SANTA_API_URL || (isLocal ? 'http://localhost:3001/api' : '/api');
        this.tokenKey = 'santa_auth_token_v1';
        this.pendingRunsKey = 'santa_pending_sync_runs_v1';
        this.status = 'checking'; // 'online' | 'offline' | 'checking'
        this.statusListeners = [];
    }

    getToken() {
        try {
            return localStorage.getItem(this.tokenKey);
        } catch (e) {
            return null;
        }
    }

    setToken(token) {
        try {
            if (token) localStorage.setItem(this.tokenKey, token);
            else localStorage.removeItem(this.tokenKey);
        } catch (e) {}
    }

    onStatusChange(cb) {
        this.statusListeners.push(cb);
    }

    _setStatus(newStatus) {
        if (this.status === newStatus) return;
        this.status = newStatus;
        this.statusListeners.forEach(cb => cb(newStatus));
    }

    async request(path, { method = 'GET', body = null, timeoutMs = 4500, retries = 1 } = {}) {
        const headers = { 'Content-Type': 'application/json' };
        const token = this.getToken();
        if (token) {
            headers['Authorization'] = `Bearer ${token}`;
        }

        let lastError = null;
        for (let attempt = 0; attempt <= retries; attempt++) {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), timeoutMs);
            try {
                const res = await fetch(`${this.baseUrl}${path}`, {
                    method,
                    headers,
                    body: body ? JSON.stringify(body) : undefined,
                    signal: controller.signal
                });
                clearTimeout(timer);
                this._setStatus('online');

                const json = await res.json().catch(() => ({ ok: false, error: { message: 'Invalid server response' } }));
                if (!res.ok || !json.ok) {
                    const err = new Error(json?.error?.message || `Request failed (${res.status})`);
                    err.status = res.status;
                    err.code = json?.error?.code || 'API_ERROR';
                    throw err;
                }
                return json.data;
            } catch (err) {
                clearTimeout(timer);
                lastError = err;
                const isNetwork = err.name === 'AbortError' || err instanceof TypeError;
                if (!isNetwork) throw err; // Don't retry 4xx/5xx logic errors
                if (attempt < retries) {
                    await new Promise(r => setTimeout(r, 350));
                }
            }
        }
        this._setStatus('offline');
        throw lastError;
    }

    async checkHealth() {
        try {
            await this.request('/health', { timeoutMs: 2500, retries: 0 });
            return true;
        } catch (e) {
            return false;
        }
    }

    // Auth Endpoints
    register(payload) {
        return this.request('/auth/register', { method: 'POST', body: payload, retries: 0 });
    }

    login(payload) {
        return this.request('/auth/login', { method: 'POST', body: payload, retries: 0 });
    }

    resetPassword(email) {
        return this.request('/auth/reset-password', { method: 'POST', body: { email }, retries: 0 });
    }

    getMe() {
        return this.request('/auth/me', { retries: 1 });
    }

    logout() {
        return this.request('/auth/logout', { method: 'POST', retries: 0 });
    }

    // Game Session Endpoints
    startGameSession() {
        return this.request('/game/session/start', {
            method: 'POST',
            body: { clientVersion: '2.0.0' },
            timeoutMs: 2500,
            retries: 0
        });
    }

    finishGameSession(payload) {
        return this.request('/game/session/finish', {
            method: 'POST',
            body: payload,
            timeoutMs: 4000,
            retries: 1
        });
    }

    // Player Profile, Costumes, Achievements & History
    getProfile() {
        return this.request('/player/profile', { retries: 1 });
    }

    updateProfile(payload) {
        return this.request('/player/profile', { method: 'PATCH', body: payload, retries: 0 });
    }

    selectCostume(costumeId) {
        return this.request('/player/costume', { method: 'PATCH', body: { costumeId }, retries: 0 });
    }

    getAchievements() {
        return this.request('/player/achievements', { retries: 1 });
    }

    getGameHistory({ page = 1, limit = 10, status = 'all' } = {}) {
        return this.request(`/game/history?page=${page}&limit=${limit}&status=${encodeURIComponent(status)}`, { retries: 1 });
    }

    // Daily Challenges
    getDailyChallenges() {
        return this.request('/challenges/daily', { retries: 1 });
    }

    claimDailyChallenge(id) {
        return this.request(`/challenges/daily/${encodeURIComponent(id)}/claim`, { method: 'POST', retries: 0 });
    }

    // Leaderboards
    getLeaderboard({ scope = 'global', page = 1, limit = 15, search = '' } = {}) {
        const q = new URLSearchParams({ page: String(page), limit: String(limit), search });
        return this.request(`/leaderboard/${encodeURIComponent(scope)}?${q.toString()}`, { retries: 1 });
    }

    getGlobalLeaderboard(limit = 10) {
        return this.request(`/leaderboard/global?limit=${limit}`, { retries: 1 });
    }

    getDailyLeaderboard(limit = 10) {
        return this.request(`/leaderboard/daily?limit=${limit}`, { retries: 1 });
    }

    // Offline Pending Run Queue (prevents losing local progress if sync fails)
    queueFailedRun(runSummary) {
        try {
            const list = JSON.parse(localStorage.getItem(this.pendingRunsKey) || '[]');
            list.push({ ...runSummary, queuedAt: Date.now() });
            localStorage.setItem(this.pendingRunsKey, JSON.stringify(list.slice(-10)));
        } catch (e) {}
    }

    getPendingRunsCount() {
        try {
            const list = JSON.parse(localStorage.getItem(this.pendingRunsKey) || '[]');
            return Array.isArray(list) ? list.length : 0;
        } catch (e) {
            return 0;
        }
    }
}

window.santaApi = new SantaApiClient();

// Lightweight frontend error monitoring (throttled, never sends tokens or secrets)
(function () {
    let lastReportAt = 0;
    function reportClientError(message, source = 'window', line = 0) {
        const now = Date.now();
        if (now - lastReportAt < 10000) return;
        lastReportAt = now;
        if (window.santaApi.status === 'offline') return;
        fetch(`${window.santaApi.baseUrl}/diagnostics/client-error`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                message: String(message || 'Unknown error').slice(0, 300),
                source: String(source || 'unknown').slice(0, 150),
                line: Number(line) || 0
            })
        }).catch(() => {});
    }

    window.addEventListener('error', (e) => {
        reportClientError(e.message, e.filename, e.lineno);
    });
    window.addEventListener('unhandledrejection', (e) => {
        reportClientError(e.reason?.message || String(e.reason || 'Unhandled rejection'), 'promise', 0);
    });
})();
