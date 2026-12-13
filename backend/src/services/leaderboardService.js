const store = require('../db/store');

async function getLeaderboard({ scope, page, limit, search, currentPlayerId }) {
    return store.getLeaderboard({ scope, page, limit, search, currentPlayerId });
}

module.exports = {
    getLeaderboard
};
