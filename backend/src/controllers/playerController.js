const playerService = require('../services/playerService');

async function getProfile(req, res, next) {
    try {
        const data = await playerService.getProfile(req.user.id);
        res.status(200).json({ ok: true, data });
    } catch (err) {
        next(err);
    }
}

async function updateProfile(req, res, next) {
    try {
        const profile = await playerService.updateProfile(req.user.id, req.validatedBody);
        res.status(200).json({ ok: true, data: { profile } });
    } catch (err) {
        next(err);
    }
}

async function getStatistics(req, res, next) {
    try {
        const statistics = await playerService.getStatistics(req.user.id);
        res.status(200).json({ ok: true, data: { statistics } });
    } catch (err) {
        next(err);
    }
}

async function getAchievements(req, res, next) {
    try {
        const achievements = await playerService.getAchievements(req.user.id);
        res.status(200).json({ ok: true, data: { achievements } });
    } catch (err) {
        next(err);
    }
}

async function selectCostume(req, res, next) {
    try {
        const statistics = await playerService.selectCostume(req.user.id, req.validatedBody.costumeId);
        res.status(200).json({ ok: true, data: { statistics } });
    } catch (err) {
        next(err);
    }
}

module.exports = {
    getProfile,
    updateProfile,
    getStatistics,
    getAchievements,
    selectCostume
};
