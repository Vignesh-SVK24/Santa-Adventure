/**
 * ============================================================================
 * FRONTEND AUTHENTICATION & ACCOUNT STATE CONTROLLER
 * Supports Guest Play, Email/Password Login & Registration, Password Reset,
 * Session Persistence, and Backend Unavailable Fallback.
 * ============================================================================
 */
(function () {
    const api = window.santaApi;
    if (!api) return;

    const authState = {
        user: null,
        profile: null,
        statistics: null,
        mode: 'login' // 'login' | 'register' | 'reset'
    };

    const statusBadge = document.getElementById('backend-status-badge');
    const statusDot = document.getElementById('backend-status-dot');
    const statusText = document.getElementById('backend-status-text');

    const accountBtn = document.getElementById('open-account-btn');
    const accountBtnLabel = document.getElementById('account-btn-label');
    const authModal = document.getElementById('auth-modal');
    const closeAuthBtn = document.getElementById('close-auth-btn');

    const authLoggedOutView = document.getElementById('auth-logged-out');
    const authLoggedInView = document.getElementById('auth-logged-in');
    const authForm = document.getElementById('auth-form');
    const authTitle = document.getElementById('auth-modal-title');
    const authEmail = document.getElementById('auth-email');
    const authPasswordWrap = document.getElementById('auth-password-wrap');
    const authPassword = document.getElementById('auth-password');
    const authUsernameWrap = document.getElementById('auth-username-wrap');
    const authUsername = document.getElementById('auth-username');
    const authSubmitBtn = document.getElementById('auth-submit-btn');
    const authErrorBox = document.getElementById('auth-error-box');
    const authSuccessBox = document.getElementById('auth-success-box');

    const tabLogin = document.getElementById('auth-tab-login');
    const tabRegister = document.getElementById('auth-tab-register');
    const forgotLink = document.getElementById('auth-forgot-btn');

    const profileDisplay = document.getElementById('account-display-name');
    const profileEmail = document.getElementById('account-email');
    const profileGames = document.getElementById('account-total-games');
    const profileBest = document.getElementById('account-best-score');
    const logoutBtn = document.getElementById('auth-logout-btn');

    function updateConnectionBadge(status) {
        if (!statusBadge) return;
        if (status === 'online') {
            statusDot.className = 'w-2 h-2 rounded-full bg-emerald-400';
            statusText.textContent = 'ONLINE';
        } else if (status === 'offline') {
            statusDot.className = 'w-2 h-2 rounded-full bg-amber-400';
            statusText.textContent = 'GUEST / LOCAL';
        } else {
            statusDot.className = 'w-2 h-2 rounded-full bg-sky-400 animate-pulse';
            statusText.textContent = 'CONNECTING';
        }
    }

    api.onStatusChange(updateConnectionBadge);

    function showAuthError(msg) {
        authErrorBox.textContent = msg;
        authErrorBox.classList.remove('hidden');
        authSuccessBox.classList.add('hidden');
    }

    function showAuthSuccess(msg) {
        authSuccessBox.textContent = msg;
        authSuccessBox.classList.remove('hidden');
        authErrorBox.classList.add('hidden');
    }

    function clearAuthMessages() {
        authErrorBox.classList.add('hidden');
        authSuccessBox.classList.add('hidden');
    }

    function setAuthMode(mode) {
        authState.mode = mode;
        clearAuthMessages();
        tabLogin.classList.toggle('bg-white/15', mode === 'login');
        tabRegister.classList.toggle('bg-white/15', mode === 'register');

        authUsernameWrap.classList.toggle('hidden', mode !== 'register');
        authPasswordWrap.classList.toggle('hidden', mode === 'reset');
        authPassword.required = mode !== 'reset';

        if (mode === 'login') {
            authTitle.textContent = 'Player Sign In';
            authSubmitBtn.textContent = 'SIGN IN';
        } else if (mode === 'register') {
            authTitle.textContent = 'Create Account';
            authSubmitBtn.textContent = 'CREATE ACCOUNT';
        } else {
            authTitle.textContent = 'Reset Password';
            authSubmitBtn.textContent = 'SEND RESET EMAIL';
        }
    }

    function syncAccountUI() {
        if (authState.user) {
            const name = authState.profile?.display_name || authState.profile?.username || authState.user.email.split('@')[0];
            accountBtnLabel.textContent = name;
            authLoggedOutView.classList.add('hidden');
            authLoggedInView.classList.remove('hidden');
            profileDisplay.textContent = name;
            profileEmail.textContent = authState.user.email;
            profileGames.textContent = (authState.statistics?.total_games ?? 0).toLocaleString();
            profileBest.textContent = (authState.statistics?.best_score ?? 0).toLocaleString();
        } else {
            accountBtnLabel.textContent = 'GUEST';
            authLoggedOutView.classList.remove('hidden');
            authLoggedInView.classList.add('hidden');
        }
        window.dispatchEvent(new CustomEvent('santa-auth-updated', { detail: authState }));
    }

    async function restoreSession() {
        const online = await api.checkHealth();
        if (!online) {
            updateConnectionBadge('offline');
            syncAccountUI();
            return;
        }
        const token = api.getToken();
        if (!token) {
            syncAccountUI();
            return;
        }
        try {
            const data = await api.getMe();
            authState.user = data.user;
            authState.profile = data.profile;
            authState.statistics = data.statistics;
        } catch (err) {
            if (err.status === 401) {
                api.setToken(null);
            }
        }
        syncAccountUI();
    }

    accountBtn.addEventListener('click', () => {
        clearAuthMessages();
        authModal.classList.remove('hidden');
    });

    closeAuthBtn.addEventListener('click', () => {
        authModal.classList.add('hidden');
    });

    tabLogin.addEventListener('click', () => setAuthMode('login'));
    tabRegister.addEventListener('click', () => setAuthMode('register'));
    forgotLink.addEventListener('click', () => setAuthMode('reset'));

    authForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        clearAuthMessages();
        const email = authEmail.value.trim();
        const password = authPassword.value;
        const username = authUsername.value.trim();

        authSubmitBtn.disabled = true;
        const prevText = authSubmitBtn.textContent;
        authSubmitBtn.textContent = 'PLEASE WAIT...';

        try {
            if (authState.mode === 'reset') {
                await api.resetPassword(email);
                showAuthSuccess('If an account exists for that email, a reset link has been sent.');
            } else if (authState.mode === 'register') {
                const res = await api.register({
                    email,
                    password,
                    ...(username ? { username, displayName: username } : {})
                });
                if (res.requiresEmailConfirmation) {
                    showAuthSuccess('Account created! Please check your email to confirm before signing in.');
                } else {
                    api.setToken(res.accessToken);
                    authState.user = res.user;
                    authState.profile = res.profile;
                    authState.statistics = { total_games: 0, best_score: 0 };
                    syncAccountUI();
                    authModal.classList.add('hidden');
                }
            } else {
                const res = await api.login({ email, password });
                api.setToken(res.accessToken);
                authState.user = res.user;
                authState.profile = res.profile;
                authState.statistics = res.statistics;
                syncAccountUI();
                authModal.classList.add('hidden');
            }
        } catch (err) {
            const isOffline = err.name === 'AbortError' || err instanceof TypeError;
            showAuthError(isOffline ? 'Backend server is currently unavailable. You can continue playing as Guest!' : err.message);
        } finally {
            authSubmitBtn.disabled = false;
            authSubmitBtn.textContent = prevText;
        }
    });

    logoutBtn.addEventListener('click', async () => {
        try {
            await api.logout();
        } catch (e) {}
        api.setToken(null);
        authState.user = null;
        authState.profile = null;
        authState.statistics = null;
        syncAccountUI();
        authModal.classList.add('hidden');
    });

    window.santaAuth = {
        getState: () => authState,
        refresh: restoreSession
    };

    setAuthMode('login');
    restoreSession();
})();
