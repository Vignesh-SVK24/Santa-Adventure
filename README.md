# Santa Adventure: Winter Rush

A 3D endless runner built with Three.js, Tailwind CSS, and Web Audio API (Phase 1), backed by a Node.js + Express REST API and Supabase PostgreSQL + Auth (Phase 2).

---

## Architecture

- **Frontend**: `santa_adventure.html`, `css/styles.css`, `js/*.js` (Three.js r128, procedural PBR textures, procedural Web Audio music & SFX, offline-capable guest play).
- **Backend**: `backend/src/` (Node.js + Express, Helmet, CORS allowlisting, express-rate-limit, Zod validation, HMAC session tokens, physics-based score verification).
- **Database & Auth**: Supabase PostgreSQL (`supabase/migrations/`) with Row Level Security (RLS) and Supabase Auth.
- **Deployment**: Backend on Render (`cd backend && npm start`), static frontend on any static host, database on Supabase.

---

## Environment Variables

Copy `.env.example` to `backend/.env` (never commit `.env` files):

| Variable | Description |
| --- | --- |
| `PORT` | Backend HTTP port (default `3001`) |
| `NODE_ENV` | `development`, `test`, or `production` |
| `CORS_ORIGINS` | Comma-separated allowed frontend origins |
| `SUPABASE_URL` | Your Supabase project URL |
| `SUPABASE_ANON_KEY` | Supabase public anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server-only** Supabase service role key (never expose to frontend) |
| `GAME_SESSION_SECRET` | 64+ character random secret for HMAC-signing game session tokens |
| `RATE_LIMIT_WINDOW_MS` | General rate limit window in ms (default `900000`) |
| `RATE_LIMIT_MAX_REQUESTS` | Max requests per IP per window (default `120`) |

---

## Local Development Setup

1. **Database (Supabase)**:
   - Run the SQL migrations in order inside your Supabase SQL Editor:
     1. `supabase/migrations/001_initial_schema.sql`
     2. `supabase/migrations/002_rls_policies.sql`
     3. `supabase/migrations/003_seed_achievements.sql`
   - *Note*: If Supabase environment variables are not configured, the backend automatically runs in `memory` adapter mode for local development and testing.

2. **Backend**:
   ```bash
   cd backend
   npm install
   cp .env.example .env
   npm run dev
   ```

3. **Frontend**:
   Serve the root directory with any static server (e.g., `python -m http.server 8765`) and open `http://localhost:8765/santa_adventure.html`.
   If the backend is offline, the game automatically falls back to **Guest / Local** mode and preserves local progress.

---

## Database Schema (`supabase/migrations/`)

- **`profiles`**: `id` (UUID, FK `auth.users`), `username` (unique, 3-24 alphanumeric/underscore), `display_name`, `avatar_url`, `created_at`, `updated_at`.
- **`game_sessions`**: `id` (UUID), `player_id` (nullable FK `profiles`), `session_identifier` (unique), `token_hash` (SHA-256), `start_time`, `end_time`, `status` (`active | completed | rejected | expired`), `created_at`.
- **`game_scores`**: `id` (UUID), `player_id`, `session_id` (unique FK `game_sessions`), `score`, `candies`, `gifts`, `distance`, `duration`, `verified_status`, `created_at`.
- **`player_statistics`**: `player_id` (PK FK `profiles`), `total_games`, `best_score`, `total_score`, `total_candies`, `total_gifts`, `total_distance`, `updated_at`.
- **`achievements` & `player_achievements`**: Achievement catalog and per-player unlock records (`UNIQUE(player_id, achievement_id)`).

---

## REST API Endpoints

All responses follow `{ ok: true, data: ... }` or `{ ok: false, error: { code, message, details? } }`.

### Health
- `GET /api/health` — Returns service health and storage mode.

### Authentication
- `POST /api/auth/register` — Register with `{ email, password, username?, displayName? }`.
- `POST /api/auth/login` — Login with `{ email, password }`.
- `POST /api/auth/reset-password` — Request password reset email `{ email }`.
- `GET /api/auth/me` *(Auth required)* — Returns current user, profile, and statistics.
- `POST /api/auth/logout` *(Auth required)* — Invalidates current session.

### Game Sessions & Stats
- `POST /api/game/session/start` *(Optional Auth)* — Issues `sessionId` and HMAC-signed `sessionToken` (supports guest and registered players).
- `POST /api/game/session/finish` *(Optional Auth)* — Verifies `sessionToken`, checks elapsed time, physics bounds, and replay status; saves verified score, updates statistics, and evaluates achievements.
- `GET /api/game/history?limit=20` *(Auth required)* — Returns player's recent runs.
- `GET /api/game/stats` *(Auth required)* — Returns player's aggregated statistics.

### Player Profile
- `GET /api/player/profile` *(Auth required)* — Returns player profile.
- `PATCH /api/player/profile` *(Auth required)* — Updates `{ username?, displayName?, avatarUrl? }`.
- `GET /api/player/statistics` *(Auth required)* — Returns player statistics.

### Leaderboards
- `GET /api/leaderboard/global?limit=20` — Public top scores (`username`, `display_name`, `avatar_url`, `score`, `total_gifts`, `total_games`).
- `GET /api/leaderboard/daily?limit=20` — Public top verified scores from the last 24 hours.

---

## Security & Verification Notes

- **Security Controls**: Helmet headers, strict CORS allowlist, tiered rate limiting (`generalLimiter`, `authLimiter`, `gameSubmitLimiter`), `32kb` JSON body limit, Zod schema validation, scrypt/Supabase password hashing, SHA-256 hashed HMAC session tokens, 1:1 `session_id` uniqueness preventing replay/duplicate submissions, and Supabase RLS blocking direct client writes to `game_scores`, `game_sessions`, and `player_statistics`.
- **Client-Side Cheat Boundaries**: Because the 3D simulation runs in the browser, the server **can** verify session authenticity, prevent replay/duplicate submissions, enforce server-side wall-clock elapsed time, and reject physically impossible speeds, collectible rates, or multiplier/score ratios. However, a client-only game **cannot** be 100% immune to memory tampering or automated bots playing within valid human-like physics bounds.

---

## Production Deployment

1. **Supabase (Database & Auth)**:
   - Create a Supabase project and execute all 4 migrations in `supabase/migrations/` (`001` through `004`) in order.
   - Verify RLS is enabled on all tables and enable automated daily database backups in Supabase Project Settings.
   - Promote an initial admin account via SQL: `UPDATE public.profiles SET role = 'admin' WHERE id = '<ADMIN_USER_UUID>';`.

2. **Render (Backend API)**:
   - Connect your GitHub repository to Render using `render.yaml` (or create a Web Service with Root Directory `backend`, Build Command `npm ci`, Start Command `npm start`, Health Check `/api/health`).
   - Set `CORS_ORIGINS` to your production frontend origin (e.g., `https://your-site.vercel.app`), along with `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and `GAME_SESSION_SECRET`.

3. **Static Frontend**:
   - Set `PRODUCTION_API_URL` in `js/config.js` to your Render HTTPS URL (e.g., `https://santa-adventure-api.onrender.com/api`).
   - Deploy the root static files (`santa_adventure.html`, `admin.html`, `css/`, `js/`) over HTTPS.

4. **CI/CD**:
   - `.github/workflows/ci.yml` automatically runs `npm ci`, `npm audit --audit-level=high`, JS syntax checks (`node --check`), and `npm test` on pushes and pull requests.
