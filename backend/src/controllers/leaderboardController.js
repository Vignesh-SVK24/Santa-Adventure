const leaderboardService = require('../services/leaderboardService');

function buildHandler(scope) {
    return async (req, res, next) => {
        try {
            const data = await leaderboardService.getLeaderboard({
                scope,
                page: req.validatedQuery.page,
                limit: req.validatedQuery.limit,
                search: req.validatedQuery.search,
                currentPlayerId: req.user ? req.user.id : null
            });
            res.status(200).json({ ok: true, data });
        } catch (err) {
            next(err);
        }
    };
}

module.exports = {
    getGlobal: buildHandler('global'),
    getAllTime: buildHandler('all-time'),
    getDaily: buildHandler('daily'),
    getWeekly: buildHandler('weekly')
};
