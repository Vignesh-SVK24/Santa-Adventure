const store = require('../db/store');
const { sanitizeString } = require('../utils/security');

async function registerPlayer({ email, password, username, displayName }) {
    const cleanDisplayName = displayName ? sanitizeString(displayName, 32) : undefined;
    const result = await store.register({ email, password, username, displayName: cleanDisplayName });
    let profile = null;
    if (result.user && !result.requiresEmailConfirmation) {
        profile = await store.getProfile(result.user.id).catch(() => null);
    }
    return { ...result, profile };
}

async function loginPlayer({ email, password }) {
    const result = await store.login({ email, password });
    const [profile, statistics] = await Promise.all([
        store.getProfile(result.user.id).catch(() => null),
        store.getStatistics(result.user.id).catch(() => null)
    ]);
    return { ...result, profile, statistics };
}

async function getCurrentPlayer(user) {
    const [profile, statistics] = await Promise.all([
        store.getProfile(user.id),
        store.getStatistics(user.id)
    ]);
    return { user, profile, statistics };
}

async function logoutPlayer(accessToken) {
    await store.logout(accessToken);
    return { loggedOut: true };
}

async function resetPassword(email) {
    return store.requestPasswordReset(email);
}

module.exports = {
    registerPlayer,
    loginPlayer,
    getCurrentPlayer,
    logoutPlayer,
    resetPassword
};
