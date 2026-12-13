const express = require('express');
const challengeController = require('../controllers/challengeController');
const { optionalAuth, requireAuth } = require('../middleware/auth');

const router = express.Router();

router.get('/daily', optionalAuth, challengeController.getDailyChallenges);
router.post('/daily/:id/claim', requireAuth, challengeController.claimDailyChallenge);

module.exports = router;
