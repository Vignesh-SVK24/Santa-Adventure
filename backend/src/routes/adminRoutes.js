const express = require('express');
const adminController = require('../controllers/adminController');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const { validateBody, validateQuery } = require('../middleware/validate');
const {
    adminPlayersQuerySchema,
    adminScoresQuerySchema,
    adminActionReasonSchema,
    historyQuerySchema,
    paginationQuerySchema
} = require('../validation/schemas');

const router = express.Router();

router.use(requireAuth, requireAdmin);

router.get('/overview', adminController.getOverview);
router.get('/players', validateQuery(adminPlayersQuerySchema), adminController.listPlayers);
router.get('/players/:id/history', validateQuery(historyQuerySchema), adminController.getPlayerHistory);
router.post('/players/:id/suspend', validateBody(adminActionReasonSchema), adminController.suspendPlayer);
router.post('/players/:id/restore', validateBody(adminActionReasonSchema), adminController.restorePlayer);
router.get('/scores', validateQuery(adminScoresQuerySchema), adminController.listScores);
router.post('/scores/:id/invalidate', validateBody(adminActionReasonSchema), adminController.invalidateScore);
router.get('/analytics', adminController.getAnalytics);
router.get('/audit-logs', validateQuery(paginationQuerySchema), adminController.getAuditLogs);

module.exports = router;
