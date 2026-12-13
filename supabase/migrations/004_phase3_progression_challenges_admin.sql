-- ============================================================================
-- Migration 004: Phase 3 Progression, Daily Challenges, Rewards & Admin Audit
-- ============================================================================

-- 1. Extend profiles with server-controlled role & suspension fields
ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'player' CHECK (role IN ('player', 'admin')),
    ADD COLUMN IF NOT EXISTS is_suspended BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS suspended_reason TEXT NULL;

-- 2. Extend player_statistics with XP, Level, Best Combo & Selected Costume
ALTER TABLE public.player_statistics
    ADD COLUMN IF NOT EXISTS xp INTEGER NOT NULL DEFAULT 0 CHECK (xp >= 0),
    ADD COLUMN IF NOT EXISTS level INTEGER NOT NULL DEFAULT 1 CHECK (level >= 1),
    ADD COLUMN IF NOT EXISTS best_combo INTEGER NOT NULL DEFAULT 0 CHECK (best_combo >= 0),
    ADD COLUMN IF NOT EXISTS selected_costume TEXT NOT NULL DEFAULT 'classic';

-- 3. Extend game_scores with max_combo
ALTER TABLE public.game_scores
    ADD COLUMN IF NOT EXISTS max_combo INTEGER NOT NULL DEFAULT 0 CHECK (max_combo >= 0);

-- 4. Seed additional Phase 3 achievements
INSERT INTO public.achievements (id, name, description, icon, criteria, reward_details)
VALUES
    ('combo_master', 'Combo Master', 'Reach a candy combo streak of 15 or more in a single run.', '🔥', '{"type":"best_combo","target":15}', '{"xp":120,"badge":"Streak Master"}'),
    ('winter_champion', 'Winter Champion', 'Achieve a verified score of 12,000 or more.', '👑', '{"type":"best_score","target":12000}', '{"xp":250,"badge":"Winter Crown"}')
ON CONFLICT (id) DO NOTHING;

-- 5. Daily Challenges (UTC date-keyed)
CREATE TABLE IF NOT EXISTS public.daily_challenges (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    challenge_date DATE NOT NULL,
    code TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    metric TEXT NOT NULL CHECK (metric IN ('candies', 'gifts', 'distance', 'score', 'clean_run')),
    target_value INTEGER NOT NULL CHECK (target_value > 0),
    xp_reward INTEGER NOT NULL DEFAULT 75 CHECK (xp_reward > 0),
    starts_at TIMESTAMPTZ NOT NULL,
    ends_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (challenge_date, code)
);

-- 6. Player Daily Challenge Progress & Claims
CREATE TABLE IF NOT EXISTS public.player_daily_challenges (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    player_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    challenge_id UUID NOT NULL REFERENCES public.daily_challenges(id) ON DELETE CASCADE,
    progress INTEGER NOT NULL DEFAULT 0 CHECK (progress >= 0),
    completed BOOLEAN NOT NULL DEFAULT FALSE,
    claimed BOOLEAN NOT NULL DEFAULT FALSE,
    claimed_at TIMESTAMPTZ NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (player_id, challenge_id)
);

-- 7. Cosmetic Reward Unlocks (Santa Costumes, Badges)
CREATE TABLE IF NOT EXISTS public.reward_unlocks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    player_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    reward_type TEXT NOT NULL CHECK (reward_type IN ('costume', 'badge')),
    reward_id TEXT NOT NULL,
    unlocked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (player_id, reward_type, reward_id)
);

-- 8. Admin Audit Logs
CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    admin_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
    action TEXT NOT NULL,
    target_type TEXT NOT NULL,
    target_id TEXT NOT NULL,
    reason TEXT NOT NULL,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_daily_challenges_date ON public.daily_challenges(challenge_date);
CREATE INDEX IF NOT EXISTS idx_player_daily_challenges_player ON public.player_daily_challenges(player_id, challenge_id);
CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_created ON public.admin_audit_logs(created_at DESC);

-- Weekly Leaderboard View
CREATE OR REPLACE VIEW public.public_weekly_leaderboard AS
SELECT
    p.username,
    p.display_name,
    p.avatar_url,
    gs.score,
    gs.candies,
    gs.gifts,
    gs.distance,
    gs.created_at
FROM public.game_scores gs
JOIN public.profiles p ON p.id = gs.player_id
WHERE gs.verified_status = 'verified'
  AND p.is_suspended = FALSE
  AND gs.created_at >= NOW() - INTERVAL '7 days'
ORDER BY gs.score DESC
LIMIT 50;

GRANT SELECT ON public.public_weekly_leaderboard TO anon, authenticated;

-- RLS Policies for Phase 3 Tables
ALTER TABLE public.daily_challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.player_daily_challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reward_unlocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view daily challenges" ON public.daily_challenges;
CREATE POLICY "Anyone can view daily challenges"
ON public.daily_challenges FOR SELECT
TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS "Users can view own challenge progress" ON public.player_daily_challenges;
CREATE POLICY "Users can view own challenge progress"
ON public.player_daily_challenges FOR SELECT
TO authenticated
USING (auth.uid() = player_id);

DROP POLICY IF EXISTS "Users can view own reward unlocks" ON public.reward_unlocks;
CREATE POLICY "Users can view own reward unlocks"
ON public.reward_unlocks FOR SELECT
TO authenticated
USING (auth.uid() = player_id);

-- Prevent users from modifying their own role or suspension status via RLS WITH CHECK
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile"
ON public.profiles FOR UPDATE
TO authenticated
USING (auth.uid() = id)
WITH CHECK (
    auth.uid() = id
    AND role = (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid())
    AND is_suspended = (SELECT p.is_suspended FROM public.profiles p WHERE p.id = auth.uid())
);
