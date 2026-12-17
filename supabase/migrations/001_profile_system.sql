-- AniVault Stage 1: Profile, tracking foundation, and social schema
-- Safe to run multiple times (IF NOT EXISTS / ADD COLUMN IF NOT EXISTS)
-- Adapts existing public.users, public.watchlist, public.watch_history

-- ---------------------------------------------------------------------------
-- 1. Extend public.users (reuse existing table instead of creating profiles)
-- ---------------------------------------------------------------------------
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS username text,
  ADD COLUMN IF NOT EXISTS display_name text,
  ADD COLUMN IF NOT EXISTS bio text,
  ADD COLUMN IF NOT EXISTS cover_url text,
  ADD COLUMN IF NOT EXISTS is_public boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS total_xp integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS level integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS location text,
  ADD COLUMN IF NOT EXISTS last_seen_at timestamptz;

-- Unique username (nullable allowed for legacy rows until backfilled)
CREATE UNIQUE INDEX IF NOT EXISTS users_username_unique
  ON public.users (lower(username))
  WHERE username IS NOT NULL AND username <> '';

CREATE INDEX IF NOT EXISTS users_total_xp_idx ON public.users (total_xp DESC);
CREATE INDEX IF NOT EXISTS users_level_idx ON public.users (level DESC);

-- Backfill display_name from name where missing
UPDATE public.users
SET display_name = COALESCE(NULLIF(trim(display_name), ''), NULLIF(trim(name), ''), split_part(email, '@', 1))
WHERE display_name IS NULL OR trim(display_name) = '';

-- ---------------------------------------------------------------------------
-- 2. user_anime_lists (Watching / Completed / Plan to Watch / On Hold / Dropped)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_anime_lists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  anime_mal_id integer NOT NULL,
  status text NOT NULL CHECK (status IN ('watching', 'completed', 'plan_to_watch', 'on_hold', 'dropped')),
  score smallint CHECK (score IS NULL OR (score >= 1 AND score <= 10)),
  episodes_watched integer NOT NULL DEFAULT 0,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, anime_mal_id)
);

CREATE INDEX IF NOT EXISTS user_anime_lists_user_status_idx
  ON public.user_anime_lists (user_id, status);
CREATE INDEX IF NOT EXISTS user_anime_lists_anime_idx
  ON public.user_anime_lists (anime_mal_id);

-- ---------------------------------------------------------------------------
-- 3. Ensure watch_history has expected columns (idempotent)
-- ---------------------------------------------------------------------------
ALTER TABLE public.watch_history
  ADD COLUMN IF NOT EXISTS progress_seconds integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS duration_seconds integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS completed boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

-- ---------------------------------------------------------------------------
-- 4. reviews
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  anime_mal_id integer NOT NULL,
  rating smallint NOT NULL CHECK (rating >= 1 AND rating <= 10),
  review_text text,
  likes_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, anime_mal_id)
);

CREATE INDEX IF NOT EXISTS reviews_anime_idx ON public.reviews (anime_mal_id);
CREATE INDEX IF NOT EXISTS reviews_user_idx ON public.reviews (user_id);

-- ---------------------------------------------------------------------------
-- 5. review_likes
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.review_likes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  review_id uuid NOT NULL REFERENCES public.reviews(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (review_id, user_id)
);

-- ---------------------------------------------------------------------------
-- 6. comments (on reviews; threaded via parent_comment_id)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  review_id uuid NOT NULL REFERENCES public.reviews(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  parent_comment_id uuid REFERENCES public.comments(id) ON DELETE CASCADE,
  comment_text text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS comments_review_idx ON public.comments (review_id);

-- ---------------------------------------------------------------------------
-- 7. user_follows
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_follows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  follower_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  following_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (follower_id, following_id),
  CHECK (follower_id <> following_id)
);

CREATE INDEX IF NOT EXISTS user_follows_follower_idx ON public.user_follows (follower_id);
CREATE INDEX IF NOT EXISTS user_follows_following_idx ON public.user_follows (following_id);

-- ---------------------------------------------------------------------------
-- 8. achievements catalog + user unlocks
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.achievements (
  id text PRIMARY KEY,
  name text NOT NULL,
  description text NOT NULL,
  icon text,
  xp_reward integer NOT NULL DEFAULT 0,
  requirement_type text NOT NULL,
  requirement_value integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.user_achievements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  achievement_id text NOT NULL REFERENCES public.achievements(id) ON DELETE CASCADE,
  unlocked_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, achievement_id)
);

INSERT INTO public.achievements (id, name, description, icon, xp_reward, requirement_type, requirement_value)
VALUES
  ('first_anime', 'First Anime', 'Complete your first anime', 'trophy', 50, 'anime_completed', 1),
  ('anime_addict', 'Anime Addict', 'Complete 10 anime', 'flame', 150, 'anime_completed', 10),
  ('otaku', 'Otaku', 'Complete 50 anime', 'star', 500, 'anime_completed', 50),
  ('anime_master', 'Anime Master', 'Complete 100 anime', 'crown', 1000, 'anime_completed', 100),
  ('reviewer', 'Reviewer', 'Publish your first review', 'pen', 40, 'reviews_written', 1),
  ('social_fan', 'Social Fan', 'Reach 10 followers', 'users', 80, 'followers', 10),
  ('marathon_watcher', 'Marathon Watcher', 'Watch 100 episodes', 'tv', 200, 'episodes_watched', 100)
ON CONFLICT (id) DO NOTHING;

-- ---------------------------------------------------------------------------
-- 9. notifications
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  actor_id uuid REFERENCES public.users(id) ON DELETE SET NULL,
  notification_type text NOT NULL,
  reference_id text,
  message text,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS notifications_user_unread_idx
  ON public.notifications (user_id, is_read, created_at DESC);

-- ---------------------------------------------------------------------------
-- 10. user_preferences
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_preferences (
  user_id uuid PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  notification_settings jsonb NOT NULL DEFAULT '{"follows":true,"likes":true,"replies":true,"activity":true}'::jsonb,
  privacy_settings jsonb NOT NULL DEFAULT '{"profile_public":true,"list_public":true,"activity_public":true}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- 11. user_xp_transactions (audit trail; only server awards XP)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_xp_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  activity_type text NOT NULL,
  xp_amount integer NOT NULL,
  reference_id text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS user_xp_transactions_user_idx
  ON public.user_xp_transactions (user_id, created_at DESC);

-- Prevent trivial duplicate XP for same activity+reference within a short window is handled in app logic
CREATE UNIQUE INDEX IF NOT EXISTS user_xp_unique_activity_ref
  ON public.user_xp_transactions (user_id, activity_type, reference_id)
  WHERE reference_id IS NOT NULL;

-- ---------------------------------------------------------------------------
-- 12. Row Level Security
-- ---------------------------------------------------------------------------
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_anime_lists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.review_likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_follows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_xp_transactions ENABLE ROW LEVEL SECURITY;

-- users: public profiles readable; own row updatable (never xp/level from client)
DROP POLICY IF EXISTS users_select_public_or_own ON public.users;
CREATE POLICY users_select_public_or_own ON public.users
  FOR SELECT USING (is_public = true OR auth.uid() = id);

DROP POLICY IF EXISTS users_update_own ON public.users;
CREATE POLICY users_update_own ON public.users
  FOR UPDATE USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- user_anime_lists
DROP POLICY IF EXISTS ual_select ON public.user_anime_lists;
CREATE POLICY ual_select ON public.user_anime_lists
  FOR SELECT USING (
    auth.uid() = user_id
    OR EXISTS (SELECT 1 FROM public.users u WHERE u.id = user_anime_lists.user_id AND u.is_public = true)
  );

DROP POLICY IF EXISTS ual_insert_own ON public.user_anime_lists;
CREATE POLICY ual_insert_own ON public.user_anime_lists
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS ual_update_own ON public.user_anime_lists;
CREATE POLICY ual_update_own ON public.user_anime_lists
  FOR UPDATE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS ual_delete_own ON public.user_anime_lists;
CREATE POLICY ual_delete_own ON public.user_anime_lists
  FOR DELETE USING (auth.uid() = user_id);

-- reviews
DROP POLICY IF EXISTS reviews_select ON public.reviews;
CREATE POLICY reviews_select ON public.reviews FOR SELECT USING (true);

DROP POLICY IF EXISTS reviews_insert_own ON public.reviews;
CREATE POLICY reviews_insert_own ON public.reviews
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS reviews_update_own ON public.reviews;
CREATE POLICY reviews_update_own ON public.reviews
  FOR UPDATE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS reviews_delete_own ON public.reviews;
CREATE POLICY reviews_delete_own ON public.reviews
  FOR DELETE USING (auth.uid() = user_id);

-- review_likes
DROP POLICY IF EXISTS rl_select ON public.review_likes;
CREATE POLICY rl_select ON public.review_likes FOR SELECT USING (true);

DROP POLICY IF EXISTS rl_insert_own ON public.review_likes;
CREATE POLICY rl_insert_own ON public.review_likes
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS rl_delete_own ON public.review_likes;
CREATE POLICY rl_delete_own ON public.review_likes
  FOR DELETE USING (auth.uid() = user_id);

-- comments
DROP POLICY IF EXISTS comments_select ON public.comments;
CREATE POLICY comments_select ON public.comments FOR SELECT USING (true);

DROP POLICY IF EXISTS comments_insert_own ON public.comments;
CREATE POLICY comments_insert_own ON public.comments
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS comments_delete_own ON public.comments;
CREATE POLICY comments_delete_own ON public.comments
  FOR DELETE USING (auth.uid() = user_id);

-- follows
DROP POLICY IF EXISTS follows_select ON public.user_follows;
CREATE POLICY follows_select ON public.user_follows FOR SELECT USING (true);

DROP POLICY IF EXISTS follows_insert_own ON public.user_follows;
CREATE POLICY follows_insert_own ON public.user_follows
  FOR INSERT WITH CHECK (auth.uid() = follower_id);

DROP POLICY IF EXISTS follows_delete_own ON public.user_follows;
CREATE POLICY follows_delete_own ON public.user_follows
  FOR DELETE USING (auth.uid() = follower_id);

-- achievements (read-only catalog)
DROP POLICY IF EXISTS achievements_select ON public.achievements;
CREATE POLICY achievements_select ON public.achievements FOR SELECT USING (true);

-- user_achievements: readable; insert only via service role (no client insert policy)
DROP POLICY IF EXISTS ua_select ON public.user_achievements;
CREATE POLICY ua_select ON public.user_achievements
  FOR SELECT USING (
    auth.uid() = user_id
    OR EXISTS (SELECT 1 FROM public.users u WHERE u.id = user_achievements.user_id AND u.is_public = true)
  );

-- notifications: own only
DROP POLICY IF EXISTS notif_select_own ON public.notifications;
CREATE POLICY notif_select_own ON public.notifications
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS notif_update_own ON public.notifications;
CREATE POLICY notif_update_own ON public.notifications
  FOR UPDATE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS notif_delete_own ON public.notifications;
CREATE POLICY notif_delete_own ON public.notifications
  FOR DELETE USING (auth.uid() = user_id);

-- preferences: own only
DROP POLICY IF EXISTS prefs_select_own ON public.user_preferences;
CREATE POLICY prefs_select_own ON public.user_preferences
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS prefs_upsert_own ON public.user_preferences;
CREATE POLICY prefs_upsert_own ON public.user_preferences
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- XP transactions: own read only (writes via service role)
DROP POLICY IF EXISTS xp_select_own ON public.user_xp_transactions;
CREATE POLICY xp_select_own ON public.user_xp_transactions
  FOR SELECT USING (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- 13. Helper: level from XP (client can display; server is source of truth)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.xp_to_level(xp integer)
RETURNS integer
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN xp < 100 THEN 1
    WHEN xp < 300 THEN 5
    WHEN xp < 800 THEN 10
    WHEN xp < 2000 THEN 20
    WHEN xp < 5000 THEN 30
    ELSE 50
  END;
$$;
