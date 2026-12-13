/**
 * ============================================================================
 * SMART NETWORK-AWARE LOADING MANAGER
 * Tracks real asset progress (0-100%), adapts to slow networks via Network
 * Information API, handles offline/reconnection, and retries failed requests.
 * ============================================================================
 */
class WinterLoadingManager {
    constructor() {
        this.screenEl = document.getElementById('loading-screen');
        this.statusEl = document.getElementById('loader-status-text');
        this.percentEl = document.getElementById('loader-percent');
        this.barEl = document.getElementById('loader-progress-bar');
        this.bannerEl = document.getElementById('loader-network-banner');
        this.actionsEl = document.getElementById('loader-actions');
        this.retryBtn = document.getElementById('loader-retry-btn');
        this.fallbackBtn = document.getElementById('loader-fallback-btn');

        this.tasks = new Map();
        this.retryQueue = [];
        this.finished = false;
        this.readyCallbacks = [];
        this.startTime = performance.now();

        this.manager = new THREE.LoadingManager();
        this._initNetworkListeners();
        this._initSlowTimer();
    }

    registerTask(key, label, weight = 10) {
        this.tasks.set(key, {
            key,
            label,
            weight,
            progress: 0,
            done: false,
            failed: false
        });
        this._renderProgress();
    }

    updateTask(key, progress, customLabel = null) {
        const t = this.tasks.get(key);
        if (!t || t.done) return;
        t.progress = Math.max(t.progress, Math.min(1, progress));
        if (customLabel) t.label = customLabel;
        this._renderProgress();
    }

    completeTask(key) {
        const t = this.tasks.get(key);
        if (!t) return;
        t.progress = 1;
        t.done = true;
        t.failed = false;
        this._renderProgress();
        this._checkAllDone();
    }

    failTask(key, message, retryFn) {
        const t = this.tasks.get(key);
        if (!t) return;
        t.failed = true;
        this._showBanner('error', message || `Failed to load ${key}.`);
        if (retryFn) {
            this.retryQueue.push({ key, retryFn });
        }
        if (this.actionsEl) {
            this.actionsEl.classList.remove('hidden');
        }
    }

    _getConnectionInfo() {
        const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
        if (!conn) return { supported: false, effectiveType: '4g', saveData: false };
        return {
            supported: true,
            effectiveType: conn.effectiveType || '4g',
            saveData: Boolean(conn.saveData),
            downlink: conn.downlink || 10
        };
    }

    isSlowConnection() {
        const info = this._getConnectionInfo();
        return info.saveData || info.effectiveType === 'slow-2g' || info.effectiveType === '2g';
    }

    _initNetworkListeners() {
        const info = this._getConnectionInfo();
        if (this.isSlowConnection()) {
            this._showBanner('warn', 'Your connection is slow. Please wait while we prepare your winter adventure.');
        } else if (!navigator.onLine) {
            this._showBanner('warn', 'Connection lost. Trying to reconnect...');
        }

        window.addEventListener('offline', () => {
            if (this.finished) return;
            this._showBanner('warn', 'Connection lost. Trying to reconnect...');
        });

        window.addEventListener('online', () => {
            if (this.finished) return;
            this._hideBanner();
            this._retryPending();
        });

        if (info.supported && typeof (navigator.connection?.addEventListener) === 'function') {
            navigator.connection.addEventListener('change', () => {
                if (!this.finished && this.isSlowConnection()) {
                    this._showBanner('warn', 'Your connection is slow. Please wait while we prepare your winter adventure.');
                }
            });
        }

        this.retryBtn?.addEventListener('click', () => {
            this._hideBanner();
            this.actionsEl?.classList.add('hidden');
            this._retryPending();
        });

        this.fallbackBtn?.addEventListener('click', () => {
            // Allow offline/fallback play by completing remaining fallback-safe tasks
            for (const [key, t] of this.tasks.entries()) {
                if (!t.done) {
                    t.progress = 1;
                    t.done = true;
                }
            }
            this.retryQueue.length = 0;
            this._hideBanner();
            this.actionsEl?.classList.add('hidden');
            this._renderProgress();
            this._checkAllDone();
        });
    }

    _initSlowTimer() {
        setTimeout(() => {
            if (!this.finished && navigator.onLine) {
                this._showBanner('warn', 'Your connection is slow. Please wait while we prepare your winter adventure.');
            }
        }, 4000);
    }

    _showBanner(type, text) {
        if (!this.bannerEl) return;
        this.bannerEl.textContent = text;
        this.bannerEl.classList.remove('hidden', 'bg-amber-500/15', 'border-amber-300/35', 'text-amber-200', 'bg-rose-500/20', 'border-rose-400/40', 'text-rose-200');
        if (type === 'error') {
            this.bannerEl.classList.add('bg-rose-500/20', 'border-rose-400/40', 'text-rose-200');
        } else {
            this.bannerEl.classList.add('bg-amber-500/15', 'border-amber-300/35', 'text-amber-200');
        }
    }

    _hideBanner() {
        this.bannerEl?.classList.add('hidden');
    }

    _retryPending() {
        const pending = this.retryQueue.splice(0, this.retryQueue.length);
        pending.forEach(item => item.retryFn());
    }

    loadAssetWithRetry({ key, url, loader, estimatedBytes = 500000, maxRetries = 2, allowFallback = true, onSuccess, onFallback }) {
        let attempts = 0;

        const attemptLoad = () => {
            if (!navigator.onLine) {
                this._showBanner('warn', 'Connection lost. Trying to reconnect...');
                if (allowFallback) {
                    if (onFallback) onFallback();
                    this.completeTask(key);
                } else {
                    this.failTask(key, 'Connection lost while loading essential asset.', attemptLoad);
                }
                return;
            }

            loader.load(
                url,
                (result) => {
                    if (onSuccess) onSuccess(result);
                    this.completeTask(key);
                },
                (xhr) => {
                    if (xhr && xhr.total > 0) {
                        this.updateTask(key, xhr.loaded / xhr.total);
                    } else if (xhr && xhr.loaded > 0) {
                        this.updateTask(key, Math.min(0.95, xhr.loaded / estimatedBytes));
                    }
                },
                (err) => {
                    attempts++;
                    if (attempts <= maxRetries && navigator.onLine) {
                        const delay = attempts * 1000;
                        setTimeout(attemptLoad, delay);
                        return;
                    }
                    if (allowFallback) {
                        if (onFallback) onFallback(err);
                        this.completeTask(key);
                    } else {
                        this.failTask(key, `Could not load ${url}. Check your connection and retry.`, attemptLoad);
                    }
                }
            );
        };

        attemptLoad();
    }

    _renderProgress() {
        let totalWeight = 0;
        let weightedSum = 0;
        let activeLabel = 'Almost ready';

        for (const t of this.tasks.values()) {
            totalWeight += t.weight;
            weightedSum += t.weight * t.progress;
            if (!t.done && activeLabel === 'Almost ready') {
                activeLabel = t.label;
            }
        }

        const pct = totalWeight > 0 ? Math.min(100, Math.round((weightedSum / totalWeight) * 100)) : 0;
        if (this.percentEl) this.percentEl.textContent = `${pct}%`;
        if (this.barEl) this.barEl.style.width = `${pct}%`;
        if (this.statusEl && !this.finished) {
            this.statusEl.textContent = pct >= 96 ? 'Almost ready' : activeLabel;
        }
    }

    onReady(cb) {
        if (this.finished) {
            cb();
        } else {
            this.readyCallbacks.push(cb);
        }
    }

    _checkAllDone() {
        if (this.finished) return;
        for (const t of this.tasks.values()) {
            if (!t.done) return;
        }

        this.finished = true;
        if (this.percentEl) this.percentEl.textContent = '100%';
        if (this.barEl) this.barEl.style.width = '100%';
        if (this.statusEl) {
            this.statusEl.classList.remove('loading-dots');
            this.statusEl.textContent = 'WINTER WORLD READY!';
        }
        this._hideBanner();
        this.actionsEl?.classList.add('hidden');

        setTimeout(() => {
            this.screenEl?.classList.add('loader-hidden');
            const cbs = this.readyCallbacks.splice(0, this.readyCallbacks.length);
            cbs.forEach(cb => cb());
        }, 360);
    }
}

window.winterLoader = new WinterLoadingManager();
