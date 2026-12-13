const express = require('express');
const gameController = require('../controllers/gameController');
const { optionalAuth, requireAuth } = require('../middleware/auth');
const { gameSubmitLimiter } = require('../middleware/rateLimit');
const { validateBody, validateQuery } = require('../middleware/validate');
const { startSessionSchema, finishSessionSchema, historyQuerySchema } = require('../validation/schemas');

const router = express.Router();

router.post('/session/start', optionalAuth, gameSubmitLimiter, validateBody(startSessionSchema), gameController.startSession);
router.post('/session/finish', optionalAuth, gameSubmitLimiter, validateBody(finishSessionSchema), gameController.finishSession);
router.get('/history', requireAuth, validateQuery(historyQuerySchema), gameController.getHistory);
router.get('/stats', requireAuth, gameController.getStats);

module.exports = router;
