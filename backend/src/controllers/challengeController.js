const store = require('../db/store');

async function getDailyChallenges(req, res, next) {
    try {
        const data = await store.getDailyChallenges(req.user ? req.user.id : null);
        res.status(200).json({ ok: true, data });
    } catch (err) {
        next(err);
    }
}

async function claimDailyChallenge(req, res, next) {
    try {
        const data = await store.claimDailyChallenge(req.user.id, req.params.id);
        res.status(200).json({ ok: true, data });
    } catch (err) {
        next(err);
    }
}

module.exports = {
    getDailyChallenges,
    claimDailyChallenge
};
