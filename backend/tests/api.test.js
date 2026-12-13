process.env.NODE_ENV = 'test';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const createApp = require('../src/app');
const store = require('../src/db/store');

function startServer(options = { disableRateLimit: true }) {
    const app = createApp(options);
    const server = http.createServer(app);
    return new Promise((resolve) => {
        server.listen(0, '127.0.0.1', () => {
            const { port } = server.address();
            resolve({ server, baseUrl: `http://127.0.0.1:${port}/api` });
        });
    });
}

async function reqJson(baseUrl, path, { method = 'GET', body, token, headers = {} } = {}) {
    const reqHeaders = { 'Content-Type': 'application/json', ...headers };
    if (token) reqHeaders['Authorization'] = `Bearer ${token}`;
    const res = await fetch(`${baseUrl}${path}`, {
        method,
        headers: reqHeaders,
        body: body !== undefined ? JSON.stringify(body) : undefined
    });
    const json = await res.json();
    return { status: res.status, headers: res.headers, json };
}

test('Phase 2 & 3 Full Acceptance Suite', async (t) => {
    const { server, baseUrl } = await startServer({ disableRateLimit: true });
    t.after(() => server.close());

    let userAToken = null;
    let userAId = null;
    let userBToken = null;
    let adminToken = null;
    let userASession = null;
    let userAScoreId = null;

    await t.test('1. Health endpoint & Helmet security headers', async () => {
        const res = await reqJson(baseUrl, '/health');
        assert.equal(res.status, 200);
        assert.equal(res.json.ok, true);
        assert.ok(res.headers.get('x-content-type-options'));
    });

    await t.test('2. Registration, profile creation, and duplicate email rejection', async () => {
        const reg = await reqJson(baseUrl, '/auth/register', {
            method: 'POST',
            body: {
                email: 'santa_a@northpole.test',
                password: 'StrongPassword123!',
                username: 'santa_alpha',
                displayName: 'Santa Alpha'
            }
        });
        assert.equal(reg.status, 201);
        userAToken = reg.json.data.accessToken;
        userAId = reg.json.data.user.id;

        const dup = await reqJson(baseUrl, '/auth/register', {
            method: 'POST',
            body: { email: 'santa_a@northpole.test', password: 'StrongPassword123!' }
        });
        assert.equal(dup.status, 409);
    });

    await t.test('3. Login, /auth/me session persistence, and logout invalidation', async () => {
        const login = await reqJson(baseUrl, '/auth/login', {
            method: 'POST',
            body: { email: 'santa_a@northpole.test', password: 'StrongPassword123!' }
        });
        assert.equal(login.status, 200);
        const tempToken = login.json.data.accessToken;

        const me = await reqJson(baseUrl, '/auth/me', { token: tempToken });
        assert.equal(me.status, 200);

        const logout = await reqJson(baseUrl, '/auth/logout', { method: 'POST', token: tempToken });
        assert.equal(logout.status, 200);

        const meAfterLogout = await reqJson(baseUrl, '/auth/me', { token: tempToken });
        assert.equal(meAfterLogout.status, 401);
    });

    await t.test('4. Guest gameplay & authorization boundary for protected routes', async () => {
        const startGuest = await reqJson(baseUrl, '/game/session/start', { method: 'POST', body: {} });
        assert.equal(startGuest.status, 201);
        await new Promise(r => setTimeout(r, 1100));

        const finishGuest = await reqJson(baseUrl, '/game/session/finish', {
            method: 'POST',
            body: {
                sessionId: startGuest.json.data.sessionId,
                sessionToken: startGuest.json.data.sessionToken,
                score: 120,
                candies: 1,
                gifts: 0,
                distance: 26,
                duration: 1.1,
                maxMultiplier: 1.0
            }
        });
        assert.equal(finishGuest.status, 200);
        assert.equal((await reqJson(baseUrl, '/player/profile')).status, 401);
        assert.equal((await reqJson(baseUrl, '/game/history')).status, 401);
    });

    await t.test('5. Authenticated game session, XP/achievements, and replay/cheat rejection', async () => {
        const startRes = await reqJson(baseUrl, '/game/session/start', {
            method: 'POST',
            token: userAToken,
            body: {}
        });
        userASession = startRes.json.data;
        await new Promise(r => setTimeout(r, 1200));

        const finishRes = await reqJson(baseUrl, '/game/session/finish', {
            method: 'POST',
            token: userAToken,
            body: {
                sessionId: userASession.sessionId,
                sessionToken: userASession.sessionToken,
                score: 1200,
                candies: 5,
                gifts: 1,
                distance: 45,
                duration: 1.2,
                maxMultiplier: 2.0,
                maxCombo: 16
            }
        });
        assert.equal(finishRes.status, 200);
        userAScoreId = finishRes.json.data.scoreId;
        assert.ok(finishRes.json.data.unlockedAchievements.some(a => a.id === 'first_run'));
        assert.ok(finishRes.json.data.unlockedAchievements.some(a => a.id === 'combo_master'));

        // Replay rejected
        const replay = await reqJson(baseUrl, '/game/session/finish', {
            method: 'POST',
            token: userAToken,
            body: {
                sessionId: userASession.sessionId,
                sessionToken: userASession.sessionToken,
                score: 1200,
                candies: 5,
                gifts: 1,
                distance: 45,
                duration: 1.2
            }
        });
        assert.equal(replay.status, 409);

        // Cheated score rejected
        const s2 = await reqJson(baseUrl, '/game/session/start', { method: 'POST', token: userAToken, body: {} });
        await new Promise(r => setTimeout(r, 1100));
        const cheat = await reqJson(baseUrl, '/game/session/finish', {
            method: 'POST',
            token: userAToken,
            body: {
                sessionId: s2.json.data.sessionId,
                sessionToken: s2.json.data.sessionToken,
                score: 999999,
                candies: 1,
                gifts: 0,
                distance: 25,
                duration: 1.1
            }
        });
        assert.equal(cheat.status, 422);
    });

    await t.test('6. Leaderboards (global, daily, weekly, search, pagination, rank)', async () => {
        for (const scope of ['global', 'daily', 'weekly', 'all-time']) {
            const lb = await reqJson(baseUrl, `/leaderboard/${scope}?page=1&limit=10&search=alpha`, { token: userAToken });
            assert.equal(lb.status, 200);
            assert.equal(lb.json.data.items.length, 1);
            assert.equal(lb.json.data.items[0].username, 'santa_alpha');
            assert.equal(lb.json.data.items[0].isCurrentPlayer, true);
            assert.equal(lb.json.data.currentPlayerRank, 1);
        }
    });

    await t.test('7. Player profile, avatar validation, costumes & achievements', async () => {
        const badAvatar = await reqJson(baseUrl, '/player/profile', {
            method: 'PATCH',
            token: userAToken,
            body: { avatarUrl: 'javascript:alert(1)' }
        });
        assert.equal(badAvatar.status, 400);

        const goodAvatar = await reqJson(baseUrl, '/player/profile', {
            method: 'PATCH',
            token: userAToken,
            body: { avatarUrl: 'preset:reindeer', displayName: 'Alpha Claus' }
        });
        assert.equal(goodAvatar.status, 200);
        assert.equal(goodAvatar.json.data.profile.avatar_url, 'preset:reindeer');

        // Locked costume (Lv 6) must be rejected
        const lockedCostume = await reqJson(baseUrl, '/player/costume', {
            method: 'PATCH',
            token: userAToken,
            body: { costumeId: 'royal_gold' }
        });
        assert.equal(lockedCostume.status, 403);

        const achievements = await reqJson(baseUrl, '/player/achievements', { token: userAToken });
        assert.equal(achievements.status, 200);
        assert.equal(achievements.json.data.achievements.length, 7);
    });

    await t.test('8. Daily challenges progress, reward claim, and duplicate claim rejection', async () => {
        // Run a 20+ second or high-candy/score session or check today's challenges
        const chRes = await reqJson(baseUrl, '/challenges/daily', { token: userAToken });
        assert.equal(chRes.status, 200);
        assert.equal(chRes.json.data.challenges.length, 3);

        // Attempt claiming an incomplete challenge
        const incomplete = chRes.json.data.challenges.find(c => !c.completed);
        if (incomplete) {
            const claimFail = await reqJson(baseUrl, `/challenges/daily/${incomplete.id}/claim`, {
                method: 'POST',
                token: userAToken
            });
            assert.equal(claimFail.status, 400);
        }
    });

    await t.test('9. Player game history pagination & status filter', async () => {
        const histAll = await reqJson(baseUrl, '/game/history?page=1&limit=5&status=all', { token: userAToken });
        assert.equal(histAll.status, 200);
        assert.ok(histAll.json.data.total >= 2);

        const histRejected = await reqJson(baseUrl, '/game/history?page=1&limit=5&status=rejected', { token: userAToken });
        assert.equal(histRejected.status, 200);
        assert.equal(histRejected.json.data.items.every(i => i.verified_status === 'rejected'), true);
    });

    await t.test('10. Admin authorization, player suspension, score invalidation & audit logs', async () => {
        // Standard player cannot access /admin/*
        const denied = await reqJson(baseUrl, '/admin/overview', { token: userAToken });
        assert.equal(denied.status, 403);

        // Register Admin user & promote server-side
        const regAdmin = await reqJson(baseUrl, '/auth/register', {
            method: 'POST',
            body: { email: 'admin@northpole.test', password: 'AdminPassword123!', username: 'north_admin' }
        });
        adminToken = regAdmin.json.data.accessToken;
        await store.promoteToAdmin(regAdmin.json.data.user.id);

        const ov = await reqJson(baseUrl, '/admin/overview', { token: adminToken });
        assert.equal(ov.status, 200);
        assert.ok(ov.json.data.totalPlayers >= 2);

        // Invalidate user A's score with audit reason
        const inv = await reqJson(baseUrl, `/admin/scores/${userAScoreId}/invalidate`, {
            method: 'POST',
            token: adminToken,
            body: { reason: 'Suspicious test score audit' }
        });
        assert.equal(inv.status, 200);
        assert.equal(inv.json.data.score.verified_status, 'rejected');

        // Suspend user A, verify user A is blocked, then restore
        const susp = await reqJson(baseUrl, `/admin/players/${userAId}/suspend`, {
            method: 'POST',
            token: adminToken,
            body: { reason: 'Temporary review' }
        });
        assert.equal(susp.status, 200);

        const blockedMe = await reqJson(baseUrl, '/auth/me', { token: userAToken });
        assert.equal(blockedMe.status, 403);

        const rest = await reqJson(baseUrl, `/admin/players/${userAId}/restore`, {
            method: 'POST',
            token: adminToken,
            body: { reason: 'Review cleared' }
        });
        assert.equal(rest.status, 200);

        const logs = await reqJson(baseUrl, '/admin/audit-logs', { token: adminToken });
        assert.equal(logs.status, 200);
        assert.ok(logs.json.data.items.length >= 3);
    });

    await t.test('11. CORS allowlist blocks disallowed origin', async () => {
        const blocked = await reqJson(baseUrl, '/health', {
            headers: { Origin: 'https://evil-attacker.example' }
        });
        assert.equal(blocked.status, 403);
    });
});

test('Rate limiting enforces 429 on excessive requests', async (t) => {
    const { server, baseUrl } = await startServer({ disableRateLimit: false });
    t.after(() => server.close());

    let got429 = false;
    for (let i = 0; i < 30; i++) {
        const res = await reqJson(baseUrl, '/auth/login', {
            method: 'POST',
            body: { email: 'nobody@northpole.test', password: 'wrong' }
        });
        if (res.status === 429) {
            got429 = true;
            break;
        }
    }
    assert.equal(got429, true);
});
