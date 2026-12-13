const crypto = require('crypto');
const store = require('../db/store');
const { createSessionCredentials, verifySessionToken, logSecurityEvent } = require('../utils/security');
const { validateGameResult } = require('../utils/scoreValidator');
const { AppError } = require('../middleware/errorHandler');

async function startSession(playerId = null) {
    const sessionId = crypto.randomUUID();
    const sessionIdentifier = `sr_${Date.now().toString(36)}_${crypto.randomBytes(6).toString('hex')}`;
    const { token, tokenHash } = createSessionCredentials(sessionId, playerId);

    const session = await store.createGameSession({
        id: sessionId,
        playerId,
        sessionIdentifier,
        tokenHash
    });

    return {
        sessionId: session.id,
        sessionIdentifier: session.session_identifier,
        sessionToken: token,
        startTime: session.start_time,
        isGuest: !playerId
    };
}

async function finishSession({ playerId, payload, ip }) {
    const session = await store.getGameSession(payload.sessionId);
    if (!session) {
        logSecurityEvent('UNKNOWN_SESSION_SUBMIT', { sessionId: payload.sessionId, ip });
        throw new AppError(404, 'SESSION_NOT_FOUND', 'Game session not found');
    }

    if (session.player_id && session.player_id !== playerId) {
        logSecurityEvent('SESSION_OWNERSHIP_MISMATCH', {
            sessionId: payload.sessionId,
            sessionOwner: session.player_id,
            requester: playerId || 'guest',
            ip
        });
        throw new AppError(403, 'FORBIDDEN_SESSION', 'You are not authorized to submit this game session');
    }

    if (session.status !== 'active') {
        logSecurityEvent('DUPLICATE_OR_INACTIVE_SESSION', {
            sessionId: payload.sessionId,
            status: session.status,
            ip
        });
        throw new AppError(409, 'SESSION_ALREADY_COMPLETED', 'This game session has already been finalized');
    }

    if (!verifySessionToken(payload.sessionToken, session.token_hash)) {
        logSecurityEvent('INVALID_SESSION_TOKEN', { sessionId: payload.sessionId, ip });
        throw new AppError(403, 'INVALID_SESSION_TOKEN', 'Invalid game session token');
    }

    const serverElapsedSec = (Date.now() - new Date(session.start_time).getTime()) / 1000;
    const validation = validateGameResult(payload, serverElapsedSec);

    if (!validation.valid) {
        await store.completeGameSession(session.id, 'rejected');
        await store.saveGameScore({
            playerId: session.player_id,
            sessionId: session.id,
            score: payload.score,
            candies: payload.candies,
            gifts: payload.gifts,
            distance: payload.distance,
            duration: payload.duration,
            maxCombo: payload.maxCombo || 0,
            verifiedStatus: 'rejected'
        }).catch(() => {});

        logSecurityEvent('SCORE_VALIDATION_REJECTED', {
            sessionId: session.id,
            playerId: playerId || 'guest',
            reasons: validation.reasons,
            submitted: { score: payload.score, distance: payload.distance, duration: payload.duration },
            ip
        });
        throw new AppError(422, 'SCORE_REJECTED', 'Submitted run failed server verification', validation.reasons);
    }

    await store.completeGameSession(session.id, 'completed');

    const savedScore = await store.saveGameScore({
        playerId: session.player_id,
        sessionId: session.id,
        score: payload.score,
        candies: payload.candies,
        gifts: payload.gifts,
        distance: payload.distance,
        duration: payload.duration,
        maxCombo: payload.maxCombo || 0,
        verifiedStatus: 'verified'
    });

    let updatedStats = null;
    let unlockedAchievements = [];
    if (session.player_id) {
        updatedStats = await store.updatePlayerStatistics(session.player_id, {
            score: payload.score,
            candies: payload.candies,
            gifts: payload.gifts,
            distance: payload.distance,
            maxCombo: payload.maxCombo || 0
        });
        unlockedAchievements = await store.evaluateAchievements(
            session.player_id,
            updatedStats,
            payload.distance,
            payload.maxCombo || 0
        );
        await store.updateDailyChallengesProgress(session.player_id, {
            candies: payload.candies,
            gifts: payload.gifts,
            distance: payload.distance,
            score: payload.score,
            duration: payload.duration
        });
    }

    return {
        accepted: true,
        verifiedStatus: savedScore.verified_status,
        scoreId: savedScore.id,
        statistics: updatedStats,
        unlockedAchievements
    };
}

async function getHistory(playerId, query) {
    return store.getGameHistory(playerId, query);
}

async function getStats(playerId) {
    return store.getStatistics(playerId);
}

module.exports = {
    startSession,
    finishSession,
    getHistory,
    getStats
};
