const express = require('express');
const leaderboardController = require('../controllers/leaderboardController');
const { optionalAuth } = require('../middleware/auth');
const { validateQuery } = require('../middleware/validate');
const { leaderboardQuerySchema } = require('../validation/schemas');

const router = express.Router();

router.get('/global', optionalAuth, validateQuery(leaderboardQuerySchema), leaderboardController.getGlobal);
router.get('/all-time', optionalAuth, validateQuery(leaderboardQuerySchema), leaderboardController.getAllTime);
router.get('/weekly', optionalAuth, validateQuery(leaderboardQuerySchema), leaderboardController.getWeekly);
router.get('/daily', optionalAuth, validateQuery(leaderboardQuerySchema), leaderboardController.getDaily);

module.exports = router;
