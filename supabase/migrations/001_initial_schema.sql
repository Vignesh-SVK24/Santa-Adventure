-- ============================================================================
-- Migration 001: Initial Normalized PostgreSQL Schema for Santa Adventure
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Player Profiles (linked 1:1 with Supabase auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    username TEXT UNIQUE NOT NULL CHECK (char_length(username) BETWEEN 3 AND 24 AND username ~ '^[a-zA-Z0-9_]+$'),
    display_name TEXT NOT NULL CHECK (char_length(display_name) BETWEEN 1 AND 32),
    avatar_url TEXT DEFAULT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Server-Managed Game Sessions (nullable player_id supports guest sessions)
CREATE TABLE IF NOT EXISTS public.game_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    player_id UUID NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
    session_identifier TEXT UNIQUE NOT NULL,
    token_hash TEXT NOT NULL,
    start_time TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    end_time TIMESTAMPTZ NULL,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'rejected', 'expired')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Verified Game Scores (1:1 with game_sessions to prevent duplicate/replayed submissions)
CREATE TABLE IF NOT EXISTS public.game_scores (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    player_id UUID NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    session_id UUID UNIQUE NOT NULL REFERENCES public.game_sessions(id) ON DELETE CASCADE,
    score INTEGER NOT NULL CHECK (score >= 0),
    candies INTEGER NOT NULL DEFAULT 0 CHECK (candies >= 0),
    gifts INTEGER NOT NULL DEFAULT 0 CHECK (gifts >= 0),
    distance NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (distance >= 0),
    duration NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (duration >= 0),
    verified_status TEXT NOT NULL DEFAULT 'verified' CHECK (verified_status IN ('verified', 'flagged', 'rejected')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Aggregated Player Statistics (1:1 with profiles)
CREATE TABLE IF NOT EXISTS public.player_statistics (
    player_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
    total_games INTEGER NOT NULL DEFAULT 0 CHECK (total_games >= 0),
    best_score INTEGER NOT NULL DEFAULT 0 CHECK (best_score >= 0),
    total_score BIGINT NOT NULL DEFAULT 0 CHECK (total_score >= 0),
    total_candies INTEGER NOT NULL DEFAULT 0 CHECK (total_candies >= 0),
    total_gifts INTEGER NOT NULL DEFAULT 0 CHECK (total_gifts >= 0),
    total_distance NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (total_distance >= 0),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Achievements Catalog
CREATE TABLE IF NOT EXISTS public.achievements (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT NOT NULL,
    icon TEXT NOT NULL,
    criteria JSONB NOT NULL,
    reward_details JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Unlocked Player Achievements
CREATE TABLE IF NOT EXISTS public.player_achievements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    player_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    achievement_id TEXT NOT NULL REFERENCES public.achievements(id) ON DELETE CASCADE,
    unlocked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (player_id, achievement_id)
);

-- Indexes for Leaderboard & History Queries
CREATE INDEX IF NOT EXISTS idx_profiles_username ON public.profiles(username);
CREATE INDEX IF NOT EXISTS idx_game_sessions_player_status ON public.game_sessions(player_id, status);
CREATE INDEX IF NOT EXISTS idx_game_scores_player_created ON public.game_scores(player_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_game_scores_verified_score ON public.game_scores(verified_status, score DESC);
CREATE INDEX IF NOT EXISTS idx_game_scores_created_at ON public.game_scores(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_player_statistics_best_score ON public.player_statistics(best_score DESC);

-- Automatic updated_at Trigger
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_player_stats_updated_at ON public.player_statistics;
CREATE TRIGGER trg_player_stats_updated_at
BEFORE UPDATE ON public.player_statistics
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Automatic Profile & Statistics Initialization on User Signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
    base_username TEXT;
BEGIN
    base_username := COALESCE(
        NULLIF(regexp_replace(COALESCE(NEW.raw_user_meta_data->>'username', split_part(NEW.email, '@', 1)), '[^a-zA-Z0-9_]', '', 'g'), ''),
        'santa'
    );
    base_username := left(base_username, 16) || '_' || substr(replace(NEW.id::text, '-', ''), 1, 6);

    INSERT INTO public.profiles (id, username, display_name, avatar_url)
    VALUES (
        NEW.id,
        base_username,
        COALESCE(NULLIF(NEW.raw_user_meta_data->>'display_name', ''), split_part(NEW.email, '@', 1), 'Santa Runner'),
        NEW.raw_user_meta_data->>'avatar_url'
    )
    ON CONFLICT (id) DO NOTHING;

    INSERT INTO public.player_statistics (player_id)
    VALUES (NEW.id)
    ON CONFLICT (player_id) DO NOTHING;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
