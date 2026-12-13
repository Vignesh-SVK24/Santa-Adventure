/**
 * ============================================================================
 * PLAYER HUB CONTROLLER (Profile, Leaderboards, Achievements, Challenges, History)
 * ============================================================================
 */
(function () {
    const api = window.santaApi;
    if (!api) return;

    const AVATAR_PRESETS = {
        'preset:santa': '🎅',
        'preset:elf': '🧝',
        'preset:snowman': '⛄',
        'preset:reindeer': '🦌',
        'preset:penguin': '🐧'
    };

    function escapeHtml(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function renderAvatar(avatarUrl, sizeClass = 'w-12 h-12 text-2xl') {
        if (avatarUrl && (avatarUrl.startsWith('data:image/') || avatarUrl.startsWith('http'))) {
            return `<img src="${escapeHtml(avatarUrl)}" alt="Avatar" class="${sizeClass} rounded-full object-cover border border-white/25 bg-slate-800 shrink-0">`;
        }
        const emoji = AVATAR_PRESETS[avatarUrl] || '🎅';
        return `<div class="${sizeClass} rounded-full flex items-center justify-center bg-slate-800/90 border border-white/20 shrink-0">${emoji}</div>`;
    }

    const hubModal = document.getElementById('hub-modal');
    const openHubBtn = document.getElementById('open-hub-btn');
    const closeHubBtn = document.getElementById('close-hub-btn');
    const hubBody = document.getElementById('hub-body');
    const tabButtons = document.querySelectorAll('[data-hub-tab]');

    if (!hubModal || !openHubBtn) return;

    const hubState = {
        activeTab: 'profile',
        lbScope: 'global',
        lbPage: 1,
        lbSearch: '',
        histPage: 1,
        histStatus: 'all'
    };

    function setActiveTab(tab) {
        hubState.activeTab = tab;
        tabButtons.forEach(btn => {
            const isActive = btn.dataset.hubTab === tab;
            btn.classList.toggle('bg-amber-400/20', isActive);
            btn.classList.toggle('text-amber-200', isActive);
            btn.classList.toggle('border-amber-300/40', isActive);
            btn.classList.toggle('text-slate-300', !isActive);
        });
        loadTabContent();
    }

    function renderSkeleton() {
        return `
            <div class="flex flex-col gap-2.5 animate-pulse">
                <div class="h-14 rounded-2xl bg-white/10"></div>
                <div class="h-14 rounded-2xl bg-white/10"></div>
                <div class="h-14 rounded-2xl bg-white/10"></div>
            </div>
        `;
    }

    function renderSignInRequired(featureName) {
        return `
            <div class="stat-card rounded-2xl p-6 text-center flex flex-col items-center gap-3">
                <div class="text-3xl">🔒</div>
                <div class="text-sm font-extrabold text-white">Sign In to View ${escapeHtml(featureName)}</div>
                <p class="text-xs text-slate-300/80 max-w-xs">Guest runs are saved locally on this device. Sign in or create an account to sync your cloud profile, achievements, daily challenges, and run history.</p>
                <button type="button" id="hub-open-signin" class="btn-festive px-5 py-2.5 rounded-full text-xs font-extrabold uppercase tracking-wider cursor-pointer">Sign In / Register</button>
            </div>
        `;
    }

    async function loadTabContent() {
        hubBody.innerHTML = renderSkeleton();
        const isLoggedIn = Boolean(api.getToken());

        try {
            if (hubState.activeTab === 'profile') {
                if (!isLoggedIn) {
                    hubBody.innerHTML = renderSignInRequired('Player Profile');
                    document.getElementById('hub-open-signin')?.addEventListener('click', () => {
                        hubModal.classList.add('hidden');
                        document.getElementById('open-account-btn')?.click();
                    });
                    return;
                }
                const data = await api.getProfile();
                renderProfileTab(data);
            } else if (hubState.activeTab === 'leaderboard') {
                const data = await api.getLeaderboard({
                    scope: hubState.lbScope,
                    page: hubState.lbPage,
                    limit: 10,
                    search: hubState.lbSearch
                });
                renderLeaderboardTab(data);
            } else if (hubState.activeTab === 'achievements') {
                if (!isLoggedIn) {
                    hubBody.innerHTML = renderSignInRequired('Achievements');
                    document.getElementById('hub-open-signin')?.addEventListener('click', () => {
                        hubModal.classList.add('hidden');
                        document.getElementById('open-account-btn')?.click();
                    });
                    return;
                }
                const data = await api.getAchievements();
                renderAchievementsTab(data.achievements || []);
            } else if (hubState.activeTab === 'challenges') {
                const data = await api.getDailyChallenges();
                renderChallengesTab(data, isLoggedIn);
            } else if (hubState.activeTab === 'history') {
                if (!isLoggedIn) {
                    hubBody.innerHTML = renderSignInRequired('Game History');
                    document.getElementById('hub-open-signin')?.addEventListener('click', () => {
                        hubModal.classList.add('hidden');
                        document.getElementById('open-account-btn')?.click();
                    });
                    return;
                }
                const data = await api.getGameHistory({
                    page: hubState.histPage,
                    limit: 8,
                    status: hubState.histStatus
                });
                renderHistoryTab(data);
            }
        } catch (err) {
            hubBody.innerHTML = `
                <div class="stat-card rounded-2xl p-5 text-center flex flex-col items-center gap-2">
                    <div class="text-sm font-bold text-rose-300">Unable to load data</div>
                    <p class="text-xs text-slate-300/80">${escapeHtml(err.message || 'Backend server is currently unavailable.')}</p>
                    <button type="button" id="hub-retry-btn" class="btn-glass px-4 py-2 rounded-full text-xs font-bold uppercase cursor-pointer mt-1">Retry</button>
                </div>
            `;
            document.getElementById('hub-retry-btn')?.addEventListener('click', loadTabContent);
        }
    }

    function renderProfileTab({ profile, statistics, costumes }) {
        const xp = statistics.xp || 0;
        const level = statistics.level || 1;
        const xpInLevel = xp % 250;
        const xpPct = Math.min(100, Math.round((xpInLevel / 250) * 100));
        const joinDate = new Date(profile.created_at).toLocaleDateString();

        hubBody.innerHTML = `
            <div class="flex flex-col gap-4">
                <div class="stat-card rounded-2xl p-4 flex flex-col sm:flex-row items-center gap-4">
                    ${renderAvatar(profile.avatar_url, 'w-16 h-16 text-3xl')}
                    <div class="flex-1 text-center sm:text-left">
                        <div class="text-lg font-extrabold text-white">${escapeHtml(profile.display_name)}</div>
                        <div class="text-xs text-sky-300/80">@${escapeHtml(profile.username)} · Joined ${escapeHtml(joinDate)}</div>
                        <div class="mt-2 flex items-center gap-2">
                            <span class="px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-300 text-[11px] font-extrabold">LVL ${level}</span>
                            <div class="flex-1 h-2 rounded-full bg-slate-900/80 overflow-hidden">
                                <div class="h-full bg-gradient-to-r from-amber-400 to-rose-400" style="width:${xpPct}%"></div>
                            </div>
                            <span class="text-[10px] font-bold text-slate-300 tabular-nums">${xpInLevel}/250 XP</span>
                        </div>
                    </div>
                </div>

                <div class="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center">
                    <div class="stat-card rounded-xl p-2.5"><div class="text-[10px] text-slate-400 font-bold">BEST</div><div class="text-sm font-extrabold text-amber-300 tabular-nums">${(statistics.best_score || 0).toLocaleString()}</div></div>
                    <div class="stat-card rounded-xl p-2.5"><div class="text-[10px] text-slate-400 font-bold">GAMES</div><div class="text-sm font-extrabold text-white tabular-nums">${statistics.total_games || 0}</div></div>
                    <div class="stat-card rounded-xl p-2.5"><div class="text-[10px] text-slate-400 font-bold">CANDIES</div><div class="text-sm font-extrabold text-rose-300 tabular-nums">${statistics.total_candies || 0}</div></div>
                    <div class="stat-card rounded-xl p-2.5"><div class="text-[10px] text-slate-400 font-bold">GIFTS</div><div class="text-sm font-extrabold text-emerald-300 tabular-nums">${statistics.total_gifts || 0}</div></div>
                    <div class="stat-card rounded-xl p-2.5 col-span-2 sm:col-span-1"><div class="text-[10px] text-slate-400 font-bold">DISTANCE</div><div class="text-sm font-extrabold text-sky-300 tabular-nums">${Math.floor(statistics.total_distance || 0)}m</div></div>
                </div>

                <!-- Santa Costume Variations -->
                <div class="stat-card rounded-2xl p-4">
                    <div class="text-xs font-extrabold uppercase tracking-wider text-amber-300 mb-2.5">Santa Costumes</div>
                    <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        ${costumes.map(c => {
                            const active = statistics.selected_costume === c.id;
                            return `
                                <button type="button" data-costume-id="${c.id}" ${c.unlocked ? '' : 'disabled'}
                                    class="p-2.5 rounded-xl border text-left transition ${active ? 'border-amber-300 bg-amber-400/15' : c.unlocked ? 'border-white/15 bg-white/5 hover:bg-white/10 cursor-pointer' : 'border-white/5 bg-slate-900/50 opacity-50 cursor-not-allowed'}">
                                    <div class="flex items-center gap-2">
                                        <span class="w-3.5 h-3.5 rounded-full shrink-0" style="background:${c.previewColor}"></span>
                                        <span class="text-xs font-bold text-white truncate">${escapeHtml(c.name)}</span>
                                    </div>
                                    <div class="text-[10px] mt-1 ${c.unlocked ? 'text-emerald-300' : 'text-slate-400'}">
                                        ${active ? 'Equipped' : c.unlocked ? 'Unlocked' : `Unlock Lv.${c.unlockLevel}`}
                                    </div>
                                </button>
                            `;
                        }).join('')}
                    </div>
                </div>

                <!-- Edit Profile & Avatar -->
                <form id="hub-profile-form" class="stat-card rounded-2xl p-4 flex flex-col gap-3">
                    <div class="text-xs font-extrabold uppercase tracking-wider text-sky-300">Edit Profile & Avatar</div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                            <label class="block text-[10px] font-bold text-slate-300 uppercase mb-1">Username</label>
                            <input id="hub-edit-username" type="text" value="${escapeHtml(profile.username)}" minlength="3" maxlength="24" pattern="[a-zA-Z0-9_]+" class="w-full bg-slate-900/80 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none" style="user-select:text;-webkit-user-select:text;">
                        </div>
                        <div>
                            <label class="block text-[10px] font-bold text-slate-300 uppercase mb-1">Display Name</label>
                            <input id="hub-edit-display" type="text" value="${escapeHtml(profile.display_name)}" minlength="1" maxlength="32" class="w-full bg-slate-900/80 border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none" style="user-select:text;-webkit-user-select:text;">
                        </div>
                    </div>
                    <div class="flex flex-wrap items-center gap-2">
                        <span class="text-[10px] font-bold text-slate-300 uppercase">Preset:</span>
                        ${Object.entries(AVATAR_PRESETS).map(([k, emoji]) => `
                            <button type="button" data-avatar-preset="${k}" class="w-9 h-9 rounded-full border ${profile.avatar_url === k ? 'border-amber-300 bg-amber-400/20' : 'border-white/15 bg-white/5'} text-lg cursor-pointer">${emoji}</button>
                        `).join('')}
                        <label class="btn-glass px-3 py-1.5 rounded-full text-[11px] font-bold cursor-pointer ml-auto">
                            Upload Image
                            <input id="hub-avatar-file" type="file" accept="image/png,image/jpeg,image/webp" class="hidden">
                        </label>
                    </div>
                    <div id="hub-profile-msg" class="text-xs hidden"></div>
                    <button type="submit" class="btn-emerald py-2.5 rounded-full text-xs font-extrabold uppercase tracking-wider cursor-pointer">Save Profile</button>
                </form>
            </div>
        `;

        // Costume click handlers
        hubBody.querySelectorAll('[data-costume-id]').forEach(btn => {
            btn.addEventListener('click', async () => {
                const id = btn.dataset.costumeId;
                try {
                    await api.selectCostume(id);
                    window.dispatchEvent(new CustomEvent('santa-costume-changed', { detail: { costumeId: id } }));
                    loadTabContent();
                } catch (err) {
                    alert(err.message);
                }
            });
        });

        // Preset avatar click
        hubBody.querySelectorAll('[data-avatar-preset]').forEach(btn => {
            btn.addEventListener('click', async () => {
                await api.updateProfile({ avatarUrl: btn.dataset.avatarPreset });
                loadTabContent();
            });
        });

        // File upload with strict type & size validation
        document.getElementById('hub-avatar-file')?.addEventListener('change', (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            const msgEl = document.getElementById('hub-profile-msg');
            if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
                msgEl.textContent = 'Invalid file type. Use PNG, JPEG, or WebP.';
                msgEl.className = 'text-xs text-rose-300';
                return;
            }
            if (file.size > 150 * 1024) {
                msgEl.textContent = 'Image must be 150KB or smaller.';
                msgEl.className = 'text-xs text-rose-300';
                return;
            }
            const reader = new FileReader();
            reader.onload = async () => {
                try {
                    await api.updateProfile({ avatarUrl: String(reader.result) });
                    loadTabContent();
                } catch (err) {
                    msgEl.textContent = err.message;
                    msgEl.className = 'text-xs text-rose-300';
                }
            };
            reader.readAsDataURL(file);
        });

        document.getElementById('hub-profile-form')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            const msgEl = document.getElementById('hub-profile-msg');
            try {
                await api.updateProfile({
                    username: document.getElementById('hub-edit-username').value.trim(),
                    displayName: document.getElementById('hub-edit-display').value.trim()
                });
                msgEl.textContent = 'Profile updated!';
                msgEl.className = 'text-xs text-emerald-300';
                if (window.santaAuth) window.santaAuth.refresh();
            } catch (err) {
                msgEl.textContent = err.message;
                msgEl.className = 'text-xs text-rose-300';
            }
        });
    }

    function renderLeaderboardTab(data) {
        const scopes = [
            { id: 'global', label: 'Global' },
            { id: 'daily', label: 'Daily' },
            { id: 'weekly', label: 'Weekly' },
            { id: 'all-time', label: 'All-Time' }
        ];

        hubBody.innerHTML = `
            <div class="flex flex-col gap-3">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="flex gap-1.5">
                        ${scopes.map(s => `
                            <button type="button" data-lb-scope="${s.id}" class="px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer ${hubState.lbScope === s.id ? 'bg-amber-400/20 text-amber-200 border border-amber-300/40' : 'bg-white/5 text-slate-300 border border-white/10'}">${s.label}</button>
                        `).join('')}
                    </div>
                    <div class="flex items-center gap-1.5">
                        <input id="lb-search-input" type="search" value="${escapeHtml(hubState.lbSearch)}" placeholder="Search player..." class="bg-slate-900/80 border border-white/15 rounded-full px-3 py-1.5 text-xs text-white outline-none w-36" style="user-select:text;-webkit-user-select:text;">
                        <button type="button" id="lb-refresh-btn" class="btn-glass px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer">↻</button>
                    </div>
                </div>

                ${data.currentPlayerRank ? `<div class="text-xs text-amber-300 font-bold">Your Current Rank: #${data.currentPlayerRank}</div>` : ''}

                <div class="flex flex-col gap-1.5">
                    ${data.items.length === 0 ? `<div class="stat-card rounded-2xl p-6 text-center text-xs text-slate-400">No verified scores found for this period.</div>` :
                    data.items.map(row => `
                        <div class="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border ${row.isCurrentPlayer ? 'bg-amber-400/15 border-amber-300/45' : 'bg-white/5 border-white/10'}">
                            <div class="flex items-center gap-3 min-w-0">
                                <span class="w-6 text-center font-extrabold text-xs ${row.rank <= 3 ? 'text-amber-300' : 'text-slate-400'}">#${row.rank}</span>
                                ${renderAvatar(row.avatar_url, 'w-8 h-8 text-base')}
                                <div class="min-w-0">
                                    <div class="text-xs font-extrabold text-white truncate">${escapeHtml(row.display_name)}</div>
                                    <div class="text-[10px] text-slate-400 truncate">@${escapeHtml(row.username)} · ${row.total_games} runs</div>
                                </div>
                            </div>
                            <div class="text-right shrink-0">
                                <div class="text-sm font-extrabold text-amber-300 tabular-nums">${row.score.toLocaleString()}</div>
                                <div class="text-[10px] text-slate-400">${row.total_gifts} gifts</div>
                            </div>
                        </div>
                    `).join('')}
                </div>

                <div class="flex items-center justify-between text-xs text-slate-300 pt-1">
                    <button type="button" id="lb-prev" ${data.page <= 1 ? 'disabled' : ''} class="btn-glass px-3 py-1.5 rounded-full disabled:opacity-40 cursor-pointer">Prev</button>
                    <span>Page ${data.page} of ${data.totalPages}</span>
                    <button type="button" id="lb-next" ${data.page >= data.totalPages ? 'disabled' : ''} class="btn-glass px-3 py-1.5 rounded-full disabled:opacity-40 cursor-pointer">Next</button>
                </div>
            </div>
        `;

        hubBody.querySelectorAll('[data-lb-scope]').forEach(b => {
            b.addEventListener('click', () => {
                hubState.lbScope = b.dataset.lbScope;
                hubState.lbPage = 1;
                loadTabContent();
            });
        });
        document.getElementById('lb-refresh-btn')?.addEventListener('click', loadTabContent);
        document.getElementById('lb-search-input')?.addEventListener('change', (e) => {
            hubState.lbSearch = e.target.value.trim();
            hubState.lbPage = 1;
            loadTabContent();
        });
        document.getElementById('lb-prev')?.addEventListener('click', () => { hubState.lbPage--; loadTabContent(); });
        document.getElementById('lb-next')?.addEventListener('click', () => { hubState.lbPage++; loadTabContent(); });
    }

    function renderAchievementsTab(list) {
        hubBody.innerHTML = `
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                ${list.map(a => {
                    const pct = Math.min(100, Math.round((a.progress / Math.max(1, a.target)) * 100));
                    return `
                        <div class="stat-card rounded-2xl p-3.5 flex gap-3 ${a.unlocked ? 'border-emerald-400/40 bg-emerald-500/10' : ''}">
                            <div class="text-2xl shrink-0">${a.icon}</div>
                            <div class="flex-1 min-w-0">
                                <div class="flex items-center justify-between gap-2">
                                    <span class="text-xs font-extrabold text-white truncate">${escapeHtml(a.name)}</span>
                                    <span class="text-[10px] font-bold ${a.unlocked ? 'text-emerald-300' : 'text-amber-300'}">${a.unlocked ? 'UNLOCKED' : `+${a.reward?.xp || 50} XP`}</span>
                                </div>
                                <p class="text-[11px] text-slate-300/80 mt-0.5">${escapeHtml(a.description)}</p>
                                <div class="mt-2 flex items-center gap-2">
                                    <div class="flex-1 h-1.5 rounded-full bg-slate-900/80 overflow-hidden">
                                        <div class="h-full ${a.unlocked ? 'bg-emerald-400' : 'bg-sky-400'}" style="width:${pct}%"></div>
                                    </div>
                                    <span class="text-[10px] text-slate-400 tabular-nums">${a.progress}/${a.target}</span>
                                </div>
                            </div>
                        </div>
                    `;
                }).join('')}
            </div>
        `;
    }

    function renderChallengesTab(data, isLoggedIn) {
        hubBody.innerHTML = `
            <div class="flex flex-col gap-3">
                <div class="flex items-center justify-between text-xs text-sky-200/80">
                    <span>UTC Date: <strong>${escapeHtml(data.dateUtc)}</strong></span>
                    <span>Resets 00:00 UTC</span>
                </div>
                ${(data.challenges || []).map(c => {
                    const pct = Math.min(100, Math.round((c.progress / Math.max(1, c.target)) * 100));
                    return `
                        <div class="stat-card rounded-2xl p-4 flex flex-col gap-2">
                            <div class="flex items-center justify-between gap-2">
                                <div class="text-sm font-extrabold text-white">${escapeHtml(c.title)}</div>
                                <span class="px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-300 text-[11px] font-extrabold">+${c.xpReward} XP</span>
                            </div>
                            <p class="text-xs text-slate-300/85">${escapeHtml(c.description)}</p>
                            <div class="flex items-center gap-2">
                                <div class="flex-1 h-2 rounded-full bg-slate-900/80 overflow-hidden">
                                    <div class="h-full ${c.completed ? 'bg-emerald-400' : 'bg-amber-400'}" style="width:${pct}%"></div>
                                </div>
                                <span class="text-xs font-bold text-slate-300 tabular-nums">${c.progress}/${c.target}</span>
                            </div>
                            ${isLoggedIn ? (
                                c.claimed
                                    ? `<div class="text-[11px] font-bold text-emerald-300">✓ Reward Claimed</div>`
                                    : c.completed
                                        ? `<button type="button" data-claim-id="${c.id}" class="btn-emerald py-2 rounded-full text-xs font-extrabold uppercase cursor-pointer">Claim +${c.xpReward} XP</button>`
                                        : ''
                            ) : `<div class="text-[11px] text-slate-400">Sign in to track & claim daily rewards.</div>`}
                        </div>
                    `;
                }).join('')}
            </div>
        `;

        hubBody.querySelectorAll('[data-claim-id]').forEach(btn => {
            btn.addEventListener('click', async () => {
                btn.disabled = true;
                try {
                    await api.claimDailyChallenge(btn.dataset.claimId);
                    if (window.santaAuth) window.santaAuth.refresh();
                    loadTabContent();
                } catch (err) {
                    alert(err.message);
                    btn.disabled = false;
                }
            });
        });
    }

    function renderHistoryTab(data) {
        hubBody.innerHTML = `
            <div class="flex flex-col gap-3">
                <div class="flex items-center justify-between">
                    <div class="flex gap-1.5">
                        ${['all', 'verified', 'rejected'].map(st => `
                            <button type="button" data-hist-status="${st}" class="px-3 py-1 rounded-full text-xs font-bold uppercase cursor-pointer ${hubState.histStatus === st ? 'bg-sky-400/20 text-sky-200 border border-sky-300/40' : 'bg-white/5 text-slate-300 border border-white/10'}">${st}</button>
                        `).join('')}
                    </div>
                    <span class="text-xs text-slate-400">${data.total} runs</span>
                </div>

                ${data.items.length === 0 ? `<div class="stat-card rounded-2xl p-6 text-center text-xs text-slate-400">No runs recorded yet.</div>` : `
                    <div class="flex flex-col gap-1.5">
                        ${data.items.map(r => `
                            <div class="stat-card rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                                <div>
                                    <div class="font-extrabold text-white tabular-nums">${r.score.toLocaleString()} pts</div>
                                    <div class="text-[10px] text-slate-400">${new Date(r.created_at).toLocaleString()}</div>
                                </div>
                                <div class="text-right">
                                    <div class="text-[11px] text-slate-200">${r.candies}🍬 · ${r.gifts}🎁 · ${Math.floor(r.distance)}m · ${Number(r.duration).toFixed(1)}s</div>
                                    <span class="text-[10px] font-extrabold uppercase ${r.verified_status === 'verified' ? 'text-emerald-300' : 'text-rose-400'}">${escapeHtml(r.verified_status)}</span>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                `}

                <div class="flex items-center justify-between text-xs text-slate-300 pt-1">
                    <button type="button" id="hist-prev" ${data.page <= 1 ? 'disabled' : ''} class="btn-glass px-3 py-1.5 rounded-full disabled:opacity-40 cursor-pointer">Prev</button>
                    <span>Page ${data.page} of ${data.totalPages}</span>
                    <button type="button" id="hist-next" ${data.page >= data.totalPages ? 'disabled' : ''} class="btn-glass px-3 py-1.5 rounded-full disabled:opacity-40 cursor-pointer">Next</button>
                </div>
            </div>
        `;

        hubBody.querySelectorAll('[data-hist-status]').forEach(b => {
            b.addEventListener('click', () => {
                hubState.histStatus = b.dataset.histStatus;
                hubState.histPage = 1;
                loadTabContent();
            });
        });
        document.getElementById('hist-prev')?.addEventListener('click', () => { hubState.histPage--; loadTabContent(); });
        document.getElementById('hist-next')?.addEventListener('click', () => { hubState.histPage++; loadTabContent(); });
    }

    openHubBtn.addEventListener('click', () => {
        hubModal.classList.remove('hidden');
        setActiveTab(hubState.activeTab);
    });
    closeHubBtn.addEventListener('click', () => hubModal.classList.add('hidden'));
    tabButtons.forEach(btn => btn.addEventListener('click', () => setActiveTab(btn.dataset.hubTab)));
})();
