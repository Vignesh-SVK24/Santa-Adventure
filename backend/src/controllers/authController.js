const authService = require('../services/authService');

async function register(req, res, next) {
    try {
        const data = await authService.registerPlayer(req.validatedBody);
        res.status(201).json({ ok: true, data });
    } catch (err) {
        next(err);
    }
}

async function login(req, res, next) {
    try {
        const data = await authService.loginPlayer(req.validatedBody);
        res.status(200).json({ ok: true, data });
    } catch (err) {
        next(err);
    }
}

async function me(req, res, next) {
    try {
        const data = await authService.getCurrentPlayer(req.user);
        res.status(200).json({ ok: true, data });
    } catch (err) {
        next(err);
    }
}

async function logout(req, res, next) {
    try {
        const data = await authService.logoutPlayer(req.accessToken);
        res.status(200).json({ ok: true, data });
    } catch (err) {
        next(err);
    }
}

async function resetPassword(req, res, next) {
    try {
        const data = await authService.resetPassword(req.validatedBody.email);
        res.status(200).json({ ok: true, data });
    } catch (err) {
        next(err);
    }
}

module.exports = {
    register,
    login,
    me,
    logout,
    resetPassword
};
