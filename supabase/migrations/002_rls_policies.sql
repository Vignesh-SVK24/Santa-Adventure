-- ============================================================================
-- Migration 002: Row Level Security (RLS) Policies & Public Leaderboard Views
-- ============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.player_statistics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.player_achievements ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- 1. PROFILES
-- Players can read and update ONLY their own permitted profile fields.
-- Direct inserts/deletes are blocked (handled by auth trigger / cascade).
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
CREATE POLICY "Users can view own profile"
ON public.profiles FOR SELECT
TO authenticated
USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile"
ON public.profiles FOR UPDATE
TO authenticated
USING (auth.uid() = id)
WITH CHECK (auth.uid() = id);

-- ----------------------------------------------------------------------------
-- 2. GAME SESSIONS
-- Players can view only their own sessions. All writes are server-controlled.
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Users can view own sessions" ON public.game_sessions;
CREATE POLICY "Users can view own sessions"
ON public.game_sessions FOR SELECT
TO authenticated
USING (auth.uid() = player_id);

-- ----------------------------------------------------------------------------
-- 3. GAME SCORES
-- Players can view their own scores. Direct INSERT/UPDATE/DELETE is denied
-- so players cannot forge or modify verified scores.
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Users can view own scores" ON public.game_scores;
CREATE POLICY "Users can view own scores"
ON public.game_scores FOR SELECT
TO authenticated
USING (auth.uid() = player_id);

-- ----------------------------------------------------------------------------
-- 4. PLAYER STATISTICS
-- Players can read only their own statistics. Server updates exclusively.
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Users can view own statistics" ON public.player_statistics;
CREATE POLICY "Users can view own statistics"
ON public.player_statistics FOR SELECT
TO authenticated
USING (auth.uid() = player_id);

-- ----------------------------------------------------------------------------
-- 5. ACHIEVEMENTS & PLAYER ACHIEVEMENTS
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Anyone can view achievement catalog" ON public.achievements;
CREATE POLICY "Anyone can view achievement catalog"
ON public.achievements FOR SELECT
TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS "Users can view own unlocked achievements" ON public.player_achievements;
CREATE POLICY "Users can view own unlocked achievements"
ON public.player_achievements FOR SELECT
TO authenticated
USING (auth.uid() = player_id);

-- ----------------------------------------------------------------------------
-- 6. SAFE PUBLIC LEADERBOARD VIEWS (Exposes only approved public fields)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.public_global_leaderboard AS
SELECT
    p.username,
    p.display_name,
    p.avatar_url,
    ps.best_score AS score,
    ps.total_gifts,
    ps.total_games,
    ps.updated_at
FROM public.player_statistics ps
JOIN public.profiles p ON p.id = ps.player_id
WHERE ps.best_score > 0
ORDER BY ps.best_score DESC
LIMIT 50;

CREATE OR REPLACE VIEW public.public_daily_leaderboard AS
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
  AND gs.created_at >= NOW() - INTERVAL '24 hours'
ORDER BY gs.score DESC
LIMIT 50;

GRANT SELECT ON public.public_global_leaderboard TO anon, authenticated;
GRANT SELECT ON public.public_daily_leaderboard TO anon, authenticated;
