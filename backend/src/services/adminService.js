const store = require('../db/store');

async function getOverview() {
    return store.getAdminOverview();
}

async function listPlayers(query) {
    return store.getAdminPlayers(query);
}

async function getPlayerHistory(playerId, query) {
    return store.getGameHistory(playerId, query);
}

async function suspendPlayer(adminId, targetPlayerId, reason) {
    return store.setPlayerSuspension({ adminId, targetPlayerId, suspend: true, reason });
}

async function restorePlayer(adminId, targetPlayerId, reason) {
    return store.setPlayerSuspension({ adminId, targetPlayerId, suspend: false, reason });
}

async function listScores(query) {
    return store.getAdminScores(query);
}

async function invalidateScore(adminId, scoreId, reason) {
    return store.invalidateScore({ adminId, scoreId, reason });
}

async function getAnalytics() {
    return store.getAdminAnalytics();
}

async function getAuditLogs(query) {
    return store.getAdminAuditLogs(query);
}

module.exports = {
    getOverview,
    listPlayers,
    getPlayerHistory,
    suspendPlayer,
    restorePlayer,
    listScores,
    invalidateScore,
    getAnalytics,
    getAuditLogs
};
