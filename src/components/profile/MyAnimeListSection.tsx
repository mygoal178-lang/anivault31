import React, { useCallback, useEffect, useState } from 'react';
import {
  List,
  Loader2,
  Star,
  Trash2,
  ChevronDown,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  fetchUserAnimeList,
  setAnimeListStatus,
  removeFromAnimeList,
} from '../../services/profileService';
import { resolveAnimeMetaMany, ResolvedAnimeMeta } from '../../lib/animeMeta';
import { animePath } from '../../lib/seo';
import type { AnimeListStatus, UserAnimeListRecord } from '../../types';

const STATUSES: { id: AnimeListStatus; label: string }[] = [
  { id: 'watching', label: 'Watching' },
  { id: 'completed', label: 'Completed' },
  { id: 'plan_to_watch', label: 'Plan to Watch' },
  { id: 'on_hold', label: 'On Hold' },
  { id: 'dropped', label: 'Dropped' },
];

interface Props {
  navigate: (route: string) => void;
  userId: string;
  /** If false, list is read-only (viewing someone else's public profile) */
  canEdit?: boolean;
}

export function MyAnimeListSection({ navigate, userId, canEdit = true }: Props) {
  const { showToast } = useAuth();
  const [status, setStatus] = useState<AnimeListStatus>('watching');
  const [rows, setRows] = useState<UserAnimeListRecord[]>([]);
  const [meta, setMeta] = useState<Map<number, ResolvedAnimeMeta>>(new Map());
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [counts, setCounts] = useState<Record<AnimeListStatus, number>>({
    watching: 0,
    completed: 0,
    plan_to_watch: 0,
    on_hold: 0,
    dropped: 0,
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const all = await fetchUserAnimeList(userId);
      const nextCounts: Record<AnimeListStatus, number> = {
        watching: 0,
        completed: 0,
        plan_to_watch: 0,
        on_hold: 0,
        dropped: 0,
      };
      for (const r of all) {
        if (nextCounts[r.status] !== undefined) nextCounts[r.status]++;
      }
      setCounts(nextCounts);
      const filtered = all.filter((r) => r.status === status);
      setRows(filtered);
      const m = await resolveAnimeMetaMany(filtered.map((r) => r.anime_mal_id));
      setMeta(m);
    } catch (e: any) {
      console.error(e);
      showToast?.(e.message || 'Failed to load anime list', 'error');
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [userId, status]);

  useEffect(() => {
    load();
  }, [load]);

  const moveTo = async (animeMalId: number, next: AnimeListStatus) => {
    if (!canEdit) return;
    setBusyId(animeMalId);
    try {
      await setAnimeListStatus(userId, animeMalId, next);
      showToast(`Moved to ${STATUSES.find((s) => s.id === next)?.label || next}`);
      await load();
    } catch (e: any) {
      showToast(e.message || 'Failed to update status', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (animeMalId: number) => {
    if (!canEdit) return;
    setBusyId(animeMalId);
    try {
      await removeFromAnimeList(userId, animeMalId);
      showToast('Removed from list', 'info');
      await load();
    } catch (e: any) {
      showToast(e.message || 'Failed to remove', 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5">
        {STATUSES.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setStatus(s.id)}
            className={`rounded-xl px-3 py-1.5 text-[11px] font-bold transition-all ${
              status === s.id
                ? 'bg-rose-600 text-white shadow-md shadow-rose-600/20'
                : 'bg-white/5 text-slate-400 hover:bg-white/10 hover:text-white'
            }`}
          >
            {s.label}
            <span className="ml-1.5 opacity-70">{counts[s.id]}</span>
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-7 w-7 animate-spin text-rose-500" />
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/10 bg-black/20 p-10 text-center">
          <List className="mx-auto h-10 w-10 text-slate-600 mb-3" />
          <h3 className="text-sm font-black uppercase text-white">No anime in {STATUSES.find((s) => s.id === status)?.label}</h3>
          <p className="text-xs text-slate-400 mt-1">
            {canEdit
              ? 'Open any anime page and set a list status to add it here.'
              : 'This list is empty.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {rows.map((row) => {
            const m = meta.get(row.anime_mal_id);
            const title = m?.title || `Anime #${row.anime_mal_id}`;
            return (
              <div
                key={row.id}
                className="flex gap-3 rounded-2xl border border-white/5 bg-black/40 p-3 hover:border-rose-600/30 transition-all"
              >
                <button
                  type="button"
                  onClick={() => navigate(animePath(row.anime_mal_id, title))}
                  className="h-24 w-16 shrink-0 overflow-hidden rounded-xl bg-slate-900"
                >
                  {m?.cover ? (
                    <img src={m.cover} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-[10px] text-slate-600">No art</div>
                  )}
                </button>

                <div className="flex min-w-0 flex-1 flex-col justify-between">
                  <div>
                    <button
                      type="button"
                      onClick={() => navigate(animePath(row.anime_mal_id, title))}
                      className="text-left text-xs font-bold text-white line-clamp-2 hover:text-rose-300"
                    >
                      {title}
                    </button>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[10px] text-slate-400">
                      {m?.score != null && (
                        <span className="inline-flex items-center gap-0.5 text-amber-300">
                          <Star className="h-3 w-3 fill-amber-400" /> {m.score}
                        </span>
                      )}
                      {row.score != null && (
                        <span className="text-rose-300">Your score: {row.score}/10</span>
                      )}
                      {row.episodes_watched > 0 && (
                        <span>Eps watched: {row.episodes_watched}</span>
                      )}
                    </div>
                  </div>

                  {canEdit && (
                    <div className="flex items-center gap-2 mt-2">
                      <div className="relative flex-1">
                        <select
                          value={row.status}
                          disabled={busyId === row.anime_mal_id}
                          onChange={(e) => moveTo(row.anime_mal_id, e.target.value as AnimeListStatus)}
                          className="w-full appearance-none rounded-lg border border-white/10 bg-white/5 py-1.5 pl-2 pr-7 text-[10px] font-bold text-slate-200 focus:border-rose-600 focus:outline-none"
                        >
                          {STATUSES.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.label}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3 w-3 -translate-y-1/2 text-slate-500" />
                      </div>
                      <button
                        type="button"
                        title="Remove from list"
                        disabled={busyId === row.anime_mal_id}
                        onClick={() => remove(row.anime_mal_id)}
                        className="rounded-lg border border-white/10 p-1.5 text-slate-500 hover:text-rose-400 hover:border-rose-500/30"
                      >
                        {busyId === row.anime_mal_id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
