# AniVault Stage 1 — Profile System Foundation

## What was added

### Database (`supabase/migrations/001_profile_system.sql`)
- Extends existing `public.users` with: `username`, `display_name`, `bio`, `cover_url`, `is_public`, `total_xp`, `level`, `location`, `last_seen_at`
- New tables: `user_anime_lists`, `reviews`, `review_likes`, `comments`, `user_follows`, `achievements`, `user_achievements`, `notifications`, `user_preferences`, `user_xp_transactions`
- Seed achievements (First Anime, Otaku, Reviewer, etc.)
- RLS policies (users can only edit own data; XP/achievements not client-writable)
- Indexes and uniqueness constraints

### Frontend
- `src/types.ts` — extended `UserProfile` + list/review/follow/notification types
- `src/services/profileService.ts` — profile, lists, follows, notifications helpers
- `src/pages/ProfilePage.tsx` — profile dashboard (cover, avatar, stats, tabs)
- `src/pages/SettingsPage.tsx` — profile edit, password, privacy, notification prefs
- `src/App.tsx` — routes `/profile`, `/profile/:username`, `/settings`
- `src/context/AuthContext.tsx` — loads extended fields; broader `updateProfile`
- `src/components/Header.tsx` — **My Profile** and **Settings** in user menu

## Apply the migration (required)

1. Open your Supabase project → **SQL Editor**
2. Paste and run the full contents of `supabase/migrations/001_profile_system.sql`
3. Confirm tables exist under **Table Editor**

Until the migration runs, the app still works with the legacy `users` columns (AuthContext falls back safely). New profile fields (username, bio, XP, follows) need the migration.

## Env vars (unchanged)

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_URL`
- `SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (server only — never expose to Vite)

## Quick test after deploy

1. Sign in → Header avatar menu → **My Profile**
2. Open **Settings** → change display name / avatar → Save
3. Visit `/profile` and `/settings`
4. Confirm existing `/watchlist` and `/history` still work

## Next stages

- Stage 2: Full My Anime List categories + Continue Watching polish
- Stage 3: Reviews, likes, comments
- Stage 4: Follows activity feed + notifications UI
- Stage 5: XP awards (server-side), achievements unlock, leaderboards
- Stage 6: Admin user moderation tools
