const path = require('path');
const dotenv = require('dotenv');
const { z } = require('zod');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const envSchema = z.object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(3001),
    CORS_ORIGINS: z.string().default('http://localhost:8765,http://127.0.0.1:8765'),
    SUPABASE_URL: z.string().optional().default(''),
    SUPABASE_ANON_KEY: z.string().optional().default(''),
    SUPABASE_SERVICE_ROLE_KEY: z.string().optional().default(''),
    GAME_SESSION_SECRET: z.string().min(16).default('dev-santa-session-secret-change-in-production'),
    RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(900000),
    RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().positive().default(120)
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
    console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
    process.exit(1);
}

const data = parsed.data;
const isSupabaseConfigured = Boolean(
    data.SUPABASE_URL &&
    data.SUPABASE_ANON_KEY &&
    data.SUPABASE_SERVICE_ROLE_KEY &&
    !data.SUPABASE_URL.includes('your-project-ref')
);

module.exports = {
    nodeEnv: data.NODE_ENV,
    port: data.PORT,
    corsOrigins: data.CORS_ORIGINS.split(',').map(o => o.trim()).filter(Boolean),
    supabase: {
        url: data.SUPABASE_URL,
        anonKey: data.SUPABASE_ANON_KEY,
        serviceRoleKey: data.SUPABASE_SERVICE_ROLE_KEY,
        configured: isSupabaseConfigured
    },
    gameSessionSecret: data.GAME_SESSION_SECRET,
    rateLimit: {
        windowMs: data.RATE_LIMIT_WINDOW_MS,
        max: data.RATE_LIMIT_MAX_REQUESTS
    }
};
