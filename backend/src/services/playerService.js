const store = require('../db/store');
const { sanitizeString } = require('../utils/security');

async function getProfile(playerId) {
    const [profile, statistics] = await Promise.all([
        store.getProfile(playerId),
        store.getStatistics(playerId)
    ]);
    const costumes = await store.getUnlockedCostumes(playerId, statistics.level || 1);
    return { profile, statistics, costumes };
}

async function updateProfile(playerId, payload) {
    const cleanUpdates = {};
    if (payload.username !== undefined) cleanUpdates.username = sanitizeString(payload.username, 24);
    if (payload.displayName !== undefined) cleanUpdates.displayName = sanitizeString(payload.displayName, 32);
    if (payload.avatarUrl !== undefined) cleanUpdates.avatarUrl = payload.avatarUrl;
    return store.updateProfile(playerId, cleanUpdates);
}

async function getStatistics(playerId) {
    return store.getStatistics(playerId);
}

async function getAchievements(playerId) {
    return store.getPlayerAchievements(playerId);
}

async function selectCostume(playerId, costumeId) {
    return store.selectCostume(playerId, costumeId);
}

module.exports = {
    getProfile,
    updateProfile,
    getStatistics,
    getAchievements,
    selectCostume
};
