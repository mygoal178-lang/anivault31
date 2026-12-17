import React, { useEffect, useState } from 'react';
import { Play, X, Clock, Loader2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { supabase } from '../../lib/supabase';
import { resolveAnimeMetaMany, ResolvedAnimeMeta } from '../../lib/animeMeta';
import { watchPath } from '../../lib/seo';
import type { WatchHistoryRecord } from '../../types';

interface Props {
  navigate: (route: string) => void;
  /** limit cards shown */
  limit?: number;
}

export function ContinueWatchingSection({ navigate, limit = 12 }: Props) {
  const { user, watchHistory, refreshMe, showToast } = useAuth();
  const [meta, setMeta] = useState<Map<number, ResolvedAnimeMeta>>(new Map());
  const [loadingMeta, setLoadingMeta] = useState(false);
  const [removing, setRemoving] = useState<number | null>(null);

  // Latest incomplete entry per anime
  const items: WatchHistoryRecord[] = (() => {
    const seen = new Set<number>();
    const out: WatchHistoryRecord[] = [];
    for (const h of watchHistory) {
      if (h.completed) continue;
      if (seen.has(h.anime_mal_id)) continue;
      seen.add(h.anime_mal_id);
      out.push(h);
      if (out.length >= limit) break;
    }
    return out;
  })();

  useEffect(() => {
    if (items.length === 0) {
      setMeta(new Map());
      return;
    }
    let cancelled = false;
    setLoadingMeta(true);
    resolveAnimeMetaMany(items.map((i) => i.anime_mal_id))
      .then((m) => {
        if (!cancelled) setMeta(m);
      })
      .finally(() => {
        if (!cancelled) setLoadingMeta(false);
      });
    return () => {
      cancelled = true;
    };
  }, [items.map((i) => i.anime_mal_id).join(',')]);

  const removeAnime = async (animeMalId: number) => {
    if (!user) return;
    setRemoving(animeMalId);
    try {
      // Remove incomplete progress for this anime so it leaves Continue Watching
      const { error } = await supabase
        .from('watch_history')
        .delete()
        .eq('user_id', user.id)
        .eq('anime_mal_id', animeMalId)
        .eq('completed', false);
      if (error) throw error;
      await refreshMe();
      showToast('Removed from Continue Watching', 'info');
    } catch (e: any) {
      showToast(e.message || 'Failed to remove', 'error');
    } finally {
      setRemoving(null);
    }
  };

  if (!user) return null;

  if (items.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-white/10 bg-black/20 p-10 text-center">
        <Clock className="mx-auto h-10 w-10 text-slate-600 mb-3" />
        <h3 className="text-sm font-black uppercase text-white">Nothing to continue</h3>
        <p className="text-xs text-slate-400 mt-1">Start an episode and progress will show up here.</p>
        <button
          onClick={() => navigate('/home')}
          className="mt-5 rounded-full bg-rose-600 hover:bg-rose-700 px-5 py-2 text-xs font-black text-white"
        >
          Browse anime
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {loadingMeta && (
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading covers…
        </div>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {items.map((item) => {
          const m = meta.get(item.anime_mal_id);
          const title = m?.title || `Anime #${item.anime_mal_id}`;
          const pct =
            item.duration_seconds > 0
              ? Math.min(100, Math.floor((item.progress_seconds / item.duration_seconds) * 100))
              : 0;

          return (
            <div
              key={item.id}
              className="group relative flex gap-3 rounded-2xl border border-white/5 bg-black/40 p-3 hover:border-rose-600/40 transition-all"
            >
              <button
                type="button"
                onClick={() => navigate(watchPath(item.anime_mal_id, item.episode_number, title))}
                className="relative h-24 w-16 shrink-0 overflow-hidden rounded-xl bg-slate-900"
              >
                {m?.cover ? (
                  <img src={m.cover} alt="" className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full items-center justify-center text-slate-600 text-[10px]">No art</div>
                )}
                <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity">
                  <Play className="h-6 w-6 fill-white text-white" />
                </div>
              </button>

              <div className="flex min-w-0 flex-1 flex-col justify-between">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-wider text-rose-500">
                    Episode {item.episode_number}
                  </p>
                  <button
                    type="button"
                    onClick={() => navigate(watchPath(item.anime_mal_id, item.episode_number, title))}
                    className="text-left text-xs font-bold text-white line-clamp-2 hover:text-rose-300"
                  >
                    {title}
                  </button>
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between text-[10px] text-slate-500">
                    <span>{pct}%</span>
                    <span>
                      {Math.floor(item.progress_seconds / 60)}:
                      {String(Math.floor(item.progress_seconds % 60)).padStart(2, '0')}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div className="h-full rounded-full bg-rose-600" style={{ width: `${pct}%` }} />
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate(watchPath(item.anime_mal_id, item.episode_number, title))}
                    className="w-full rounded-lg bg-rose-600/90 hover:bg-rose-600 py-1.5 text-[10px] font-black uppercase text-white"
                  >
                    Continue
                  </button>
                </div>
              </div>

              <button
                type="button"
                title="Remove from Continue Watching"
                disabled={removing === item.anime_mal_id}
                onClick={() => removeAnime(item.anime_mal_id)}
                className="absolute top-2 right-2 rounded-lg p-1 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 opacity-0 group-hover:opacity-100 transition-all"
              >
                {removing === item.anime_mal_id ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <X className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
