const adminService = require('../services/adminService');

async function getOverview(_req, res, next) {
    try {
        const data = await adminService.getOverview();
        res.status(200).json({ ok: true, data });
    } catch (err) {
        next(err);
    }
}

async function listPlayers(req, res, next) {
    try {
        const data = await adminService.listPlayers(req.validatedQuery);
        res.status(200).json({ ok: true, data });
    } catch (err) {
        next(err);
    }
}

async function getPlayerHistory(req, res, next) {
    try {
        const data = await adminService.getPlayerHistory(req.params.id, req.validatedQuery);
        res.status(200).json({ ok: true, data });
    } catch (err) {
        next(err);
    }
}

async function suspendPlayer(req, res, next) {
    try {
        const profile = await adminService.suspendPlayer(req.user.id, req.params.id, req.validatedBody.reason);
        res.status(200).json({ ok: true, data: { profile } });
    } catch (err) {
        next(err);
    }
}

async function restorePlayer(req, res, next) {
    try {
        const profile = await adminService.restorePlayer(req.user.id, req.params.id, req.validatedBody.reason);
        res.status(200).json({ ok: true, data: { profile } });
    } catch (err) {
        next(err);
    }
}

async function listScores(req, res, next) {
    try {
        const data = await adminService.listScores(req.validatedQuery);
        res.status(200).json({ ok: true, data });
    } catch (err) {
        next(err);
    }
}

async function invalidateScore(req, res, next) {
    try {
        const score = await adminService.invalidateScore(req.user.id, req.params.id, req.validatedBody.reason);
        res.status(200).json({ ok: true, data: { score } });
    } catch (err) {
        next(err);
    }
}

async function getAnalytics(_req, res, next) {
    try {
        const data = await adminService.getAnalytics();
        res.status(200).json({ ok: true, data });
    } catch (err) {
        next(err);
    }
}

async function getAuditLogs(req, res, next) {
    try {
        const data = await adminService.getAuditLogs(req.validatedQuery);
        res.status(200).json({ ok: true, data });
    } catch (err) {
        next(err);
    }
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
