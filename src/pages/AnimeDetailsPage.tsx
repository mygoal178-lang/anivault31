import React, { useEffect, useState, useMemo } from 'react';
import {
  Star,
  Play,
  Heart,
  Film,
  Tv,
  Users,
  ChevronRight,
  X,
  AlertCircle,
  Plus,
  Search,
  CheckCircle2,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { AniListAnime, LocalEpisodeRecord } from '../types';
import { setPageSeo, setJsonLd, watchPath, animePath, getAnimeSlugTitle } from '../lib/seo';
import { AnimeListStatusControl } from '../components/AnimeListStatusControl';

interface AnimeDetailsPageProps {
  malId: number;
  navigate: (route: string) => void;
}

export function AnimeDetailsPage({ malId, navigate }: AnimeDetailsPageProps) {
  const { toggleFavorite, isFavorite, isAdmin, watchHistory } = useAuth();

  const [details, setDetails] = useState<{
    local: any;
    anilist?: AniListAnime;
    jikan?: AniListAnime;
    episodes: LocalEpisodeRecord[];
  } | null>(null);
  const [characters, setCharacters] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showTrailer, setShowTrailer] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedRangeIndex, setSelectedRangeIndex] = useState(0);
  const [episodeSearchQuery, setEpisodeSearchQuery] = useState('');

  const loadData = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [det, chars] = await Promise.all([
        api.getAnimeDetails(malId),
        api.getAnimeCharacters(malId).catch(() => []),
      ]);
      setDetails(det);
      setCharacters(chars.slice(0, 12));
    } catch (err: any) {
      setError(err.message || 'Failed to load anime information.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (malId) loadData();
  }, [malId]);

  useEffect(() => {
    if (!details) return;
    const local = details.local;
    const jikan = details.anilist || details.jikan || ({} as any);
    const title =
      local?.custom_title ||
      jikan.title_english ||
      (typeof jikan.title === 'string'
        ? jikan.title
        : jikan.title?.english || jikan.title?.romaji) ||
      `Anime #${malId}`;
    const synopsisRaw = local?.custom_description || jikan.synopsis || jikan.description || '';
    const synopsis = String(synopsisRaw).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const cover =
      local?.custom_cover_url ||
      jikan.images?.jpg?.large_image_url ||
      jikan.images?.jpg?.image_url ||
      jikan.coverImage?.extraLarge ||
      jikan.coverImage?.large ||
      null;
    const path = animePath(malId, title);
    const canonicalUrl = `https://www.anivault.online${path}`;
    setPageSeo({
      title: `${title} - Watch Online | AniVault`,
      description: synopsis
        ? `Watch ${title} online on AniVault. ${synopsis.slice(0, 130)}`
        : `Watch ${title} online on AniVault. Find episodes, information, and more.`,
      image: cover,
      url: path,
      type: 'video.tv_show',
    });
    const genresForLd = Array.isArray(jikan.genres)
      ? jikan.genres.map((g: any) => (typeof g === 'string' ? g : g.name)).filter(Boolean)
      : [];
    const episodeCount = jikan.episodes || details.episodes?.length || undefined;
    const jsonLd: Record<string, unknown> = {
      '@context': 'https://schema.org',
      '@type': 'TVSeries',
      name: title,
      description: synopsis.slice(0, 300) || `Watch ${title} online on AniVault.`,
      url: canonicalUrl,
    };
    if (cover) jsonLd.image = cover;
    if (genresForLd.length > 0) jsonLd.genre = genresForLd;
    if (episodeCount) jsonLd.numberOfEpisodes = episodeCount;
    if (jikan.year) jsonLd.datePublished = String(jikan.year);
    setJsonLd(jsonLd);
    if (typeof window !== 'undefined') {
      const current = window.location.pathname;
      if (current === `/anime/${malId}` && path !== current) {
        window.history.replaceState({}, '', path);
      }
    }
    return () => setJsonLd(null);
  }, [details, malId]);

  const uploadedEpisodes = useMemo(() => {
    if (!details?.episodes || !Array.isArray(details.episodes)) return [];
    const map = new Map<number, LocalEpisodeRecord>();
    for (const ep of details.episodes) {
      const epNum = Number(ep.episode_number);
      if (!isNaN(epNum)) {
        if (!map.has(epNum)) map.set(epNum, ep);
        else {
          const existing = map.get(epNum)!;
          const exTime = new Date(existing.updated_at || existing.created_at || 0).getTime();
          const curTime = new Date(ep.updated_at || ep.created_at || 0).getTime();
          if (curTime >= exTime) map.set(epNum, ep);
        }
      }
    }
    return Array.from(map.values()).sort(
      (a, b) => Number(a.episode_number) - Number(b.episode_number)
    );
  }, [details?.episodes]);

  const lastWatchedRecord = useMemo(() => {
    if (!watchHistory || watchHistory.length === 0) return null;
    return watchHistory.find((h) => Number(h.anime_mal_id) === Number(malId)) || null;
  }, [watchHistory, malId]);

  const lastWatchedEpNum = lastWatchedRecord ? Number(lastWatchedRecord.episode_number) : null;
  const CHUNK_SIZE = 100;
  const totalUploaded = uploadedEpisodes.length;
  const chunkCount = Math.max(1, Math.ceil(totalUploaded / CHUNK_SIZE));

  const episodeRanges = useMemo(() => {
    if (totalUploaded <= CHUNK_SIZE) return [];
    const ranges: Array<{ label: string; start: number; end: number }> = [];
    for (let i = 0; i < chunkCount; i++) {
      const startEp = uploadedEpisodes[i * CHUNK_SIZE]?.episode_number || i * CHUNK_SIZE + 1;
      const endIdx = Math.min((i + 1) * CHUNK_SIZE - 1, totalUploaded - 1);
      const endEp = uploadedEpisodes[endIdx]?.episode_number || (i + 1) * CHUNK_SIZE;
      ranges.push({
        label: `${String(startEp).padStart(3, '0')}-${String(endEp).padStart(3, '0')}`,
        start: i * CHUNK_SIZE,
        end: endIdx + 1,
      });
    }
    return ranges;
  }, [uploadedEpisodes, totalUploaded, chunkCount]);

  const displayedEpisodes = useMemo(() => {
    let list = uploadedEpisodes;
    if (episodeSearchQuery.trim()) {
      const queryNum = episodeSearchQuery.trim();
      list = list.filter((ep) => String(ep.episode_number).includes(queryNum));
    } else if (episodeRanges.length > 0) {
      const activeRange = episodeRanges[selectedRangeIndex];
      if (activeRange) list = list.slice(activeRange.start, activeRange.end);
    }
    return list;
  }, [uploadedEpisodes, episodeRanges, selectedRangeIndex, episodeSearchQuery]);

  if (isLoading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8 animate-pulse">
        <div className="h-80 w-full rounded-3xl bg-slate-900" />
        <div className="h-40 w-full rounded-2xl bg-slate-900/60" />
      </div>
    );
  }

  if (error || !details) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <AlertCircle className="mx-auto h-12 w-12 text-rose-400 mb-4" />
        <h2 className="text-2xl font-bold text-white mb-2">Anime Not Found</h2>
        <p className="text-slate-400 mb-6">{error || 'Could not locate anime details.'}</p>
        <button
          onClick={() => navigate('/home')}
          className="rounded-xl bg-purple-600 px-5 py-2.5 text-sm font-bold text-white shadow-lg hover:bg-purple-700 transition-colors"
        >
          Back to Home
        </button>
      </div>
    );
  }

  const { local } = details;
  const jikan = details.anilist || details.jikan || ({} as any);
  const inWatchlist = isFavorite(malId);
  const title = local?.custom_title || jikan.title_english || jikan.title || `Anime #${malId}`;
  const japaneseTitle = jikan.title_japanese;
  const synopsis = local?.custom_description || jikan.synopsis || 'No description available.';
  const coverUrl =
    local?.custom_cover_url || jikan.images?.jpg?.large_image_url || jikan.images?.jpg?.image_url;
  const bannerUrl = local?.custom_banner_url || coverUrl;
  const score = jikan.score;
  const rank = jikan.rank;
  const popularity = jikan.popularity;
  const duration = jikan.duration;
  const status = jikan.status;
  const genres = jikan.genres || [];
  const startEpisodeNumber =
    lastWatchedEpNum && uploadedEpisodes.some((e) => e.episode_number === lastWatchedEpNum)
      ? lastWatchedEpNum
      : uploadedEpisodes.length > 0
        ? uploadedEpisodes[0].episode_number
        : null;

  return (
    <div className="mx-auto max-w-7xl px-3.5 py-4 sm:px-6 lg:px-8 space-y-8">
      <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl border border-slate-800 bg-slate-950 shadow-2xl">
        <div className="absolute inset-0 z-0">
          <img src={bannerUrl} alt={title} className="h-full w-full object-cover opacity-30 blur-sm scale-105" />
          <div className="absolute inset-0 bg-gradient-to-r from-slate-950 via-slate-950/90 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-slate-950/60" />
        </div>

        <div className="relative z-10 flex flex-col md:flex-row items-center md:items-start gap-8 p-6 sm:p-10">
          <div className="w-52 sm:w-64 flex-shrink-0 overflow-hidden rounded-2xl border-2 border-purple-600/40 shadow-2xl">
            <img src={coverUrl} alt={title} className="h-full w-full object-cover" />
          </div>

          <div className="flex-1 space-y-4 text-center md:text-left">
            <div>
              <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 mb-2">
                <span className="rounded-full bg-purple-600 px-3 py-1 text-xs font-black text-white uppercase tracking-wider">
                  {jikan.type || 'TV'}
                </span>
                {status && (
                  <span className="rounded-full border border-emerald-500/40 bg-emerald-950/80 px-2.5 py-0.5 text-xs font-semibold text-emerald-300">
                    {status}
                  </span>
                )}
                {score && (
                  <span className="flex items-center gap-1 rounded-full border border-amber-500/40 bg-slate-900/80 px-2.5 py-0.5 text-xs font-bold text-amber-300">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                    <span>Score: {score}</span>
                  </span>
                )}
              </div>
              <h1 className="text-3xl font-black italic uppercase tracking-tight text-white sm:text-4xl md:text-5xl leading-tight">
                {title}
              </h1>
              {japaneseTitle && <p className="text-xs text-slate-400 mt-1 font-sans">{japaneseTitle}</p>}
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 max-w-lg mx-auto md:mx-0">
              {rank && (
                <div className="rounded-xl border border-white/10 bg-[#08080c] p-2.5 text-center">
                  <span className="block text-[10px] font-bold uppercase text-slate-400">Rank</span>
                  <span className="text-sm font-black text-white">#{rank}</span>
                </div>
              )}
              {popularity && (
                <div className="rounded-xl border border-white/10 bg-[#08080c] p-2.5 text-center">
                  <span className="block text-[10px] font-bold uppercase text-slate-400">Popularity</span>
                  <span className="text-sm font-black text-purple-400">#{popularity}</span>
                </div>
              )}
              {jikan.year && (
                <div className="rounded-xl border border-white/10 bg-[#08080c] p-2.5 text-center">
                  <span className="block text-[10px] font-bold uppercase text-slate-400">Season</span>
                  <span className="text-sm font-bold text-purple-300">
                    {jikan.season} {jikan.year}
                  </span>
                </div>
              )}
              {duration && (
                <div className="rounded-xl border border-white/10 bg-[#08080c] p-2.5 text-center">
                  <span className="block text-[10px] font-bold uppercase text-slate-400">Duration</span>
                  <span className="text-xs font-bold text-slate-200 truncate">{duration}</span>
                </div>
              )}
            </div>

            <div className="flex flex-wrap justify-center md:justify-start gap-2">
              {genres.map((g: any) => (
                <span
                  key={g.name || g.mal_id}
                  onClick={() => navigate(`/search?genre=${encodeURIComponent(g.name || g)}`)}
                  className="cursor-pointer rounded-full border border-purple-600/30 bg-purple-950/40 px-3 py-1 text-xs font-bold text-purple-200 hover:border-purple-500 hover:text-white transition-colors uppercase tracking-wider"
                >
                  {g.name || g}
                </span>
              ))}
            </div>

            <p className="text-sm text-slate-300 leading-relaxed text-left max-w-3xl">{synopsis}</p>

            <div className="pt-2 flex flex-wrap items-center justify-center md:justify-start gap-3">
              {startEpisodeNumber !== null ? (
                <button
                  id="start-watching-btn"
                  onClick={() => navigate(watchPath(malId, startEpisodeNumber, title))}
                  className="flex items-center gap-2.5 rounded-full bg-purple-600 hover:bg-purple-700 px-6 py-3.5 text-xs font-black text-white shadow-xl shadow-purple-600/30 hover:scale-105 transition-all uppercase tracking-wider"
                >
                  <Play className="h-4 w-4 fill-white" />
                  <span>
                    {lastWatchedEpNum === startEpisodeNumber
                      ? `CONTINUE WATCHING EP ${startEpisodeNumber}`
                      : `START WATCHING EP ${startEpisodeNumber}`}
                  </span>
                </button>
              ) : (
                <div className="rounded-full border border-white/10 bg-white/5 px-5 py-3 text-xs font-bold text-slate-400 uppercase tracking-wider">
                  No Episodes Available Yet
                </div>
              )}

              <button
                id="watchlist-toggle-btn"
                onClick={() => toggleFavorite(malId)}
                className={`flex items-center gap-2 rounded-full border px-5 py-3.5 text-xs font-black transition-all uppercase tracking-wider ${
                  inWatchlist
                    ? 'border-purple-600 bg-purple-600 text-white'
                    : 'border-white/10 bg-white/5 text-slate-200 hover:border-purple-500'
                }`}
              >
                <Heart className={`h-4 w-4 ${inWatchlist ? 'fill-white' : ''}`} />
                <span>{inWatchlist ? 'In Watchlist' : 'Add to Watchlist'}</span>
              </button>

              <AnimeListStatusControl animeMalId={malId} />

              {jikan.trailer?.embed_url && (
                <button
                  id="trailer-btn"
                  onClick={() => setShowTrailer(true)}
                  className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-5 py-3.5 text-xs font-bold text-slate-200 hover:border-purple-500 uppercase tracking-wider"
                >
                  <Film className="h-4 w-4 text-purple-400" />
                  <span>Trailer</span>
                </button>
              )}

              {isAdmin && (
                <button
                  id="manage-admin-btn"
                  onClick={() => navigate(`/admin`)}
                  className="flex items-center gap-2 rounded-full border border-purple-500/40 bg-purple-950/60 px-5 py-3.5 text-xs font-black text-purple-300 hover:bg-purple-900/80 uppercase tracking-wider"
                >
                  <Plus className="h-4 w-4" />
                  <span>Upload / Manage in Admin</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      <section
        id="anime-episodes-section"
        className="rounded-3xl border border-white/5 bg-[#0a0a10] p-4 sm:p-7 md:p-8 backdrop-blur-md shadow-xl"
      >
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-white/5 pb-4">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-purple-600/20 text-purple-400 border border-purple-500/30">
                <Tv className="h-4 w-4" />
              </div>
              <h2 className="text-xl font-black italic uppercase tracking-tight text-white sm:text-2xl">Episodes</h2>
              <span className="rounded-full bg-purple-950/80 border border-purple-600/40 px-2.5 py-0.5 text-xs font-bold text-purple-300">
                {uploadedEpisodes.length} {uploadedEpisodes.length === 1 ? 'Episode' : 'Episodes'}
              </span>
            </div>
            <p className="text-xs text-slate-400 font-medium mt-1">
              Select an episode number to start watching on AniVault.
            </p>
          </div>

          {uploadedEpisodes.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-500" />
                <input
                  type="text"
                  placeholder="Ep #"
                  value={episodeSearchQuery}
                  onChange={(e) => setEpisodeSearchQuery(e.target.value)}
                  className="w-24 rounded-xl border border-white/10 bg-black/40 py-2 pl-8 pr-2 text-xs text-white focus:border-purple-500 focus:outline-none"
                />
              </div>
              {episodeRanges.map((r, i) => (
                <button
                  key={r.label}
                  type="button"
                  onClick={() => {
                    setSelectedRangeIndex(i);
                    setEpisodeSearchQuery('');
                  }}
                  className={`rounded-lg px-2.5 py-1.5 text-[10px] font-bold ${
                    selectedRangeIndex === i && !episodeSearchQuery
                      ? 'bg-purple-600 text-white'
                      : 'bg-white/5 text-slate-400 hover:text-white'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {uploadedEpisodes.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/10 bg-black/20 p-10 text-center">
            <Tv className="mx-auto h-10 w-10 text-slate-600 mb-2" />
            <p className="text-sm font-bold text-slate-300">No episodes uploaded yet</p>
            <p className="text-xs text-slate-500 mt-1">Check back later or request this anime.</p>
          </div>
        ) : (
          <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 gap-2">
            {displayedEpisodes.map((ep) => {
              const isLast = lastWatchedEpNum === Number(ep.episode_number);
              return (
                <button
                  key={ep.id || ep.episode_number}
                  type="button"
                  onClick={() => navigate(watchPath(malId, ep.episode_number, title))}
                  className={`rounded-xl border px-2 py-3 text-center text-xs font-black transition-all ${
                    isLast
                      ? 'border-purple-500 bg-purple-600/30 text-purple-200'
                      : 'border-white/5 bg-black/40 text-slate-200 hover:border-purple-500/50 hover:bg-purple-950/40'
                  }`}
                >
                  {ep.episode_number}
                </button>
              );
            })}
          </div>
        )}
      </section>

      {characters.length > 0 && (
        <section className="rounded-3xl border border-white/5 bg-[#0a0a10] p-4 sm:p-6">
          <h2 className="text-lg font-black italic uppercase text-white mb-4 flex items-center gap-2 border-l-4 border-purple-600 pl-3">
            <Users className="h-5 w-5 text-purple-400" /> Characters
          </h2>
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-3">
            {characters.map((ch: any, i: number) => {
              const name = ch.name?.full || ch.name || 'Character';
              const img = ch.image?.large || ch.image?.medium || ch.images?.jpg?.image_url;
              return (
                <div key={i} className="text-center">
                  <div className="aspect-square overflow-hidden rounded-2xl bg-slate-900 border border-white/5 mb-1.5">
                    {img && <img src={img} alt={name} className="h-full w-full object-cover" />}
                  </div>
                  <p className="text-[10px] font-bold text-slate-300 line-clamp-2">{name}</p>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {showTrailer && jikan.trailer?.embed_url && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4" onClick={() => setShowTrailer(false)}>
          <div className="relative w-full max-w-3xl aspect-video" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setShowTrailer(false)}
              className="absolute -top-10 right-0 text-white hover:text-rose-400"
            >
              <X className="h-6 w-6" />
            </button>
            <iframe
              src={jikan.trailer.embed_url}
              title="Trailer"
              className="h-full w-full rounded-2xl"
              allowFullScreen
            />
          </div>
        </div>
      )}
    </div>
  );
}
