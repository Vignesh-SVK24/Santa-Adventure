const gameService = require('../services/gameService');

async function startSession(req, res, next) {
    try {
        const playerId = req.user ? req.user.id : null;
        const data = await gameService.startSession(playerId);
        res.status(201).json({ ok: true, data });
    } catch (err) {
        next(err);
    }
}

async function finishSession(req, res, next) {
    try {
        const playerId = req.user ? req.user.id : null;
        const data = await gameService.finishSession({
            playerId,
            payload: req.validatedBody,
            ip: req.ip
        });
        res.status(200).json({ ok: true, data });
    } catch (err) {
        next(err);
    }
}

async function getHistory(req, res, next) {
    try {
        const history = await gameService.getHistory(req.user.id, req.validatedQuery);
        res.status(200).json({ ok: true, data: history });
    } catch (err) {
        next(err);
    }
}

async function getStats(req, res, next) {
    try {
        const statistics = await gameService.getStats(req.user.id);
        res.status(200).json({ ok: true, data: { statistics } });
    } catch (err) {
        next(err);
    }
}

module.exports = {
    startSession,
    finishSession,
    getHistory,
    getStats
};
