import React, { useEffect, useState, useCallback } from 'react';
import {
  User,
  MapPin,
  Calendar,
  Star,
  Users,
  Film,
  Play,
  Trophy,
  Heart,
  History,
  Settings,
  EyeOff,
  Loader2,
  UserPlus,
  UserMinus,
  Award,
  List,
  MessageSquare,
  Bell,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getSafeAvatar, DEFAULT_FALLBACK_AVATAR } from '../lib/avatars';
import { getLevelLabel, UserProfile } from '../types';
import {
  fetchPublicProfile,
  fetchProfileStats,
  ensureUsername,
  isFollowing,
  followUser,
  unfollowUser,
} from '../services/profileService';
import { ContinueWatchingSection } from '../components/profile/ContinueWatchingSection';
import { MyAnimeListSection } from '../components/profile/MyAnimeListSection';

interface ProfilePageProps {
  navigate: (route: string) => void;
  profileKey?: string;
  initialTab?: string;
}

type ProfileTab =
  | 'overview'
  | 'continue'
  | 'list'
  | 'watchlist'
  | 'history'
  | 'reviews'
  | 'achievements'
  | 'followers'
  | 'following';

const TABS: { id: ProfileTab; label: string; icon: React.ElementType }[] = [
  { id: 'overview', label: 'Overview', icon: User },
  { id: 'continue', label: 'Continue', icon: Play },
  { id: 'list', label: 'My List', icon: List },
  { id: 'watchlist', label: 'Watchlist', icon: Heart },
  { id: 'history', label: 'History', icon: History },
  { id: 'reviews', label: 'Reviews', icon: MessageSquare },
  { id: 'achievements', label: 'Achievements', icon: Trophy },
  { id: 'followers', label: 'Followers', icon: Users },
  { id: 'following', label: 'Following', icon: UserPlus },
];

export function ProfilePage({ navigate, profileKey, initialTab }: ProfilePageProps) {
  const { user, isLoading: authLoading, watchHistory, favorites } = useAuth();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [stats, setStats] = useState({
    followers_count: 0,
    following_count: 0,
    total_reviews: 0,
    total_anime_completed: 0,
    total_episodes_watched: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<ProfileTab>((initialTab as ProfileTab) || 'overview');
  const [following, setFollowing] = useState(false);
  const [followBusy, setFollowBusy] = useState(false);

  const isOwnProfile = Boolean(user && profile && user.id === profile.id);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const key = profileKey || user?.id;
      if (!key) {
        setProfile(null);
        setLoading(false);
        return;
      }

      if (user && (key === user.id || !profileKey)) {
        await ensureUsername(user.id, user.name || user.email?.split('@')[0] || 'user');
      }

      const p = await fetchPublicProfile(key);
      if (!p) {
        setError('Profile not found.');
        setProfile(null);
        return;
      }

      if (p.is_public === false && user?.id !== p.id) {
        setError('This profile is private.');
        setProfile(null);
        return;
      }

      setProfile(p);
      const s = await fetchProfileStats(p.id);
      setStats(s);

      if (user && user.id !== p.id) {
        setFollowing(await isFollowing(user.id, p.id));
      }
    } catch (e: any) {
      console.error(e);
      setError(e.message || 'Failed to load profile.');
    } finally {
      setLoading(false);
    }
  }, [profileKey, user]);

  useEffect(() => {
    if (!authLoading) load();
  }, [authLoading, load]);

  const handleFollow = async () => {
    if (!user || !profile || isOwnProfile) return;
    setFollowBusy(true);
    try {
      if (following) {
        await unfollowUser(user.id, profile.id);
        setFollowing(false);
        setStats((s) => ({ ...s, followers_count: Math.max(0, s.followers_count - 1) }));
      } else {
        await followUser(user.id, profile.id);
        setFollowing(true);
        setStats((s) => ({ ...s, followers_count: s.followers_count + 1 }));
      }
    } catch (e: any) {
      console.error(e);
    } finally {
      setFollowBusy(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-rose-500" />
      </div>
    );
  }

  if (!user && !profileKey) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <User className="mx-auto h-12 w-12 text-slate-600 mb-3" />
        <h2 className="text-xl font-black italic uppercase tracking-tight text-white">
          Sign in to view your profile
        </h2>
        <p className="text-xs text-slate-400 mt-1 mb-6 font-medium">
          Track anime, earn XP, and join the AniVault community.
        </p>
        <button
          onClick={() => navigate('/login')}
          className="rounded-full bg-rose-600 hover:bg-rose-700 px-6 py-3 text-xs font-black text-white shadow-lg transition-all"
        >
          SIGN IN NOW
        </button>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <EyeOff className="mx-auto h-12 w-12 text-slate-600 mb-3" />
        <h2 className="text-xl font-black italic uppercase tracking-tight text-white">
          {error || 'Profile not found'}
        </h2>
        <button
          onClick={() => navigate('/home')}
          className="mt-6 rounded-full bg-rose-600 hover:bg-rose-700 px-6 py-3 text-xs font-black text-white shadow-lg transition-all"
        >
          GO HOME
        </button>
      </div>
    );
  }

  const displayName = profile.display_name || profile.name;
  const level = profile.level ?? 1;
  const xp = profile.total_xp ?? 0;
  const cover =
    profile.cover_url ||
    'https://images.unsplash.com/photo-1578632767115-351597cf2477?w=1600&q=80';

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-6">
      <div className="relative overflow-hidden rounded-3xl border border-white/5 bg-[#0a0a10]">
        <div className="relative h-36 sm:h-48 md:h-56 w-full overflow-hidden">
          <img src={cover} alt="" className="h-full w-full object-cover opacity-60" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a10] via-[#0a0a10]/40 to-transparent" />
        </div>

        <div className="relative px-4 sm:px-6 pb-6 -mt-14 sm:-mt-16 flex flex-col sm:flex-row sm:items-end gap-4">
          <img
            src={getSafeAvatar(profile.avatar, profile.id)}
            alt={displayName}
            referrerPolicy="no-referrer"
            onError={(e) => {
              const t = e.currentTarget;
              if (!t.src.endsWith(DEFAULT_FALLBACK_AVATAR)) t.src = DEFAULT_FALLBACK_AVATAR;
            }}
            className="h-24 w-24 sm:h-28 sm:w-28 rounded-2xl border-4 border-[#0a0a10] object-cover shadow-xl shadow-rose-600/20 bg-slate-900"
          />

          <div className="flex-1 min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-black italic uppercase tracking-tight text-white truncate">
                {displayName}
              </h1>
              {profile.username && (
                <span className="text-xs font-bold text-rose-400">@{profile.username}</span>
              )}
              {profile.is_public === false && (
                <span className="inline-flex items-center gap-1 rounded-md bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-slate-300">
                  <EyeOff className="h-3 w-3" /> Private
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400 font-medium">
              <span className="inline-flex items-center gap-1 rounded-full bg-rose-600/20 border border-rose-600/30 px-2.5 py-0.5 text-rose-300 font-bold">
                <Award className="h-3 w-3" /> Lv.{level} · {getLevelLabel(level)}
              </span>
              <span className="inline-flex items-center gap-1">
                <Star className="h-3 w-3 text-amber-400" /> {xp} XP
              </span>
              {profile.location && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3 w-3" /> {profile.location}
                </span>
              )}
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3 w-3" /> Joined{' '}
                {new Date(profile.created_at).toLocaleDateString(undefined, {
                  year: 'numeric',
                  month: 'short',
                })}
              </span>
            </div>

            {profile.bio && (
              <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">{profile.bio}</p>
            )}
          </div>

          <div className="flex flex-wrap gap-2 shrink-0">
            {isOwnProfile ? (
              <>
                <button
                  onClick={() => navigate('/settings')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-xs font-bold text-slate-200 hover:bg-white/10 transition-all"
                >
                  <Settings className="h-3.5 w-3.5" /> Settings
                </button>
                <button
                  onClick={() => navigate('/notifications')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-xs font-bold text-slate-200 hover:bg-white/10 transition-all"
                >
                  <Bell className="h-3.5 w-3.5" /> Notifications
                </button>
              </>
            ) : user ? (
              <button
                onClick={handleFollow}
                disabled={followBusy}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-black transition-all ${
                  following
                    ? 'border border-white/10 bg-white/5 text-slate-200 hover:bg-rose-600/20 hover:text-rose-300'
                    : 'bg-rose-600 hover:bg-rose-700 text-white shadow-lg shadow-rose-600/20'
                }`}
              >
                {following ? (
                  <>
                    <UserMinus className="h-3.5 w-3.5" /> Unfollow
                  </>
                ) : (
                  <>
                    <UserPlus className="h-3.5 w-3.5" /> Follow
                  </>
                )}
              </button>
            ) : null}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 px-4 sm:px-6 pb-5">
          {[
            { label: 'Followers', value: stats.followers_count, icon: Users },
            { label: 'Following', value: stats.following_count, icon: UserPlus },
            { label: 'Completed', value: stats.total_anime_completed, icon: Film },
            { label: 'Episodes', value: stats.total_episodes_watched, icon: Play },
            { label: 'Reviews', value: stats.total_reviews, icon: MessageSquare },
          ].map((s) => (
            <div
              key={s.label}
              className="rounded-2xl border border-white/5 bg-black/30 px-3 py-2.5 text-center"
            >
              <p className="text-lg font-black text-white">{s.value}</p>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center justify-center gap-1">
                <s.icon className="h-3 w-3 text-rose-500" /> {s.label}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className="flex gap-1 overflow-x-auto pb-1">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-all ${
                active
                  ? 'bg-rose-600 text-white shadow-md shadow-rose-600/30'
                  : 'bg-white/5 text-slate-400 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      <div className="rounded-3xl border border-white/5 bg-[#0a0a10] p-5 sm:p-6 min-h-[200px]">
        {tab === 'overview' && (
          <div className="space-y-6">
            <div>
              <h3 className="text-sm font-black uppercase tracking-wide text-white mb-3 border-l-4 border-rose-600 pl-3">
                About
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed">{profile.bio || 'No bio yet.'}</p>
            </div>

            {isOwnProfile && (
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-black uppercase tracking-wide text-white border-l-4 border-rose-600 pl-3">
                    Continue Watching
                  </h3>
                  <button
                    type="button"
                    onClick={() => setTab('continue')}
                    className="text-[11px] font-bold text-rose-400 hover:text-rose-300"
                  >
                    View all
                  </button>
                </div>
                <ContinueWatchingSection navigate={navigate} limit={6} />
              </div>
            )}

            {isOwnProfile && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <button
                  onClick={() => navigate('/watchlist')}
                  className="rounded-2xl border border-white/5 bg-black/40 p-4 text-center hover:border-rose-600/40 transition-all"
                >
                  <Heart className="mx-auto h-5 w-5 text-rose-500 mb-1" />
                  <p className="text-lg font-black text-white">{favorites.length}</p>
                  <p className="text-[10px] text-slate-500 font-bold uppercase">Watchlist</p>
                </button>
                <button
                  onClick={() => navigate('/history')}
                  className="rounded-2xl border border-white/5 bg-black/40 p-4 text-center hover:border-rose-600/40 transition-all"
                >
                  <History className="mx-auto h-5 w-5 text-rose-500 mb-1" />
                  <p className="text-lg font-black text-white">{watchHistory.length}</p>
                  <p className="text-[10px] text-slate-500 font-bold uppercase">History</p>
                </button>
                <button
                  onClick={() => setTab('list')}
                  className="rounded-2xl border border-white/5 bg-black/40 p-4 text-center hover:border-rose-600/40 transition-all"
                >
                  <List className="mx-auto h-5 w-5 text-rose-500 mb-1" />
                  <p className="text-lg font-black text-white">{stats.total_anime_completed}</p>
                  <p className="text-[10px] text-slate-500 font-bold uppercase">Completed</p>
                </button>
                <button
                  onClick={() => setTab('achievements')}
                  className="rounded-2xl border border-white/5 bg-black/40 p-4 text-center hover:border-rose-600/40 transition-all"
                >
                  <Trophy className="mx-auto h-5 w-5 text-rose-500 mb-1" />
                  <p className="text-lg font-black text-white">—</p>
                  <p className="text-[10px] text-slate-500 font-bold uppercase">Badges</p>
                </button>
              </div>
            )}
          </div>
        )}

        {tab === 'continue' &&
          (isOwnProfile ? (
            <ContinueWatchingSection navigate={navigate} limit={24} />
          ) : (
            <p className="text-sm text-slate-400">Continue Watching is only visible on your own profile.</p>
          ))}

        {tab === 'list' && (
          <MyAnimeListSection navigate={navigate} userId={profile.id} canEdit={isOwnProfile} />
        )}

        {tab === 'watchlist' && (
          <div className="text-center py-8">
            <Heart className="mx-auto h-10 w-10 text-slate-600 mb-2" />
            <p className="text-sm text-slate-300 mb-4">
              {isOwnProfile
                ? `You have ${favorites.length} anime on your watchlist.`
                : 'Watchlist is private to each user.'}
            </p>
            {isOwnProfile && (
              <button
                onClick={() => navigate('/watchlist')}
                className="rounded-full bg-rose-600 hover:bg-rose-700 px-5 py-2 text-xs font-black text-white"
              >
                Open Watchlist
              </button>
            )}
          </div>
        )}

        {tab === 'history' && (
          <div className="text-center py-8">
            <History className="mx-auto h-10 w-10 text-slate-600 mb-2" />
            <p className="text-sm text-slate-300 mb-4">
              {isOwnProfile
                ? `${watchHistory.length} history entries recorded.`
                : 'Watch history is private.'}
            </p>
            {isOwnProfile && (
              <button
                onClick={() => navigate('/history')}
                className="rounded-full bg-rose-600 hover:bg-rose-700 px-5 py-2 text-xs font-black text-white"
              >
                Open History
              </button>
            )}
          </div>
        )}

        {(tab === 'reviews' || tab === 'achievements' || tab === 'followers' || tab === 'following') && (
          <EmptyState
            icon={tab === 'achievements' ? Trophy : tab === 'reviews' ? MessageSquare : Users}
            title={
              tab === 'reviews'
                ? 'Reviews'
                : tab === 'achievements'
                  ? 'Achievements'
                  : tab === 'followers'
                    ? 'Followers'
                    : 'Following'
            }
            hint="Full social features land in the next stages. Lists and Continue Watching are live now."
          />
        )}
      </div>
    </div>
  );
}

function EmptyState({
  icon: Icon,
  title,
  hint,
  actionLabel,
  onAction,
}: {
  icon: React.ElementType;
  title: string;
  hint: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-white/10 bg-black/20 p-10 text-center">
      <Icon className="mx-auto h-10 w-10 text-slate-600 mb-3" />
      <h3 className="text-sm font-black uppercase text-white">{title}</h3>
      <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">{hint}</p>
      {actionLabel && onAction && (
        <button
          onClick={onAction}
          className="mt-5 rounded-full bg-rose-600 hover:bg-rose-700 px-5 py-2 text-xs font-black text-white"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
