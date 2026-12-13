const crypto = require('crypto');
const { supabaseAdmin, supabaseAnon, isConfigured } = require('./supabase');
const { AppError } = require('../middleware/errorHandler');

const COSTUMES = [
    { id: 'classic', name: 'Classic Velvet', unlockLevel: 1, previewColor: '#dc2626' },
    { id: 'frost_blue', name: 'Frost Guardian', unlockLevel: 2, previewColor: '#0284c7' },
    { id: 'emerald_elf', name: 'Emerald Elf', unlockLevel: 4, previewColor: '#059669' },
    { id: 'royal_gold', name: 'Midnight Gold', unlockLevel: 6, previewColor: '#d97706' }
];

const DAILY_CHALLENGE_POOL = [
    { code: 'candy_dash', title: 'Candy Dash', description: 'Collect 25 candies across runs today.', metric: 'candies', target_value: 25, xp_reward: 80 },
    { code: 'gift_express', title: 'Gift Express', description: 'Deliver 5 gifts to children today.', metric: 'gifts', target_value: 5, xp_reward: 100 },
    { code: 'arctic_stride', title: 'Arctic Stride', description: 'Run 800 meters in total today.', metric: 'distance', target_value: 800, xp_reward: 90 },
    { code: 'holiday_high', title: 'Holiday High', description: 'Score at least 2,500 points in a single run today.', metric: 'score', target_value: 2500, xp_reward: 120 },
    { code: 'clean_sleigh', title: 'Careful Sleigh', description: 'Complete a run lasting at least 20 seconds.', metric: 'clean_run', target_value: 20, xp_reward: 85 }
];

function computeLevelFromXp(xp) {
    return 1 + Math.floor(Math.max(0, xp) / 250);
}

function getUtcDateKey(date = new Date()) {
    return date.toISOString().slice(0, 10);
}

/**
 * ============================================================================
 * DATA ACCESS LAYER (Supabase PostgreSQL + Local/Test In-Memory Adapter)
 * ============================================================================
 */
class DataStore {
    constructor() {
        this.mode = isConfigured ? 'supabase' : 'memory';
        this.mem = {
            users: new Map(),
            usersByEmail: new Map(),
            tokens: new Map(),
            profiles: new Map(),
            sessions: new Map(),
            scores: [],
            stats: new Map(),
            achievements: [
                { id: 'first_run', name: 'First Sleigh Ride', description: 'Complete your very first run in Santa Adventure.', icon: '🛷', criteria: { type: 'total_games', target: 1 }, reward_details: { badge: 'Sleigh Rookie', xp: 50 } },
                { id: 'candy_collector_50', name: 'Sugar Rush', description: 'Collect 50 candies across all runs.', icon: '🍬', criteria: { type: 'total_candies', target: 50 }, reward_details: { badge: 'Candy Crafter', xp: 75 } },
                { id: 'gift_giver_10', name: 'Holiday Spirit', description: 'Deliver 10 gifts to children in Gift Zones.', icon: '🎁', criteria: { type: 'total_gifts', target: 10 }, reward_details: { badge: 'Gift Bearer', xp: 100 } },
                { id: 'marathon_1000m', name: 'Arctic Sprinter', description: 'Travel 1,000 meters in a single run.', icon: '❄️', criteria: { type: 'single_distance', target: 1000 }, reward_details: { badge: 'Blizzard Runner', xp: 100 } },
                { id: 'score_5000', name: 'Winter Legend', description: 'Reach a single-run score of 5,000 or more.', icon: '⭐', criteria: { type: 'best_score', target: 5000 }, reward_details: { badge: 'North Star', xp: 150 } },
                { id: 'combo_master', name: 'Combo Master', description: 'Reach a candy combo streak of 15 or more in a single run.', icon: '🔥', criteria: { type: 'best_combo', target: 15 }, reward_details: { badge: 'Streak Master', xp: 120 } },
                { id: 'winter_champion', name: 'Winter Champion', description: 'Achieve a verified score of 12,000 or more.', icon: '👑', criteria: { type: 'best_score', target: 12000 }, reward_details: { badge: 'Winter Crown', xp: 250 } }
            ],
            playerAchievements: [],
            dailyChallenges: [],
            playerDailyChallenges: [],
            rewardUnlocks: [],
            auditLogs: []
        };
    }

    _hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
        const derived = crypto.scryptSync(password, salt, 64).toString('hex');
        return `${salt}:${derived}`;
    }

    _verifyPassword(password, storedHash) {
        const [salt, hash] = storedHash.split(':');
        const derived = crypto.scryptSync(password, salt, 64);
        const expected = Buffer.from(hash, 'hex');
        return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
    }

    // ------------------------------------------------------------------------
    // Auth Operations
    // ------------------------------------------------------------------------
    async register({ email, password, username, displayName }) {
        const cleanEmail = email.toLowerCase();
        if (this.mode === 'supabase') {
            const { data, error } = await supabaseAnon.auth.signUp({
                email: cleanEmail,
                password,
                options: {
                    data: { username, display_name: displayName || cleanEmail.split('@')[0] }
                }
            });
            if (error) throw new AppError(400, 'AUTH_REGISTER_FAILED', error.message);
            return {
                user: data.user ? { id: data.user.id, email: data.user.email } : null,
                accessToken: data.session?.access_token || null,
                requiresEmailConfirmation: !data.session
            };
        }

        if (this.mem.usersByEmail.has(cleanEmail)) {
            throw new AppError(409, 'EMAIL_EXISTS', 'An account with this email already exists');
        }
        const userId = crypto.randomUUID();
        const baseUsername = (username || cleanEmail.split('@')[0].replace(/[^a-zA-Z0-9_]/g, '') || 'santa').slice(0, 16);
        const finalUsername = username || `${baseUsername}_${userId.slice(0, 4)}`;

        for (const p of this.mem.profiles.values()) {
            if (p.username.toLowerCase() === finalUsername.toLowerCase()) {
                throw new AppError(409, 'USERNAME_EXISTS', 'Username is already taken');
            }
        }

        this.mem.users.set(userId, { id: userId, email: cleanEmail, passwordHash: this._hashPassword(password) });
        this.mem.usersByEmail.set(cleanEmail, userId);

        const now = new Date().toISOString();
        this.mem.profiles.set(userId, {
            id: userId,
            username: finalUsername,
            display_name: displayName || finalUsername,
            avatar_url: 'preset:santa',
            role: 'player',
            is_suspended: false,
            suspended_reason: null,
            created_at: now,
            updated_at: now
        });
        this.mem.stats.set(userId, {
            player_id: userId,
            total_games: 0,
            best_score: 0,
            total_score: 0,
            total_candies: 0,
            total_gifts: 0,
            total_distance: 0,
            xp: 0,
            level: 1,
            best_combo: 0,
            selected_costume: 'classic',
            updated_at: now
        });

        const accessToken = crypto.randomBytes(32).toString('hex');
        this.mem.tokens.set(accessToken, userId);

        return {
            user: { id: userId, email: cleanEmail },
            accessToken,
            requiresEmailConfirmation: false
        };
    }

    async login({ email, password }) {
        const cleanEmail = email.toLowerCase();
        if (this.mode === 'supabase') {
            const { data, error } = await supabaseAnon.auth.signInWithPassword({ email: cleanEmail, password });
            if (error) throw new AppError(401, 'AUTH_LOGIN_FAILED', 'Invalid email or password');
            const profile = await this.getProfile(data.user.id).catch(() => null);
            if (profile?.is_suspended) {
                throw new AppError(403, 'ACCOUNT_SUSPENDED', profile.suspended_reason || 'Account is suspended');
            }
            return {
                user: { id: data.user.id, email: data.user.email },
                accessToken: data.session.access_token
            };
        }

        const userId = this.mem.usersByEmail.get(cleanEmail);
        if (!userId) throw new AppError(401, 'AUTH_LOGIN_FAILED', 'Invalid email or password');
        const user = this.mem.users.get(userId);
        if (!user || !this._verifyPassword(password, user.passwordHash)) {
            throw new AppError(401, 'AUTH_LOGIN_FAILED', 'Invalid email or password');
        }
        const profile = this.mem.profiles.get(userId);
        if (profile?.is_suspended) {
            throw new AppError(403, 'ACCOUNT_SUSPENDED', profile.suspended_reason || 'Account is suspended');
        }

        const accessToken = crypto.randomBytes(32).toString('hex');
        this.mem.tokens.set(accessToken, userId);
        return {
            user: { id: userId, email: user.email },
            accessToken
        };
    }

    async verifyAccessToken(token) {
        if (this.mode === 'supabase') {
            const { data, error } = await supabaseAdmin.auth.getUser(token);
            if (error || !data?.user) return null;
            return { id: data.user.id, email: data.user.email };
        }
        const userId = this.mem.tokens.get(token);
        if (!userId) return null;
        const user = this.mem.users.get(userId);
        return user ? { id: user.id, email: user.email } : null;
    }

    async logout(token) {
        if (this.mode === 'supabase') {
            await supabaseAdmin.auth.admin.signOut(token).catch(() => {});
            return;
        }
        if (token) this.mem.tokens.delete(token);
    }

    async requestPasswordReset(email) {
        if (this.mode === 'supabase') {
            const { error } = await supabaseAnon.auth.resetPasswordForEmail(email.toLowerCase());
            if (error) throw new AppError(400, 'PASSWORD_RESET_FAILED', error.message);
        }
        return { sent: true };
    }

    // ------------------------------------------------------------------------
    // Profile, Statistics, Costumes & Achievements
    // ------------------------------------------------------------------------
    async getProfile(playerId) {
        if (this.mode === 'supabase') {
            const { data, error } = await supabaseAdmin
                .from('profiles')
                .select('id, username, display_name, avatar_url, role, is_suspended, suspended_reason, created_at, updated_at')
                .eq('id', playerId)
                .single();
            if (error) throw new AppError(404, 'PROFILE_NOT_FOUND', 'Player profile not found');
            return data;
        }
        const profile = this.mem.profiles.get(playerId);
        if (!profile) throw new AppError(404, 'PROFILE_NOT_FOUND', 'Player profile not found');
        return { ...profile };
    }

    async updateProfile(playerId, updates) {
        const patch = {};
        if (updates.username !== undefined) patch.username = updates.username;
        if (updates.displayName !== undefined) patch.display_name = updates.displayName;
        if (updates.avatarUrl !== undefined) patch.avatar_url = updates.avatarUrl;

        if (this.mode === 'supabase') {
            const { data, error } = await supabaseAdmin
                .from('profiles')
                .update(patch)
                .eq('id', playerId)
                .select('id, username, display_name, avatar_url, role, is_suspended, created_at, updated_at')
                .single();
            if (error) {
                if (error.code === '23505') throw new AppError(409, 'USERNAME_EXISTS', 'Username is already taken');
                throw new AppError(400, 'PROFILE_UPDATE_FAILED', error.message);
            }
            return data;
        }

        const profile = this.mem.profiles.get(playerId);
        if (!profile) throw new AppError(404, 'PROFILE_NOT_FOUND', 'Player profile not found');
        if (patch.username) {
            for (const [id, p] of this.mem.profiles.entries()) {
                if (id !== playerId && p.username.toLowerCase() === patch.username.toLowerCase()) {
                    throw new AppError(409, 'USERNAME_EXISTS', 'Username is already taken');
                }
            }
        }
        Object.assign(profile, patch, { updated_at: new Date().toISOString() });
        return { ...profile };
    }

    async getStatistics(playerId) {
        if (this.mode === 'supabase') {
            const { data, error } = await supabaseAdmin
                .from('player_statistics')
                .select('*')
                .eq('player_id', playerId)
                .single();
            if (error) throw new AppError(404, 'STATS_NOT_FOUND', 'Player statistics not found');
            return data;
        }
        const stats = this.mem.stats.get(playerId);
        if (!stats) throw new AppError(404, 'STATS_NOT_FOUND', 'Player statistics not found');
        return { ...stats };
    }

    async getUnlockedCostumes(playerId, level) {
        const unlocked = COSTUMES.filter(c => level >= c.unlockLevel).map(c => c.id);
        return COSTUMES.map(c => ({
            ...c,
            unlocked: unlocked.includes(c.id)
        }));
    }

    async selectCostume(playerId, costumeId) {
        const stats = await this.getStatistics(playerId);
        const costume = COSTUMES.find(c => c.id === costumeId);
        if (!costume) throw new AppError(404, 'COSTUME_NOT_FOUND', 'Costume not found');
        if (stats.level < costume.unlockLevel) {
            throw new AppError(403, 'COSTUME_LOCKED', `Requires Level ${costume.unlockLevel} to equip ${costume.name}`);
        }

        if (this.mode === 'supabase') {
            const { data, error } = await supabaseAdmin
                .from('player_statistics')
                .update({ selected_costume: costumeId })
                .eq('player_id', playerId)
                .select('*')
                .single();
            if (error) throw new AppError(500, 'COSTUME_UPDATE_FAILED', error.message);
            return data;
        }

        const memStats = this.mem.stats.get(playerId);
        memStats.selected_costume = costumeId;
        memStats.updated_at = new Date().toISOString();
        return { ...memStats };
    }

    async addPlayerXp(playerId, xpGain) {
        if (!playerId || xpGain <= 0) return null;
        const stats = await this.getStatistics(playerId);
        const nextXp = (stats.xp || 0) + xpGain;
        const nextLevel = computeLevelFromXp(nextXp);

        if (this.mode === 'supabase') {
            const { data, error } = await supabaseAdmin
                .from('player_statistics')
                .update({ xp: nextXp, level: nextLevel })
                .eq('player_id', playerId)
                .select('*')
                .single();
            if (error) throw new AppError(500, 'XP_UPDATE_FAILED', error.message);
            return data;
        }

        const memStats = this.mem.stats.get(playerId);
        memStats.xp = nextXp;
        memStats.level = nextLevel;
        memStats.updated_at = new Date().toISOString();
        return { ...memStats };
    }

    // ------------------------------------------------------------------------
    // Game Sessions, Scores & Achievements
    // ------------------------------------------------------------------------
    async createGameSession({ id, playerId, sessionIdentifier, tokenHash }) {
        const now = new Date().toISOString();
        if (this.mode === 'supabase') {
            const { data, error } = await supabaseAdmin
                .from('game_sessions')
                .insert({
                    id,
                    player_id: playerId,
                    session_identifier: sessionIdentifier,
                    token_hash: tokenHash,
                    start_time: now,
                    status: 'active'
                })
                .select('id, player_id, session_identifier, start_time, status')
                .single();
            if (error) throw new AppError(500, 'SESSION_CREATE_FAILED', error.message);
            return data;
        }

        const row = {
            id,
            player_id: playerId,
            session_identifier: sessionIdentifier,
            token_hash: tokenHash,
            start_time: now,
            end_time: null,
            status: 'active',
            created_at: now
        };
        this.mem.sessions.set(id, row);
        return row;
    }

    async getGameSession(sessionId) {
        if (this.mode === 'supabase') {
            const { data, error } = await supabaseAdmin
                .from('game_sessions')
                .select('*')
                .eq('id', sessionId)
                .single();
            if (error) return null;
            return data;
        }
        return this.mem.sessions.get(sessionId) || null;
    }

    async completeGameSession(sessionId, status) {
        const now = new Date().toISOString();
        if (this.mode === 'supabase') {
            const { error } = await supabaseAdmin
                .from('game_sessions')
                .update({ status, end_time: now })
                .eq('id', sessionId)
                .eq('status', 'active');
            if (error) throw new AppError(500, 'SESSION_UPDATE_FAILED', error.message);
            return;
        }
        const session = this.mem.sessions.get(sessionId);
        if (session) {
            session.status = status;
            session.end_time = now;
        }
    }

    async saveGameScore({ playerId, sessionId, score, candies, gifts, distance, duration, maxCombo = 0, verifiedStatus }) {
        if (this.mode === 'supabase') {
            const { data, error } = await supabaseAdmin
                .from('game_scores')
                .insert({
                    player_id: playerId,
                    session_id: sessionId,
                    score,
                    candies,
                    gifts,
                    distance,
                    duration,
                    max_combo: maxCombo,
                    verified_status: verifiedStatus
                })
                .select('*')
                .single();
            if (error) {
                if (error.code === '23505') throw new AppError(409, 'DUPLICATE_SUBMISSION', 'Score already submitted for this session');
                throw new AppError(500, 'SCORE_SAVE_FAILED', error.message);
            }
            return data;
        }

        if (this.mem.scores.some(s => s.session_id === sessionId)) {
            throw new AppError(409, 'DUPLICATE_SUBMISSION', 'Score already submitted for this session');
        }
        const row = {
            id: crypto.randomUUID(),
            player_id: playerId,
            session_id: sessionId,
            score,
            candies,
            gifts,
            distance,
            duration,
            max_combo: maxCombo,
            verified_status: verifiedStatus,
            created_at: new Date().toISOString()
        };
        this.mem.scores.push(row);
        return row;
    }

    async updatePlayerStatistics(playerId, { score, candies, gifts, distance, maxCombo = 0 }) {
        if (!playerId) return null;
        const current = await this.getStatistics(playerId);
        const xpGain = Math.max(10, Math.floor(score / 25) + gifts * 15 + candies * 2);
        const nextXp = (current.xp || 0) + xpGain;
        const nextLevel = computeLevelFromXp(nextXp);

        const nextStats = {
            total_games: current.total_games + 1,
            best_score: Math.max(current.best_score, score),
            total_score: Number(current.total_score) + score,
            total_candies: current.total_candies + candies,
            total_gifts: current.total_gifts + gifts,
            total_distance: Number(current.total_distance) + distance,
            best_combo: Math.max(current.best_combo || 0, maxCombo),
            xp: nextXp,
            level: nextLevel
        };

        if (this.mode === 'supabase') {
            const { data, error } = await supabaseAdmin
                .from('player_statistics')
                .update(nextStats)
                .eq('player_id', playerId)
                .select('*')
                .single();
            if (error) throw new AppError(500, 'STATS_UPDATE_FAILED', error.message);
            return { ...data, xpGain };
        }

        const memStats = this.mem.stats.get(playerId);
        Object.assign(memStats, nextStats, { updated_at: new Date().toISOString() });
        return { ...memStats, xpGain };
    }

    async evaluateAchievements(playerId, stats, runDistance, runCombo = 0) {
        if (!playerId || !stats) return [];
        const newlyUnlocked = [];
        let extraXp = 0;

        let catalog = this.mem.achievements;
        let alreadyUnlockedIds = new Set();

        if (this.mode === 'supabase') {
            const [{ data: achData }, { data: unlockedData }] = await Promise.all([
                supabaseAdmin.from('achievements').select('*'),
                supabaseAdmin.from('player_achievements').select('achievement_id').eq('player_id', playerId)
            ]);
            catalog = achData || [];
            alreadyUnlockedIds = new Set((unlockedData || []).map(u => u.achievement_id));
        } else {
            alreadyUnlockedIds = new Set(
                this.mem.playerAchievements.filter(u => u.player_id === playerId).map(u => u.achievement_id)
            );
        }

        for (const ach of catalog) {
            if (alreadyUnlockedIds.has(ach.id)) continue;
            const c = ach.criteria || {};
            let met = false;
            if (c.type === 'total_games') met = stats.total_games >= c.target;
            else if (c.type === 'total_candies') met = stats.total_candies >= c.target;
            else if (c.type === 'total_gifts') met = stats.total_gifts >= c.target;
            else if (c.type === 'best_score') met = stats.best_score >= c.target;
            else if (c.type === 'single_distance') met = runDistance >= c.target;
            else if (c.type === 'best_combo') met = Math.max(stats.best_combo || 0, runCombo) >= c.target;

            if (met) {
                if (this.mode === 'supabase') {
                    await supabaseAdmin
                        .from('player_achievements')
                        .insert({ player_id: playerId, achievement_id: ach.id });
                } else {
                    this.mem.playerAchievements.push({
                        id: crypto.randomUUID(),
                        player_id: playerId,
                        achievement_id: ach.id,
                        unlocked_at: new Date().toISOString()
                    });
                }
                const achXp = ach.reward_details?.xp || 50;
                extraXp += achXp;
                newlyUnlocked.push({ id: ach.id, name: ach.name, icon: ach.icon, description: ach.description, xp: achXp });
            }
        }
        if (extraXp > 0) {
            await this.addPlayerXp(playerId, extraXp);
        }
        return newlyUnlocked;
    }

    async getPlayerAchievements(playerId) {
        const stats = await this.getStatistics(playerId);
        let catalog = this.mem.achievements;
        let unlockedMap = new Map();

        if (this.mode === 'supabase') {
            const [{ data: achData }, { data: unlockedData }] = await Promise.all([
                supabaseAdmin.from('achievements').select('*'),
                supabaseAdmin.from('player_achievements').select('achievement_id, unlocked_at').eq('player_id', playerId)
            ]);
            catalog = achData || [];
            (unlockedData || []).forEach(u => unlockedMap.set(u.achievement_id, u.unlocked_at));
        } else {
            this.mem.playerAchievements
                .filter(u => u.player_id === playerId)
                .forEach(u => unlockedMap.set(u.achievement_id, u.unlocked_at));
        }

        return catalog.map(ach => {
            const c = ach.criteria || {};
            let currentVal = 0;
            if (c.type === 'total_games') currentVal = stats.total_games;
            else if (c.type === 'total_candies') currentVal = stats.total_candies;
            else if (c.type === 'total_gifts') currentVal = stats.total_gifts;
            else if (c.type === 'best_score') currentVal = stats.best_score;
            else if (c.type === 'best_combo') currentVal = stats.best_combo || 0;
            else if (c.type === 'single_distance') currentVal = unlockedMap.has(ach.id) ? c.target : 0;

            return {
                id: ach.id,
                name: ach.name,
                description: ach.description,
                icon: ach.icon,
                target: c.target || 1,
                progress: Math.min(c.target || 1, currentVal),
                unlocked: unlockedMap.has(ach.id),
                unlockedAt: unlockedMap.get(ach.id) || null,
                reward: ach.reward_details || {}
            };
        });
    }

    // ------------------------------------------------------------------------
    // Daily Challenges (UTC Date-Keyed)
    // ------------------------------------------------------------------------
    async _ensureTodayChallenges() {
        const dateKey = getUtcDateKey();
        const startsAt = `${dateKey}T00:00:00.000Z`;
        const endsAt = `${dateKey}T23:59:59.999Z`;

        // Deterministic 3-challenge rotation from pool based on day number
        const dayNum = Math.floor(Date.now() / 86400000);
        const picks = [
            DAILY_CHALLENGE_POOL[dayNum % DAILY_CHALLENGE_POOL.length],
            DAILY_CHALLENGE_POOL[(dayNum + 1) % DAILY_CHALLENGE_POOL.length],
            DAILY_CHALLENGE_POOL[(dayNum + 3) % DAILY_CHALLENGE_POOL.length]
        ];

        if (this.mode === 'supabase') {
            const { data: existing } = await supabaseAdmin
                .from('daily_challenges')
                .select('*')
                .eq('challenge_date', dateKey);
            if (existing && existing.length >= 3) return existing;

            for (const p of picks) {
                await supabaseAdmin.from('daily_challenges').upsert({
                    challenge_date: dateKey,
                    code: p.code,
                    title: p.title,
                    description: p.description,
                    metric: p.metric,
                    target_value: p.target_value,
                    xp_reward: p.xp_reward,
                    starts_at: startsAt,
                    ends_at: endsAt
                }, { onConflict: 'challenge_date,code' });
            }
            const { data: created } = await supabaseAdmin
                .from('daily_challenges')
                .select('*')
                .eq('challenge_date', dateKey);
            return created || [];
        }

        let today = this.mem.dailyChallenges.filter(c => c.challenge_date === dateKey);
        if (today.length === 0) {
            today = picks.map(p => ({
                id: crypto.randomUUID(),
                challenge_date: dateKey,
                code: p.code,
                title: p.title,
                description: p.description,
                metric: p.metric,
                target_value: p.target_value,
                xp_reward: p.xp_reward,
                starts_at: startsAt,
                ends_at: endsAt
            }));
            this.mem.dailyChallenges.push(...today);
        }
        return today;
    }

    async getDailyChallenges(playerId = null) {
        const challenges = await this._ensureTodayChallenges();
        let progressMap = new Map();

        if (playerId) {
            const ids = challenges.map(c => c.id);
            if (this.mode === 'supabase') {
                const { data } = await supabaseAdmin
                    .from('player_daily_challenges')
                    .select('*')
                    .eq('player_id', playerId)
                    .in('challenge_id', ids);
                (data || []).forEach(r => progressMap.set(r.challenge_id, r));
            } else {
                this.mem.playerDailyChallenges
                    .filter(r => r.player_id === playerId && ids.includes(r.challenge_id))
                    .forEach(r => progressMap.set(r.challenge_id, r));
            }
        }

        return {
            dateUtc: getUtcDateKey(),
            endsAt: challenges[0]?.ends_at || new Date().toISOString(),
            challenges: challenges.map(c => {
                const p = progressMap.get(c.id);
                return {
                    id: c.id,
                    title: c.title,
                    description: c.description,
                    metric: c.metric,
                    target: c.target_value,
                    xpReward: c.xp_reward,
                    progress: p ? p.progress : 0,
                    completed: p ? p.completed : false,
                    claimed: p ? p.claimed : false
                };
            })
        };
    }

    async updateDailyChallengesProgress(playerId, { candies, gifts, distance, score, duration }) {
        if (!playerId) return;
        const challenges = await this._ensureTodayChallenges();

        for (const ch of challenges) {
            let delta = 0;
            let isMax = false;
            if (ch.metric === 'candies') delta = candies;
            else if (ch.metric === 'gifts') delta = gifts;
            else if (ch.metric === 'distance') delta = Math.floor(distance);
            else if (ch.metric === 'score') { delta = score; isMax = true; }
            else if (ch.metric === 'clean_run') { delta = Math.floor(duration); isMax = true; }

            if (this.mode === 'supabase') {
                const { data: existing } = await supabaseAdmin
                    .from('player_daily_challenges')
                    .select('*')
                    .eq('player_id', playerId)
                    .eq('challenge_id', ch.id)
                    .maybeSingle();
                const prevProg = existing?.progress || 0;
                const nextProg = Math.min(ch.target_value, isMax ? Math.max(prevProg, delta) : prevProg + delta);
                const completed = nextProg >= ch.target_value;
                await supabaseAdmin.from('player_daily_challenges').upsert({
                    player_id: playerId,
                    challenge_id: ch.id,
                    progress: nextProg,
                    completed
                }, { onConflict: 'player_id,challenge_id' });
            } else {
                let row = this.mem.playerDailyChallenges.find(
                    r => r.player_id === playerId && r.challenge_id === ch.id
                );
                if (!row) {
                    row = {
                        id: crypto.randomUUID(),
                        player_id: playerId,
                        challenge_id: ch.id,
                        progress: 0,
                        completed: false,
                        claimed: false,
                        claimed_at: null
                    };
                    this.mem.playerDailyChallenges.push(row);
                }
                row.progress = Math.min(ch.target_value, isMax ? Math.max(row.progress, delta) : row.progress + delta);
                row.completed = row.progress >= ch.target_value;
            }
        }
    }

    async claimDailyChallenge(playerId, challengeId) {
        const challenges = await this._ensureTodayChallenges();
        const ch = challenges.find(c => c.id === challengeId);
        if (!ch) throw new AppError(404, 'CHALLENGE_NOT_FOUND', 'Daily challenge not found for today');

        if (this.mode === 'supabase') {
            const { data: row } = await supabaseAdmin
                .from('player_daily_challenges')
                .select('*')
                .eq('player_id', playerId)
                .eq('challenge_id', challengeId)
                .maybeSingle();
            if (!row || !row.completed) {
                throw new AppError(400, 'CHALLENGE_INCOMPLETE', 'Challenge target has not been reached yet');
            }
            if (row.claimed) {
                throw new AppError(409, 'ALREADY_CLAIMED', 'Challenge reward already claimed');
            }
            await supabaseAdmin
                .from('player_daily_challenges')
                .update({ claimed: true, claimed_at: new Date().toISOString() })
                .eq('id', row.id)
                .eq('claimed', false);
        } else {
            const row = this.mem.playerDailyChallenges.find(
                r => r.player_id === playerId && r.challenge_id === challengeId
            );
            if (!row || !row.completed) {
                throw new AppError(400, 'CHALLENGE_INCOMPLETE', 'Challenge target has not been reached yet');
            }
            if (row.claimed) {
                throw new AppError(409, 'ALREADY_CLAIMED', 'Challenge reward already claimed');
            }
            row.claimed = true;
            row.claimed_at = new Date().toISOString();
        }

        const updatedStats = await this.addPlayerXp(playerId, ch.xp_reward);
        return {
            claimed: true,
            xpAwarded: ch.xp_reward,
            statistics: updatedStats
        };
    }

    // ------------------------------------------------------------------------
    // History & Leaderboards (Verified Only, Public Fields Only)
    // ------------------------------------------------------------------------
    async getGameHistory(playerId, { page = 1, limit = 10, status = 'all' } = {}) {
        const offset = (page - 1) * limit;
        if (this.mode === 'supabase') {
            let query = supabaseAdmin
                .from('game_scores')
                .select('id, score, candies, gifts, distance, duration, max_combo, verified_status, created_at', { count: 'exact' })
                .eq('player_id', playerId);
            if (status !== 'all') query = query.eq('verified_status', status);
            const { data, count, error } = await query
                .order('created_at', { ascending: false })
                .range(offset, offset + limit - 1);
            if (error) throw new AppError(500, 'HISTORY_FETCH_FAILED', error.message);
            return {
                items: data || [],
                total: count || 0,
                page,
                totalPages: Math.max(1, Math.ceil((count || 0) / limit))
            };
        }

        let filtered = this.mem.scores.filter(s => s.player_id === playerId);
        if (status !== 'all') filtered = filtered.filter(s => s.verified_status === status);
        filtered.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
        const total = filtered.length;
        return {
            items: filtered.slice(offset, offset + limit),
            total,
            page,
            totalPages: Math.max(1, Math.ceil(total / limit))
        };
    }

    async getLeaderboard({ scope = 'global', page = 1, limit = 15, search = '', currentPlayerId = null } = {}) {
        const cleanSearch = search.trim().toLowerCase();
        let allRows = [];

        if (this.mode === 'supabase') {
            const viewName = scope === 'daily'
                ? 'public_daily_leaderboard'
                : scope === 'weekly'
                    ? 'public_weekly_leaderboard'
                    : 'public_global_leaderboard';

            let query = supabaseAdmin.from(viewName).select('*');
            if (cleanSearch) {
                query = query.or(`username.ilike.%${cleanSearch}%,display_name.ilike.%${cleanSearch}%`);
            }
            const { data, error } = await query;
            if (error) throw new AppError(500, 'LEADERBOARD_FETCH_FAILED', error.message);
            allRows = data || [];
        } else {
            const nowMs = Date.now();
            const cutoffMs = scope === 'daily' ? nowMs - 86400000 : scope === 'weekly' ? nowMs - 7 * 86400000 : 0;

            if (scope === 'global' || scope === 'all-time') {
                for (const stats of this.mem.stats.values()) {
                    if (stats.best_score <= 0) continue;
                    const profile = this.mem.profiles.get(stats.player_id);
                    if (!profile || profile.is_suspended) continue;
                    allRows.push({
                        player_id: profile.id,
                        username: profile.username,
                        display_name: profile.display_name,
                        avatar_url: profile.avatar_url,
                        score: stats.best_score,
                        total_gifts: stats.total_gifts,
                        total_games: stats.total_games,
                        updated_at: stats.updated_at
                    });
                }
            } else {
                // Best verified score per player within daily/weekly window (prevents duplicate entries)
                const bestPerPlayer = new Map();
                for (const s of this.mem.scores) {
                    if (s.verified_status !== 'verified' || !s.player_id) continue;
                    if (new Date(s.created_at).getTime() < cutoffMs) continue;
                    const profile = this.mem.profiles.get(s.player_id);
                    if (!profile || profile.is_suspended) continue;
                    const prev = bestPerPlayer.get(s.player_id);
                    if (!prev || s.score > prev.score) {
                        bestPerPlayer.set(s.player_id, {
                            player_id: profile.id,
                            username: profile.username,
                            display_name: profile.display_name,
                            avatar_url: profile.avatar_url,
                            score: s.score,
                            total_gifts: s.gifts,
                            total_games: this.mem.stats.get(s.player_id)?.total_games || 1,
                            created_at: s.created_at
                        });
                    }
                }
                allRows = Array.from(bestPerPlayer.values());
            }

            allRows.sort((a, b) => b.score - a.score);
            if (cleanSearch) {
                allRows = allRows.filter(r =>
                    r.username.toLowerCase().includes(cleanSearch) ||
                    r.display_name.toLowerCase().includes(cleanSearch)
                );
            }
        }

        const currentProfile = currentPlayerId ? await this.getProfile(currentPlayerId).catch(() => null) : null;
        let currentPlayerRank = null;
        const ranked = allRows.map((r, idx) => {
            const rank = idx + 1;
            const isCurrent = currentProfile ? r.username === currentProfile.username : false;
            if (isCurrent) currentPlayerRank = rank;
            return {
                rank,
                username: r.username,
                display_name: r.display_name,
                avatar_url: r.avatar_url,
                score: r.score,
                total_gifts: r.total_gifts ?? r.gifts ?? 0,
                total_games: r.total_games ?? 1,
                isCurrentPlayer: isCurrent
            };
        });

        const total = ranked.length;
        const offset = (page - 1) * limit;
        return {
            scope,
            items: ranked.slice(offset, offset + limit),
            total,
            page,
            totalPages: Math.max(1, Math.ceil(total / limit)),
            currentPlayerRank
        };
    }

    // ------------------------------------------------------------------------
    // Admin Operations (Server-Side Role Enforced & Audit Logged)
    // ------------------------------------------------------------------------
    async promoteToAdmin(playerId) {
        if (this.mode === 'supabase') {
            await supabaseAdmin.from('profiles').update({ role: 'admin' }).eq('id', playerId);
            return;
        }
        const p = this.mem.profiles.get(playerId);
        if (p) p.role = 'admin';
    }

    async writeAuditLog({ adminId, action, targetType, targetId, reason, metadata = {} }) {
        const entry = {
            id: crypto.randomUUID(),
            admin_id: adminId,
            action,
            target_type: targetType,
            target_id: String(targetId),
            reason,
            metadata,
            created_at: new Date().toISOString()
        };
        if (this.mode === 'supabase') {
            await supabaseAdmin.from('admin_audit_logs').insert(entry);
            return entry;
        }
        this.mem.auditLogs.unshift(entry);
        return entry;
    }

    async getAdminOverview() {
        if (this.mode === 'supabase') {
            const [playersRes, gamesRes, verifiedRes, rejectedRes, dailyRes] = await Promise.all([
                supabaseAdmin.from('profiles').select('id', { count: 'exact', head: true }),
                supabaseAdmin.from('game_scores').select('id', { count: 'exact', head: true }),
                supabaseAdmin.from('game_scores').select('score').eq('verified_status', 'verified'),
                supabaseAdmin.from('game_scores').select('id', { count: 'exact', head: true }).eq('verified_status', 'rejected'),
                supabaseAdmin.from('game_scores').select('player_id').gte('created_at', new Date(Date.now() - 86400000).toISOString())
            ]);
            const vScores = verifiedRes.data || [];
            const avgScore = vScores.length ? Math.round(vScores.reduce((a, b) => a + b.score, 0) / vScores.length) : 0;
            const activeSet = new Set((dailyRes.data || []).map(r => r.player_id).filter(Boolean));
            return {
                totalPlayers: playersRes.count || 0,
                totalGames: gamesRes.count || 0,
                totalVerifiedScores: vScores.length,
                dailyActivePlayers: activeSet.size,
                averageScore: avgScore,
                suspiciousSubmissions: rejectedRes.count || 0
            };
        }

        const verified = this.mem.scores.filter(s => s.verified_status === 'verified');
        const rejected = this.mem.scores.filter(s => s.verified_status === 'rejected' || s.verified_status === 'flagged');
        const cutoff = Date.now() - 86400000;
        const activeSet = new Set(
            this.mem.scores
                .filter(s => s.player_id && new Date(s.created_at).getTime() >= cutoff)
                .map(s => s.player_id)
        );
        const avgScore = verified.length ? Math.round(verified.reduce((a, b) => a + b.score, 0) / verified.length) : 0;
        return {
            totalPlayers: this.mem.profiles.size,
            totalGames: this.mem.scores.length,
            totalVerifiedScores: verified.length,
            dailyActivePlayers: activeSet.size,
            averageScore: avgScore,
            suspiciousSubmissions: rejected.length
        };
    }

    async getAdminPlayers({ search = '', page = 1, limit = 15 } = {}) {
        const clean = search.trim().toLowerCase();
        const offset = (page - 1) * limit;

        if (this.mode === 'supabase') {
            let query = supabaseAdmin
                .from('profiles')
                .select('id, username, display_name, role, is_suspended, suspended_reason, created_at', { count: 'exact' });
            if (clean) query = query.or(`username.ilike.%${clean}%,display_name.ilike.%${clean}%`);
            const { data, count, error } = await query.order('created_at', { ascending: false }).range(offset, offset + limit - 1);
            if (error) throw new AppError(500, 'ADMIN_PLAYERS_FAILED', error.message);
            return { items: data || [], total: count || 0, page, totalPages: Math.max(1, Math.ceil((count || 0) / limit)) };
        }

        let list = Array.from(this.mem.profiles.values()).map(p => ({
            ...p,
            statistics: this.mem.stats.get(p.id) || null
        }));
        if (clean) {
            list = list.filter(p => p.username.toLowerCase().includes(clean) || p.display_name.toLowerCase().includes(clean));
        }
        list.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
        return {
            items: list.slice(offset, offset + limit),
            total: list.length,
            page,
            totalPages: Math.max(1, Math.ceil(list.length / limit))
        };
    }

    async setPlayerSuspension({ adminId, targetPlayerId, suspend, reason }) {
        const profile = await this.getProfile(targetPlayerId);
        if (profile.role === 'admin') {
            throw new AppError(400, 'CANNOT_SUSPEND_ADMIN', 'Cannot suspend an administrator account');
        }
        if (this.mode === 'supabase') {
            const { data, error } = await supabaseAdmin
                .from('profiles')
                .update({ is_suspended: suspend, suspended_reason: suspend ? reason : null })
                .eq('id', targetPlayerId)
                .select('*')
                .single();
            if (error) throw new AppError(500, 'SUSPEND_FAILED', error.message);
            await this.writeAuditLog({
                adminId,
                action: suspend ? 'SUSPEND_PLAYER' : 'RESTORE_PLAYER',
                targetType: 'profile',
                targetId: targetPlayerId,
                reason
            });
            return data;
        }

        const p = this.mem.profiles.get(targetPlayerId);
        p.is_suspended = suspend;
        p.suspended_reason = suspend ? reason : null;
        p.updated_at = new Date().toISOString();
        await this.writeAuditLog({
            adminId,
            action: suspend ? 'SUSPEND_PLAYER' : 'RESTORE_PLAYER',
            targetType: 'profile',
            targetId: targetPlayerId,
            reason
        });
        return { ...p };
    }

    async getAdminScores({ status = 'all', page = 1, limit = 15 } = {}) {
        const offset = (page - 1) * limit;
        if (this.mode === 'supabase') {
            let query = supabaseAdmin
                .from('game_scores')
                .select('id, player_id, score, candies, gifts, distance, duration, verified_status, created_at', { count: 'exact' });
            if (status !== 'all') query = query.eq('verified_status', status);
            const { data, count, error } = await query.order('created_at', { ascending: false }).range(offset, offset + limit - 1);
            if (error) throw new AppError(500, 'ADMIN_SCORES_FAILED', error.message);
            return { items: data || [], total: count || 0, page, totalPages: Math.max(1, Math.ceil((count || 0) / limit)) };
        }

        let list = [...this.mem.scores];
        if (status !== 'all') list = list.filter(s => s.verified_status === status);
        list.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
        const items = list.slice(offset, offset + limit).map(s => ({
            ...s,
            username: s.player_id ? (this.mem.profiles.get(s.player_id)?.username || 'unknown') : 'guest'
        }));
        return { items, total: list.length, page, totalPages: Math.max(1, Math.ceil(list.length / limit)) };
    }

    async invalidateScore({ adminId, scoreId, reason }) {
        let scoreRow = null;
        if (this.mode === 'supabase') {
            const { data, error } = await supabaseAdmin
                .from('game_scores')
                .update({ verified_status: 'rejected' })
                .eq('id', scoreId)
                .select('*')
                .single();
            if (error || !data) throw new AppError(404, 'SCORE_NOT_FOUND', 'Score record not found');
            scoreRow = data;

            if (scoreRow.player_id) {
                const { data: remaining } = await supabaseAdmin
                    .from('game_scores')
                    .select('score')
                    .eq('player_id', scoreRow.player_id)
                    .eq('verified_status', 'verified');
                const newBest = (remaining || []).reduce((m, r) => Math.max(m, r.score), 0);
                await supabaseAdmin
                    .from('player_statistics')
                    .update({ best_score: newBest })
                    .eq('player_id', scoreRow.player_id);
            }
        } else {
            scoreRow = this.mem.scores.find(s => s.id === scoreId);
            if (!scoreRow) throw new AppError(404, 'SCORE_NOT_FOUND', 'Score record not found');
            scoreRow.verified_status = 'rejected';
            if (scoreRow.player_id) {
                const newBest = this.mem.scores
                    .filter(s => s.player_id === scoreRow.player_id && s.verified_status === 'verified')
                    .reduce((m, r) => Math.max(m, r.score), 0);
                const stats = this.mem.stats.get(scoreRow.player_id);
                if (stats) stats.best_score = newBest;
            }
        }

        await this.writeAuditLog({
            adminId,
            action: 'INVALIDATE_SCORE',
            targetType: 'game_score',
            targetId: scoreId,
            reason,
            metadata: { previousScore: scoreRow.score, playerId: scoreRow.player_id }
        });

        return scoreRow;
    }

    async getAdminAnalytics() {
        let scores = this.mem.scores;
        if (this.mode === 'supabase') {
            const { data } = await supabaseAdmin
                .from('game_scores')
                .select('score, candies, gifts, duration, verified_status, created_at')
                .limit(1000);
            scores = data || [];
        }

        const buckets = { '0-999': 0, '1000-2999': 0, '3000-6999': 0, '7000+': 0 };
        let totalDuration = 0;
        let totalCandies = 0;
        let totalGifts = 0;

        for (const s of scores) {
            if (s.score < 1000) buckets['0-999']++;
            else if (s.score < 3000) buckets['1000-2999']++;
            else if (s.score < 7000) buckets['3000-6999']++;
            else buckets['7000+']++;
            totalDuration += Number(s.duration || 0);
            totalCandies += Number(s.candies || 0);
            totalGifts += Number(s.gifts || 0);
        }

        return {
            totalRunsAnalyzed: scores.length,
            averageDurationSec: scores.length ? Number((totalDuration / scores.length).toFixed(1)) : 0,
            totalCandiesCollected: totalCandies,
            totalGiftsDelivered: totalGifts,
            scoreDistribution: buckets
        };
    }

    async getAdminAuditLogs({ page = 1, limit = 20 } = {}) {
        const offset = (page - 1) * limit;
        if (this.mode === 'supabase') {
            const { data, count, error } = await supabaseAdmin
                .from('admin_audit_logs')
                .select('*', { count: 'exact' })
                .order('created_at', { ascending: false })
                .range(offset, offset + limit - 1);
            if (error) throw new AppError(500, 'AUDIT_FETCH_FAILED', error.message);
            return { items: data || [], total: count || 0, page, totalPages: Math.max(1, Math.ceil((count || 0) / limit)) };
        }
        return {
            items: this.mem.auditLogs.slice(offset, offset + limit),
            total: this.mem.auditLogs.length,
            page,
            totalPages: Math.max(1, Math.ceil(this.mem.auditLogs.length / limit))
        };
    }
}

module.exports = new DataStore();
module.exports.COSTUMES = COSTUMES;
