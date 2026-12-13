/**
 * ============================================================================
 * PROTECTED ADMIN DASHBOARD CONTROLLER
 * All authorization is enforced server-side via /api/admin/* endpoints.
 * ============================================================================
 */
(function () {
    const api = window.santaApi;
    if (!api) return;

    const loginSection = document.getElementById('admin-login-section');
    const loginForm = document.getElementById('admin-login-form');
    const loginError = document.getElementById('admin-login-error');
    const workspace = document.getElementById('admin-workspace');
    const contentEl = document.getElementById('admin-content');
    const logoutBtn = document.getElementById('admin-logout-btn');
    const tabBtns = document.querySelectorAll('[data-admin-tab]');

    let activeTab = 'overview';
    let playerSearch = '';
    let scoreFilter = 'all';

    function esc(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    async function verifyAdminSession() {
        if (!api.getToken()) {
            showLogin();
            return;
        }
        try {
            await api.request('/admin/overview', { retries: 0 });
            loginSection.classList.add('hidden');
            workspace.classList.remove('hidden');
            logoutBtn.classList.remove('hidden');
            loadTab();
        } catch (err) {
            showLogin(err.status === 403 ? 'Access denied: Administrator role required.' : null);
        }
    }

    function showLogin(msg = null) {
        workspace.classList.add('hidden');
        logoutBtn.classList.add('hidden');
        loginSection.classList.remove('hidden');
        if (msg) {
            loginError.textContent = msg;
            loginError.classList.remove('hidden');
        } else {
            loginError.classList.add('hidden');
        }
    }

    function setTab(tab) {
        activeTab = tab;
        tabBtns.forEach(b => {
            const on = b.dataset.adminTab === tab;
            b.className = `px-4 py-2 rounded-full text-xs font-extrabold uppercase tracking-wider cursor-pointer ${on ? 'bg-amber-400/20 text-amber-200 border border-amber-300/40' : 'bg-white/5 text-slate-300 border border-white/10'}`;
        });
        loadTab();
    }

    async function loadTab() {
        contentEl.innerHTML = '<div class="text-xs text-slate-400 animate-pulse">Loading admin data...</div>';
        try {
            if (activeTab === 'overview') {
                const [ov, an] = await Promise.all([
                    api.request('/admin/overview'),
                    api.request('/admin/analytics')
                ]);
                renderOverview(ov, an);
            } else if (activeTab === 'players') {
                const q = new URLSearchParams({ search: playerSearch, page: '1', limit: '20' });
                const data = await api.request(`/admin/players?${q.toString()}`);
                renderPlayers(data);
            } else if (activeTab === 'scores') {
                const q = new URLSearchParams({ status: scoreFilter, page: '1', limit: '20' });
                const data = await api.request(`/admin/scores?${q.toString()}`);
                renderScores(data);
            } else if (activeTab === 'audit') {
                const data = await api.request('/admin/audit-logs?page=1&limit=25');
                renderAudit(data);
            }
        } catch (err) {
            contentEl.innerHTML = `<div class="text-xs text-rose-300">Error: ${esc(err.message)}</div>`;
        }
    }

    function renderOverview(ov, an) {
        const dist = an.scoreDistribution || {};
        const maxBucket = Math.max(1, ...Object.values(dist));
        contentEl.innerHTML = `
            <div class="flex flex-col gap-6">
                <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                    <div class="bg-white/5 border border-white/10 rounded-2xl p-4"><div class="text-[10px] text-slate-400 font-bold uppercase">PLAYERS</div><div class="text-2xl font-extrabold text-white mt-1">${ov.totalPlayers}</div></div>
                    <div class="bg-white/5 border border-white/10 rounded-2xl p-4"><div class="text-[10px] text-slate-400 font-bold uppercase">TOTAL GAMES</div><div class="text-2xl font-extrabold text-sky-300 mt-1">${ov.totalGames}</div></div>
                    <div class="bg-white/5 border border-white/10 rounded-2xl p-4"><div class="text-[10px] text-slate-400 font-bold uppercase">VERIFIED</div><div class="text-2xl font-extrabold text-emerald-300 mt-1">${ov.totalVerifiedScores}</div></div>
                    <div class="bg-white/5 border border-white/10 rounded-2xl p-4"><div class="text-[10px] text-slate-400 font-bold uppercase">DAILY ACTIVE</div><div class="text-2xl font-extrabold text-amber-300 mt-1">${ov.dailyActivePlayers}</div></div>
                    <div class="bg-white/5 border border-white/10 rounded-2xl p-4"><div class="text-[10px] text-slate-400 font-bold uppercase">AVG SCORE</div><div class="text-2xl font-extrabold text-white mt-1">${ov.averageScore.toLocaleString()}</div></div>
                    <div class="bg-white/5 border border-white/10 rounded-2xl p-4"><div class="text-[10px] text-rose-300 font-bold uppercase">SUSPICIOUS</div><div class="text-2xl font-extrabold text-rose-400 mt-1">${ov.suspiciousSubmissions}</div></div>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div class="bg-white/5 border border-white/10 rounded-2xl p-4">
                        <div class="text-xs font-extrabold uppercase tracking-wider text-sky-300 mb-3">Score Distribution</div>
                        <div class="flex flex-col gap-2.5">
                            ${Object.entries(dist).map(([label, count]) => `
                                <div class="flex items-center gap-3 text-xs">
                                    <span class="w-20 text-slate-300 font-bold">${esc(label)}</span>
                                    <div class="flex-1 h-3 rounded-full bg-slate-900/80 overflow-hidden">
                                        <div class="h-full bg-gradient-to-r from-sky-400 to-emerald-400" style="width:${Math.round((count / maxBucket) * 100)}%"></div>
                                    </div>
                                    <span class="w-8 text-right font-bold tabular-nums">${count}</span>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                    <div class="bg-white/5 border border-white/10 rounded-2xl p-4 flex flex-col justify-center gap-2 text-xs">
                        <div class="text-xs font-extrabold uppercase tracking-wider text-amber-300 mb-1">Gameplay Analytics</div>
                        <div class="flex justify-between"><span>Average Run Duration</span><strong>${an.averageDurationSec}s</strong></div>
                        <div class="flex justify-between"><span>Total Candies Collected</span><strong>${an.totalCandiesCollected.toLocaleString()}</strong></div>
                        <div class="flex justify-between"><span>Total Gifts Delivered</span><strong>${an.totalGiftsDelivered.toLocaleString()}</strong></div>
                    </div>
                </div>
            </div>
        `;
    }

    function renderPlayers(data) {
        contentEl.innerHTML = `
            <div class="flex flex-col gap-4">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <input id="admin-player-search" type="search" value="${esc(playerSearch)}" placeholder="Search username or display name..." class="bg-slate-900/80 border border-white/15 rounded-full px-4 py-2 text-xs text-white outline-none w-64">
                    <span class="text-xs text-slate-400">${data.total} players</span>
                </div>
                <div class="flex flex-col gap-2">
                    ${data.items.map(p => `
                        <div class="bg-white/5 border border-white/10 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                            <div>
                                <div class="font-extrabold text-white">${esc(p.display_name)} <span class="text-slate-400 font-normal">@${esc(p.username)}</span>
                                    ${p.role === 'admin' ? '<span class="ml-1 px-2 py-0.5 rounded bg-amber-400/20 text-amber-300 text-[10px]">ADMIN</span>' : ''}
                                    ${p.is_suspended ? '<span class="ml-1 px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 text-[10px]">SUSPENDED</span>' : ''}
                                </div>
                                <div class="text-[11px] text-slate-400">ID: ${esc(p.id)}</div>
                            </div>
                            <div class="flex gap-2">
                                ${p.role !== 'admin' ? (
                                    p.is_suspended
                                        ? `<button data-restore-id="${esc(p.id)}" class="px-3 py-1.5 rounded-full bg-emerald-500/20 text-emerald-200 font-bold cursor-pointer">Restore</button>`
                                        : `<button data-suspend-id="${esc(p.id)}" class="px-3 py-1.5 rounded-full bg-rose-500/20 text-rose-200 font-bold cursor-pointer">Suspend</button>`
                                ) : ''}
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
        document.getElementById('admin-player-search')?.addEventListener('change', (e) => {
            playerSearch = e.target.value.trim();
            loadTab();
        });
        contentEl.querySelectorAll('[data-suspend-id]').forEach(b => {
            b.addEventListener('click', async () => {
                const reason = prompt('Enter suspension reason (min 3 chars):');
                if (!reason || reason.trim().length < 3) return;
                await api.request(`/admin/players/${b.dataset.suspendId}/suspend`, { method: 'POST', body: { reason: reason.trim() } });
                loadTab();
            });
        });
        contentEl.querySelectorAll('[data-restore-id]').forEach(b => {
            b.addEventListener('click', async () => {
                const reason = prompt('Enter restoration reason (min 3 chars):');
                if (!reason || reason.trim().length < 3) return;
                await api.request(`/admin/players/${b.dataset.restoreId}/restore`, { method: 'POST', body: { reason: reason.trim() } });
                loadTab();
            });
        });
    }

    function renderScores(data) {
        contentEl.innerHTML = `
            <div class="flex flex-col gap-4">
                <div class="flex gap-2">
                    ${['all', 'verified', 'rejected'].map(st => `
                        <button data-score-filter="${st}" class="px-3 py-1.5 rounded-full text-xs font-bold uppercase cursor-pointer ${scoreFilter === st ? 'bg-sky-400/20 text-sky-200 border border-sky-300/40' : 'bg-white/5 text-slate-300'}">${st}</button>
                    `).join('')}
                </div>
                <div class="flex flex-col gap-2">
                    ${data.items.map(s => `
                        <div class="bg-white/5 border border-white/10 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                            <div>
                                <div class="font-extrabold text-white">${s.score.toLocaleString()} pts · <span class="text-sky-300">${esc(s.username || s.player_id || 'guest')}</span></div>
                                <div class="text-[11px] text-slate-400">${s.candies} candies · ${s.gifts} gifts · ${Math.floor(s.distance)}m · ${Number(s.duration).toFixed(1)}s</div>
                            </div>
                            <div class="flex items-center gap-2">
                                <span class="font-extrabold uppercase ${s.verified_status === 'verified' ? 'text-emerald-300' : 'text-rose-400'}">${esc(s.verified_status)}</span>
                                ${s.verified_status === 'verified' ? `<button data-invalidate-id="${esc(s.id)}" class="px-3 py-1.5 rounded-full bg-rose-500/20 text-rose-200 font-bold cursor-pointer">Invalidate</button>` : ''}
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
        contentEl.querySelectorAll('[data-score-filter]').forEach(b => {
            b.addEventListener('click', () => { scoreFilter = b.dataset.scoreFilter; loadTab(); });
        });
        contentEl.querySelectorAll('[data-invalidate-id]').forEach(b => {
            b.addEventListener('click', async () => {
                const reason = prompt('Enter reason for invalidating score (min 3 chars):');
                if (!reason || reason.trim().length < 3) return;
                await api.request(`/admin/scores/${b.dataset.invalidateId}/invalidate`, { method: 'POST', body: { reason: reason.trim() } });
                loadTab();
            });
        });
    }

    function renderAudit(data) {
        contentEl.innerHTML = `
            <div class="flex flex-col gap-2">
                ${data.items.length === 0 ? '<div class="text-xs text-slate-400">No admin actions logged yet.</div>' :
                data.items.map(a => `
                    <div class="bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-xs flex flex-wrap justify-between gap-2">
                        <div>
                            <span class="font-extrabold text-amber-300">${esc(a.action)}</span>
                            <span class="text-slate-300"> on ${esc(a.target_type)} (${esc(a.target_id)})</span>
                            <div class="text-[11px] text-slate-400 mt-0.5">Reason: ${esc(a.reason)}</div>
                        </div>
                        <div class="text-[11px] text-slate-400">${new Date(a.created_at).toLocaleString()}</div>
                    </div>
                `).join('')}
            </div>
        `;
    }

    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        loginError.classList.add('hidden');
        try {
            const res = await api.login({
                email: document.getElementById('admin-email').value.trim(),
                password: document.getElementById('admin-password').value
            });
            api.setToken(res.accessToken);
            await verifyAdminSession();
        } catch (err) {
            loginError.textContent = err.message;
            loginError.classList.remove('hidden');
        }
    });

    logoutBtn.addEventListener('click', async () => {
        await api.logout().catch(() => {});
        api.setToken(null);
        showLogin();
    });

    tabBtns.forEach(b => b.addEventListener('click', () => setTab(b.dataset.adminTab)));
    verifyAdminSession();
})();
