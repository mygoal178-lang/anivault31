import { api } from '../services/api';

export interface ResolvedAnimeMeta {
  mal_id: number;
  title: string;
  cover: string | null;
  score?: number | null;
}

const cache = new Map<number, ResolvedAnimeMeta>();

export async function resolveAnimeMeta(malId: number): Promise<ResolvedAnimeMeta> {
  if (cache.has(malId)) return cache.get(malId)!;

  try {
    const det = await api.getAnimeDetails(malId);
    const j = det.anilist || det.jikan || ({} as any);
    const local = det.local;
    const title =
      local?.custom_title ||
      j.title_english ||
      (typeof j.title === 'string' ? j.title : j.title?.english || j.title?.romaji) ||
      `Anime #${malId}`;
    const cover =
      local?.custom_cover_url ||
      j.images?.jpg?.large_image_url ||
      j.images?.jpg?.image_url ||
      j.coverImage?.large ||
      j.coverImage?.medium ||
      null;
    const score = j.score ?? j.averageScore ?? null;
    const meta = { mal_id: malId, title: String(title), cover, score };
    cache.set(malId, meta);
    return meta;
  } catch {
    try {
      const m = await api.getAnimeMetadata(malId);
      const title =
        m?.title_english ||
        (typeof m?.title === 'string' ? m.title : m?.title?.english || m?.title?.romaji) ||
        `Anime #${malId}`;
      const cover =
        m?.images?.jpg?.image_url ||
        m?.coverImage?.large ||
        m?.cover_url ||
        null;
      const meta = {
        mal_id: malId,
        title: String(title),
        cover,
        score: m?.score ?? m?.averageScore ?? null,
      };
      cache.set(malId, meta);
      return meta;
    } catch {
      const fallback = { mal_id: malId, title: `Anime #${malId}`, cover: null, score: null };
      cache.set(malId, fallback);
      return fallback;
    }
  }
}

export async function resolveAnimeMetaMany(malIds: number[]): Promise<Map<number, ResolvedAnimeMeta>> {
  const unique = Array.from(new Set(malIds.filter(Boolean)));
  const map = new Map<number, ResolvedAnimeMeta>();
  await Promise.all(
    unique.map(async (id) => {
      map.set(id, await resolveAnimeMeta(id));
    })
  );
  return map;
}
