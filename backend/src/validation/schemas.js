const { z } = require('zod');

const registerSchema = z.object({
    email: z.string().trim().email('Valid email is required').max(120),
    password: z.string().min(8, 'Password must be at least 8 characters').max(128),
    username: z.string().trim().min(3).max(24).regex(/^[a-zA-Z0-9_]+$/, 'Username may only contain letters, numbers, and underscores').optional(),
    displayName: z.string().trim().min(1).max(32).optional()
});

const loginSchema = z.object({
    email: z.string().trim().email('Valid email is required').max(120),
    password: z.string().min(1, 'Password is required').max(128)
});

const passwordResetSchema = z.object({
    email: z.string().trim().email('Valid email is required').max(120)
});

const startSessionSchema = z.object({
    clientVersion: z.string().trim().max(24).optional().default('2.0.0')
});

const checkpointEventSchema = z.object({
    t: z.number().min(0).max(7200),
    type: z.enum(['candy_milestone', 'gift', 'distance_milestone']),
    val: z.number().min(0).max(1000000)
});

const finishSessionSchema = z.object({
    sessionId: z.string().uuid('Invalid sessionId'),
    sessionToken: z.string().min(20).max(256),
    score: z.number().int().min(0).max(5000000),
    candies: z.number().int().min(0).max(50000),
    gifts: z.number().int().min(0).max(10000),
    distance: z.number().min(0).max(500000),
    duration: z.number().min(0.5).max(7200),
    maxMultiplier: z.number().min(1).max(5).optional().default(1),
    maxCombo: z.number().int().min(0).max(10000).optional().default(0),
    events: z.array(checkpointEventSchema).max(100).optional().default([])
});

const avatarValueSchema = z.string().max(210000).refine((val) => {
    if (val.startsWith('preset:')) {
        return ['preset:santa', 'preset:elf', 'preset:snowman', 'preset:reindeer', 'preset:penguin'].includes(val);
    }
    if (val.startsWith('data:image/')) {
        return /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(val);
    }
    try {
        const u = new URL(val);
        return u.protocol === 'https:' || u.protocol === 'http:';
    } catch {
        return false;
    }
}, 'Invalid avatar format (must be preset, HTTPS URL, or PNG/JPEG/WebP <= 150KB)');

const updateProfileSchema = z.object({
    username: z.string().trim().min(3).max(24).regex(/^[a-zA-Z0-9_]+$/).optional(),
    displayName: z.string().trim().min(1).max(32).optional(),
    avatarUrl: avatarValueSchema.nullable().optional()
}).refine(data => Object.keys(data).length > 0, {
    message: 'At least one profile field must be provided'
});

const costumeSelectSchema = z.object({
    costumeId: z.enum(['classic', 'frost_blue', 'emerald_elf', 'royal_gold'])
});

const paginationQuerySchema = z.object({
    page: z.coerce.number().int().min(1).max(500).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20)
});

const leaderboardQuerySchema = z.object({
    page: z.coerce.number().int().min(1).max(100).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(15),
    search: z.string().trim().max(32).optional().default('')
});

const historyQuerySchema = z.object({
    page: z.coerce.number().int().min(1).max(200).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
    status: z.enum(['all', 'verified', 'rejected']).default('all')
});

const adminPlayersQuerySchema = z.object({
    page: z.coerce.number().int().min(1).max(200).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(15),
    search: z.string().trim().max(40).optional().default('')
});

const adminScoresQuerySchema = z.object({
    page: z.coerce.number().int().min(1).max(200).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(15),
    status: z.enum(['all', 'verified', 'rejected', 'flagged']).default('all')
});

const adminActionReasonSchema = z.object({
    reason: z.string().trim().min(3, 'Reason must be at least 3 characters').max(240)
});

module.exports = {
    registerSchema,
    loginSchema,
    passwordResetSchema,
    startSessionSchema,
    finishSessionSchema,
    updateProfileSchema,
    costumeSelectSchema,
    paginationQuerySchema,
    leaderboardQuerySchema,
    historyQuerySchema,
    adminPlayersQuerySchema,
    adminScoresQuerySchema,
    adminActionReasonSchema
};
