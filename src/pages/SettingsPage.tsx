import React, { useEffect, useState } from 'react';
import {
  Settings,
  User,
  Lock,
  Bell,
  Eye,
  EyeOff,
  Save,
  Loader2,
  LogOut,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getSafeAvatar, ANIME_AVATARS, DEFAULT_FALLBACK_AVATAR } from '../lib/avatars';
import { ANIME_COVERS, getSafeCover } from '../lib/covers';
import { updateUserProfile, fetchOrCreatePreferences } from '../services/profileService';
import { supabase } from '../lib/supabase';
import type { UserPreferences } from '../types';

interface SettingsPageProps {
  navigate: (route: string) => void;
}

export function SettingsPage({ navigate }: SettingsPageProps) {
  const { user, logout, showToast, refreshMe, isLoading: authLoading } = useAuth();
  const [saving, setSaving] = useState(false);
  const [section, setSection] = useState<'profile' | 'account' | 'privacy' | 'notifications'>('profile');

  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [bio, setBio] = useState('');
  const [location, setLocation] = useState('');
  const [avatar, setAvatar] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [isPublic, setIsPublic] = useState(true);

  const [prefs, setPrefs] = useState<UserPreferences | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordBusy, setPasswordBusy] = useState(false);

  useEffect(() => {
    if (!user) return;
    setDisplayName(user.display_name || user.name || '');
    setUsername(user.username || '');
    setBio(user.bio || '');
    setLocation(user.location || '');
    setAvatar(user.avatar || '');
    setCoverUrl(user.cover_url || '');
    setIsPublic(user.is_public !== false);

    fetchOrCreatePreferences(user.id)
      .then(setPrefs)
      .catch(() => {});
  }, [user]);

  if (authLoading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-rose-500" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <Settings className="mx-auto h-12 w-12 text-slate-600 mb-3" />
        <h2 className="text-xl font-black italic uppercase text-white">Sign in required</h2>
        <button
          onClick={() => navigate('/login')}
          className="mt-6 rounded-full bg-rose-600 px-6 py-3 text-xs font-black text-white"
        >
          SIGN IN
        </button>
      </div>
    );
  }

  const saveProfile = async () => {
    setSaving(true);
    try {
      await updateUserProfile(user.id, {
        name: displayName,
        display_name: displayName,
        username: username || undefined,
        bio,
        location,
        avatar,
        cover_url: coverUrl,
        is_public: isPublic,
      });
      await refreshMe();
      showToast('Profile saved successfully!');
    } catch (e: any) {
      showToast(e.message || 'Failed to save profile', 'error');
    } finally {
      setSaving(false);
    }
  };

  const changePassword = async () => {
    if (newPassword.length < 6) {
      showToast('Password must be at least 6 characters.', 'error');
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast('Passwords do not match.', 'error');
      return;
    }
    setPasswordBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      setNewPassword('');
      setConfirmPassword('');
      showToast('Password updated.');
    } catch (e: any) {
      showToast(e.message || 'Failed to update password', 'error');
    } finally {
      setPasswordBusy(false);
    }
  };

  const savePrefs = async () => {
    if (!prefs) return;
    setSaving(true);
    try {
      const { error } = await supabase.from('user_preferences').upsert({
        user_id: user.id,
        notification_settings: prefs.notification_settings,
        privacy_settings: { ...prefs.privacy_settings, profile_public: isPublic },
        updated_at: new Date().toISOString(),
      });
      if (error) throw error;
      await updateUserProfile(user.id, { is_public: isPublic });
      await refreshMe();
      showToast('Preferences saved.');
    } catch (e: any) {
      showToast(e.message || 'Failed to save preferences', 'error');
    } finally {
      setSaving(false);
    }
  };

  const navItems = [
    { id: 'profile' as const, label: 'Profile', icon: User },
    { id: 'account' as const, label: 'Account', icon: Lock },
    { id: 'privacy' as const, label: 'Privacy', icon: Eye },
    { id: 'notifications' as const, label: 'Notifications', icon: Bell },
  ];

  const previewCover = getSafeCover(coverUrl);

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 lg:px-8 space-y-6">
      <div>
        <h1 className="text-2xl font-black italic uppercase tracking-tight text-white flex items-center gap-2 border-l-4 border-rose-600 pl-3">
          <Settings className="h-6 w-6 text-rose-500" /> Account Settings
        </h1>
        <p className="text-xs text-slate-400 font-medium pl-4 mt-1">Manage your AniVault profile and preferences</p>
      </div>

      <div className="flex flex-col md:flex-row gap-6">
        {/* Side nav */}
        <div className="md:w-48 shrink-0 flex md:flex-col gap-1 overflow-x-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setSection(item.id)}
                className={`flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-bold transition-all whitespace-nowrap ${
                  active
                    ? 'bg-rose-600 text-white'
                    : 'bg-white/5 text-slate-400 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" /> {item.label}
              </button>
            );
          })}
          <button
            onClick={() => navigate(user.username ? `/profile/${user.username}` : '/profile')}
            className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-bold text-slate-400 hover:bg-white/10 hover:text-white"
          >
            View profile
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 rounded-3xl border border-white/5 bg-[#0a0a10] p-5 sm:p-6 space-y-5">
          {section === 'profile' && (
            <>
              {/* Avatar */}
              <div className="flex items-center gap-4">
                <img
                  src={getSafeAvatar(avatar, user.id)}
                  alt=""
                  className="h-16 w-16 rounded-2xl border-2 border-rose-500/50 object-cover"
                  onError={(e) => {
                    e.currentTarget.src = DEFAULT_FALLBACK_AVATAR;
                  }}
                />
                <div>
                  <p className="text-xs font-bold text-white">Avatar</p>
                  <p className="text-[10px] text-slate-500">Pick an anime avatar below</p>
                </div>
              </div>

              <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                {ANIME_AVATARS.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setAvatar(a.url)}
                    className={`rounded-xl overflow-hidden border-2 transition-all ${
                      avatar === a.url || avatar?.split('?')[0] === a.url.split('?')[0]
                        ? 'border-rose-500 scale-105'
                        : 'border-transparent opacity-70 hover:opacity-100'
                    }`}
                    title={a.name}
                  >
                    <img src={a.url} alt={a.name} className="aspect-square object-cover" />
                  </button>
                ))}
              </div>

              {/* Cover background */}
              <div className="pt-2">
                <p className="text-xs font-bold text-white mb-1">Profile cover background</p>
                <p className="text-[10px] text-slate-500 mb-2">Pick a banner for your profile page</p>

                <div className="relative h-24 sm:h-28 w-full overflow-hidden rounded-2xl border border-white/10 mb-3">
                  <img
                    src={previewCover}
                    alt="Cover preview"
                    className="h-full w-full object-cover opacity-80"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a10] via-transparent to-transparent" />
                  <span className="absolute bottom-2 left-3 text-[10px] font-bold uppercase tracking-wider text-white/80">
                    Preview
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {ANIME_COVERS.map((c) => {
                    const selected =
                      coverUrl === c.url || coverUrl?.split('?')[0] === c.url.split('?')[0];
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setCoverUrl(c.url)}
                        className={`relative overflow-hidden rounded-xl border-2 transition-all text-left ${
                          selected
                            ? 'border-rose-500 ring-1 ring-rose-500/40'
                            : 'border-transparent opacity-75 hover:opacity-100'
                        }`}
                        title={c.name}
                      >
                        <img src={c.url} alt={c.name} className="aspect-video w-full object-cover" />
                        <span className="absolute inset-x-0 bottom-0 bg-black/55 px-1.5 py-0.5 text-[9px] font-bold text-white truncate">
                          {c.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <Field label="Display name" value={displayName} onChange={setDisplayName} />
              <Field
                label="Username"
                value={username}
                onChange={setUsername}
                hint="Letters, numbers, underscores. Unique."
              />
              <div>
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Bio</label>
                <textarea
                  value={bio}
                  onChange={(e) => setBio(e.target.value.slice(0, 500))}
                  rows={3}
                  className="mt-1 w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-rose-600 focus:outline-none"
                  placeholder="Tell the community about your favorite anime..."
                />
                <p className="text-[10px] text-slate-500 mt-0.5">{bio.length}/500</p>
              </div>
              <Field label="Location (optional)" value={location} onChange={setLocation} />

              <button
                onClick={saveProfile}
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-700 px-5 py-2.5 text-xs font-black text-white disabled:opacity-50"
              >
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                Save profile
              </button>
            </>
          )}

          {section === 'account' && (
            <>
              <div className="rounded-2xl border border-white/5 bg-black/30 p-4">
                <p className="text-[11px] font-bold uppercase text-slate-500">Email</p>
                <p className="text-sm text-white font-medium">{user.email}</p>
                <p className="text-[10px] text-slate-500 mt-1">
                  Change email via Supabase Auth recovery if needed (coming soon in UI).
                </p>
              </div>

              <div className="space-y-3">
                <p className="text-xs font-black uppercase text-white">Change password</p>
                <input
                  type="password"
                  placeholder="New password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white focus:border-rose-600 focus:outline-none"
                />
                <input
                  type="password"
                  placeholder="Confirm password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white focus:border-rose-600 focus:outline-none"
                />
                <button
                  onClick={changePassword}
                  disabled={passwordBusy}
                  className="inline-flex items-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-700 px-5 py-2.5 text-xs font-black text-white disabled:opacity-50"
                >
                  {passwordBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Lock className="h-3.5 w-3.5" />}
                  Update password
                </button>
              </div>

              <div className="border-t border-white/5 pt-4 space-y-2">
                <button
                  onClick={async () => {
                    await logout();
                    navigate('/home');
                  }}
                  className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-4 py-2 text-xs font-bold text-slate-300 hover:bg-white/5"
                >
                  <LogOut className="h-3.5 w-3.5" /> Sign out
                </button>
                <p className="text-[10px] text-slate-500 flex items-center gap-1">
                  <Trash2 className="h-3 w-3" /> Account deletion will be available after admin moderation tools ship.
                </p>
              </div>
            </>
          )}

          {section === 'privacy' && (
            <>
              <label className="flex items-center justify-between rounded-2xl border border-white/5 bg-black/30 px-4 py-3 cursor-pointer">
                <div>
                  <p className="text-xs font-bold text-white flex items-center gap-2">
                    {isPublic ? <Eye className="h-3.5 w-3.5 text-emerald-400" /> : <EyeOff className="h-3.5 w-3.5 text-slate-400" />}
                    Public profile
                  </p>
                  <p className="text-[10px] text-slate-500">Others can view your profile, lists, and activity</p>
                </div>
                <input
                  type="checkbox"
                  checked={isPublic}
                  onChange={(e) => setIsPublic(e.target.checked)}
                  className="h-4 w-4 rounded accent-rose-600"
                />
              </label>
              <button
                onClick={savePrefs}
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-700 px-5 py-2.5 text-xs font-black text-white disabled:opacity-50"
              >
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                Save privacy
              </button>
            </>
          )}

          {section === 'notifications' && prefs && (
            <>
              {(['follows', 'likes', 'replies', 'activity'] as const).map((key) => (
                <label
                  key={key}
                  className="flex items-center justify-between rounded-2xl border border-white/5 bg-black/30 px-4 py-3 cursor-pointer"
                >
                  <p className="text-xs font-bold text-white capitalize">{key} notifications</p>
                  <input
                    type="checkbox"
                    checked={Boolean(prefs.notification_settings?.[key])}
                    onChange={(e) =>
                      setPrefs({
                        ...prefs,
                        notification_settings: {
                          ...prefs.notification_settings,
                          [key]: e.target.checked,
                        },
                      })
                    }
                    className="h-4 w-4 rounded accent-rose-600"
                  />
                </label>
              ))}
              <button
                onClick={savePrefs}
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-700 px-5 py-2.5 text-xs font-black text-white disabled:opacity-50"
              >
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                Save notifications
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  hint,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  hint?: string;
}) {
  return (
    <div>
      <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{label}</label>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white focus:border-rose-600 focus:outline-none"
      />
      {hint && <p className="text-[10px] text-slate-500 mt-0.5">{hint}</p>}
    </div>
  );
}
