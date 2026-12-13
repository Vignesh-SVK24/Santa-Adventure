const express = require('express');
const playerController = require('../controllers/playerController');
const { requireAuth } = require('../middleware/auth');
const { validateBody } = require('../middleware/validate');
const { updateProfileSchema, costumeSelectSchema } = require('../validation/schemas');

const router = express.Router();

router.get('/profile', requireAuth, playerController.getProfile);
router.patch('/profile', requireAuth, validateBody(updateProfileSchema), playerController.updateProfile);
router.get('/statistics', requireAuth, playerController.getStatistics);
router.get('/achievements', requireAuth, playerController.getAchievements);
router.patch('/costume', requireAuth, validateBody(costumeSelectSchema), playerController.selectCostume);

module.exports = router;
