import React, { useEffect, useState } from 'react';
import { List, Loader2, Check } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { setAnimeListStatus, removeFromAnimeList, fetchUserAnimeList } from '../services/profileService';
import type { AnimeListStatus } from '../types';

const OPTIONS: { id: AnimeListStatus | ''; label: string }[] = [
  { id: '', label: 'Not on list' },
  { id: 'watching', label: 'Watching' },
  { id: 'completed', label: 'Completed' },
  { id: 'plan_to_watch', label: 'Plan to Watch' },
  { id: 'on_hold', label: 'On Hold' },
  { id: 'dropped', label: 'Dropped' },
];

interface Props {
  animeMalId: number;
  className?: string;
}

export function AnimeListStatusControl({ animeMalId, className = '' }: Props) {
  const { user, showToast } = useAuth();
  const [status, setStatus] = useState<AnimeListStatus | ''>('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) {
      setStatus('');
      return;
    }
    let cancelled = false;
    setLoading(true);
    fetchUserAnimeList(user.id)
      .then((rows) => {
        if (cancelled) return;
        const hit = rows.find((r) => r.anime_mal_id === animeMalId);
        setStatus(hit?.status || '');
      })
      .catch(() => {
        if (!cancelled) setStatus('');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user, animeMalId]);

  if (!user) {
    return (
      <button
        type="button"
        onClick={() => showToast('Sign in to manage your anime list.', 'error')}
        className={`flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-5 py-3.5 text-xs font-black uppercase tracking-wider text-slate-200 hover:border-rose-500 ${className}`}
      >
        <List className="h-4 w-4 text-rose-400" />
        My List
      </button>
    );
  }

  const onChange = async (next: AnimeListStatus | '') => {
    setSaving(true);
    try {
      if (!next) {
        await removeFromAnimeList(user.id, animeMalId);
        setStatus('');
        showToast('Removed from My Anime List', 'info');
      } else {
        await setAnimeListStatus(user.id, animeMalId, next);
        setStatus(next);
        showToast(`Added to ${OPTIONS.find((o) => o.id === next)?.label}`);
      }
    } catch (e: any) {
      showToast(e.message || 'Failed to update list', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={`relative inline-flex items-center ${className}`}>
      <List className="pointer-events-none absolute left-3.5 h-4 w-4 text-rose-400 z-10" />
      <select
        value={status}
        disabled={loading || saving}
        onChange={(e) => onChange(e.target.value as AnimeListStatus | '')}
        className="appearance-none rounded-full border border-white/10 bg-white/5 py-3.5 pl-10 pr-10 text-xs font-black uppercase tracking-wider text-slate-200 hover:border-rose-500 focus:border-rose-600 focus:outline-none disabled:opacity-50"
      >
        {OPTIONS.map((o) => (
          <option key={o.id || 'none'} value={o.id}>
            {o.label}
          </option>
        ))}
      </select>
      {(loading || saving) && (
        <Loader2 className="absolute right-3 h-3.5 w-3.5 animate-spin text-slate-400" />
      )}
      {!loading && !saving && status && (
        <Check className="absolute right-3 h-3.5 w-3.5 text-emerald-400" />
      )}
    </div>
  );
}
