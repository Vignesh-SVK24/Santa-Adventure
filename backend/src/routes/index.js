const express = require('express');
const { z } = require('zod');
const store = require('../db/store');
const { supabaseAdmin } = require('../db/supabase');
const { sanitizeString } = require('../utils/security');
const { validateBody } = require('../middleware/validate');
const { generalLimiter } = require('../middleware/rateLimit');
const authRoutes = require('./authRoutes');
const gameRoutes = require('./gameRoutes');
const playerRoutes = require('./playerRoutes');
const leaderboardRoutes = require('./leaderboardRoutes');
const challengeRoutes = require('./challengeRoutes');
const adminRoutes = require('./adminRoutes');

const router = express.Router();

const clientErrorSchema = z.object({
    message: z.string().max(300),
    source: z.string().max(150).optional().default('unknown'),
    line: z.number().int().min(0).max(100000).optional().default(0)
});

router.get('/health', async (_req, res) => {
    let dbStatus = 'memory';
    if (store.mode === 'supabase' && supabaseAdmin) {
        try {
            const { error } = await supabaseAdmin.from('achievements').select('id').limit(1);
            dbStatus = error ? 'degraded' : 'connected';
        } catch {
            dbStatus = 'unreachable';
        }
    }

    const healthy = dbStatus === 'memory' || dbStatus === 'connected';
    res.status(healthy ? 200 : 503).json({
        ok: healthy,
        data: {
            status: healthy ? 'healthy' : 'degraded',
            storageMode: store.mode,
            database: dbStatus,
            uptimeSec: Math.floor(process.uptime()),
            timestamp: new Date().toISOString()
        }
    });
});

router.post('/diagnostics/client-error', generalLimiter, validateBody(clientErrorSchema), (req, res) => {
    const { message, source, line } = req.validatedBody;
    if (process.env.NODE_ENV !== 'test') {
        console.error(JSON.stringify({
            timestamp: new Date().toISOString(),
            level: 'CLIENT_ERROR',
            message: sanitizeString(message, 300),
            source: sanitizeString(source, 150),
            line
        }));
    }
    res.status(202).json({ ok: true, data: { recorded: true } });
});

router.use('/auth', authRoutes);
router.use('/game', gameRoutes);
router.use('/player', playerRoutes);
router.use('/leaderboard', leaderboardRoutes);
router.use('/challenges', challengeRoutes);
router.use('/admin', adminRoutes);

module.exports = router;
