import { supabase } from '../lib/supabase';
import type {
  UserProfile,
  UserAnimeListRecord,
  AnimeListStatus,
  ReviewRecord,
  NotificationRecord,
  UserPreferences,
  Achievement,
  UserAchievement,
} from '../types';

function slugifyUsername(base: string): string {
  return base
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 24) || 'user';
}

/** Ensure a unique username exists for the user (idempotent). */
export async function ensureUsername(userId: string, seedName: string): Promise<string | null> {
  const { data: existing } = await supabase
    .from('users')
    .select('username')
    .eq('id', userId)
    .maybeSingle();

  if (existing?.username) return existing.username;

  let candidate = slugifyUsername(seedName);
  for (let i = 0; i < 8; i++) {
    const tryName = i === 0 ? candidate : `${candidate}${Math.floor(Math.random() * 9000 + 1000)}`;
    const { error } = await supabase
      .from('users')
      .update({ username: tryName, updated_at: new Date().toISOString() })
      .eq('id', userId)
      .is('username', null);

    if (!error) return tryName;

    // Unique violation → retry with suffix
    if (error.code !== '23505') break;
  }
  return null;
}

export async function fetchPublicProfile(userIdOrUsername: string): Promise<UserProfile | null> {
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    userIdOrUsername
  );

  let query = supabase
    .from('users')
    .select(
      'id, email, name, username, display_name, avatar, cover_url, bio, location, is_public, total_xp, level, role, created_at, updated_at, last_seen_at'
    );

  if (isUuid) {
    query = query.eq('id', userIdOrUsername);
  } else {
    query = query.eq('username', userIdOrUsername);
  }

  const { data, error } = await query.maybeSingle();
  if (error || !data) return null;

  // Respect privacy for non-owners (caller should check auth)
  return data as UserProfile;
}

export async function fetchProfileStats(userId: string): Promise<{
  followers_count: number;
  following_count: number;
  total_reviews: number;
  total_anime_completed: number;
  total_episodes_watched: number;
}> {
  const [followers, following, reviews, completed, history] = await Promise.all([
    supabase
      .from('user_follows')
      .select('id', { count: 'exact', head: true })
      .eq('following_id', userId),
    supabase
      .from('user_follows')
      .select('id', { count: 'exact', head: true })
      .eq('follower_id', userId),
    supabase
      .from('reviews')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId),
    supabase
      .from('user_anime_lists')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('status', 'completed'),
    supabase
      .from('watch_history')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('completed', true),
  ]);

  return {
    followers_count: followers.count ?? 0,
    following_count: following.count ?? 0,
    total_reviews: reviews.count ?? 0,
    total_anime_completed: completed.count ?? 0,
    total_episodes_watched: history.count ?? 0,
  };
}

export async function updateUserProfile(
  userId: string,
  updates: Partial<{
    name: string;
    username: string;
    display_name: string;
    bio: string;
    avatar: string;
    cover_url: string;
    location: string;
    is_public: boolean;
  }>
): Promise<void> {
  const payload: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (updates.name !== undefined) payload.name = updates.name.trim();
  if (updates.display_name !== undefined) payload.display_name = updates.display_name.trim();
  if (updates.bio !== undefined) payload.bio = updates.bio.trim().slice(0, 500);
  if (updates.avatar !== undefined) payload.avatar = updates.avatar.trim();
  if (updates.cover_url !== undefined) payload.cover_url = updates.cover_url.trim();
  if (updates.location !== undefined) payload.location = updates.location.trim().slice(0, 80);
  if (updates.is_public !== undefined) payload.is_public = updates.is_public;
  if (updates.username !== undefined) {
    const u = slugifyUsername(updates.username);
    if (u.length < 3) throw new Error('Username must be at least 3 characters.');
    payload.username = u;
  }

  // Never allow client to set total_xp or level
  const { error } = await supabase.from('users').update(payload).eq('id', userId);
  if (error) {
    if (error.code === '23505') throw new Error('That username is already taken.');
    throw new Error(error.message || 'Failed to update profile.');
  }
}

export async function fetchUserAnimeList(
  userId: string,
  status?: AnimeListStatus
): Promise<UserAnimeListRecord[]> {
  let q = supabase
    .from('user_anime_lists')
    .select('*')
    .eq('user_id', userId)
    .order('updated_at', { ascending: false });

  if (status) q = q.eq('status', status);

  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return (data || []) as UserAnimeListRecord[];
}

export async function setAnimeListStatus(
  userId: string,
  animeMalId: number,
  status: AnimeListStatus,
  score?: number | null,
  episodesWatched?: number
): Promise<UserAnimeListRecord> {
  const row = {
    user_id: userId,
    anime_mal_id: animeMalId,
    status,
    score: score ?? null,
    episodes_watched: episodesWatched ?? 0,
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from('user_anime_lists')
    .upsert(row, { onConflict: 'user_id,anime_mal_id' })
    .select()
    .maybeSingle();

  if (error) throw new Error(error.message);
  return data as UserAnimeListRecord;
}

export async function removeFromAnimeList(userId: string, animeMalId: number): Promise<void> {
  const { error } = await supabase
    .from('user_anime_lists')
    .delete()
    .eq('user_id', userId)
    .eq('anime_mal_id', animeMalId);
  if (error) throw new Error(error.message);
}

export async function fetchUserReviews(userId: string, limit = 20): Promise<ReviewRecord[]> {
  const { data, error } = await supabase
    .from('reviews')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return (data || []) as ReviewRecord[];
}

export async function fetchFollowers(userId: string, limit = 50) {
  const { data, error } = await supabase
    .from('user_follows')
    .select('id, created_at, follower:follower_id(id, name, username, display_name, avatar, is_public)')
    .eq('following_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return data || [];
}

export async function fetchFollowing(userId: string, limit = 50) {
  const { data, error } = await supabase
    .from('user_follows')
    .select('id, created_at, following:following_id(id, name, username, display_name, avatar, is_public)')
    .eq('follower_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return data || [];
}

export async function followUser(followerId: string, followingId: string): Promise<void> {
  if (followerId === followingId) throw new Error('Cannot follow yourself.');
  const { error } = await supabase.from('user_follows').insert({
    follower_id: followerId,
    following_id: followingId,
  });
  if (error && error.code !== '23505') throw new Error(error.message);
}

export async function unfollowUser(followerId: string, followingId: string): Promise<void> {
  const { error } = await supabase
    .from('user_follows')
    .delete()
    .eq('follower_id', followerId)
    .eq('following_id', followingId);
  if (error) throw new Error(error.message);
}

export async function isFollowing(followerId: string, followingId: string): Promise<boolean> {
  const { data } = await supabase
    .from('user_follows')
    .select('id')
    .eq('follower_id', followerId)
    .eq('following_id', followingId)
    .maybeSingle();
  return Boolean(data);
}

export async function fetchNotifications(userId: string, limit = 30): Promise<NotificationRecord[]> {
  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return (data || []) as NotificationRecord[];
}

export async function markNotificationsRead(userId: string, ids?: string[]): Promise<void> {
  let q = supabase.from('notifications').update({ is_read: true }).eq('user_id', userId);
  if (ids?.length) q = q.in('id', ids);
  const { error } = await q;
  if (error) throw new Error(error.message);
}

export async function fetchAchievements(): Promise<Achievement[]> {
  const { data, error } = await supabase.from('achievements').select('*').order('requirement_value');
  if (error) throw new Error(error.message);
  return (data || []) as Achievement[];
}

export async function fetchUserAchievements(userId: string): Promise<UserAchievement[]> {
  const { data, error } = await supabase
    .from('user_achievements')
    .select('*, achievement:achievement_id(*)')
    .eq('user_id', userId);
  if (error) throw new Error(error.message);
  return (data || []) as UserAchievement[];
}

export async function fetchOrCreatePreferences(userId: string): Promise<UserPreferences> {
  const { data, error } = await supabase
    .from('user_preferences')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();

  if (data) return data as UserPreferences;
  if (error && error.code !== 'PGRST116') {
    // table may not exist yet pre-migration
    console.warn('preferences fetch:', error.message);
  }

  const defaults: UserPreferences = {
    user_id: userId,
    notification_settings: { follows: true, likes: true, replies: true, activity: true },
    privacy_settings: { profile_public: true, list_public: true, activity_public: true },
    updated_at: new Date().toISOString(),
  };

  const { data: inserted, error: insertErr } = await supabase
    .from('user_preferences')
    .upsert(defaults)
    .select()
    .maybeSingle();

  if (insertErr) return defaults;
  return (inserted as UserPreferences) || defaults;
}
