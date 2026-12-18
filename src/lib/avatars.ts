// AniVault Anime Avatar System
// 16 popular anime character profile pictures

export interface AnimeAvatarOption {
  id: string;
  name: string;
  url: string;
  style: string;
}

// v2 query forces browsers / CDNs to drop cached 404s from the old SVG era
const V = 'v2';

export const ANIME_AVATARS: AnimeAvatarOption[] = [
  { id: 'avatar-01', name: 'Luffy', url: `/avatars/avatar-01.png?${V}`, style: 'One Piece' },
  { id: 'avatar-02', name: 'Zoro', url: `/avatars/avatar-02.png?${V}`, style: 'One Piece' },
  { id: 'avatar-03', name: 'Naruto', url: `/avatars/avatar-03.png?${V}`, style: 'Naruto' },
  { id: 'avatar-04', name: 'Itachi', url: `/avatars/avatar-04.png?${V}`, style: 'Naruto' },
  { id: 'avatar-05', name: 'Gojo', url: `/avatars/avatar-05.png?${V}`, style: 'Jujutsu Kaisen' },
  { id: 'avatar-06', name: 'Tanjiro', url: `/avatars/avatar-06.png?${V}`, style: 'Demon Slayer' },
  { id: 'avatar-07', name: 'Goku', url: `/avatars/avatar-07.png?${V}`, style: 'Dragon Ball' },
  { id: 'avatar-08', name: 'Eren', url: `/avatars/avatar-08.png?${V}`, style: 'Attack on Titan' },
  { id: 'avatar-09', name: 'Levi', url: `/avatars/avatar-09.png?${V}`, style: 'Attack on Titan' },
  { id: 'avatar-10', name: 'Ichigo', url: `/avatars/avatar-10.png?${V}`, style: 'Bleach' },
  { id: 'avatar-11', name: 'Shanks', url: `/avatars/avatar-11.png?${V}`, style: 'One Piece' },
  { id: 'avatar-12', name: 'Saitama', url: `/avatars/avatar-12.png?${V}`, style: 'One Punch Man' },
  { id: 'avatar-13', name: 'Light Yagami', url: `/avatars/avatar-13.png?${V}`, style: 'Death Note' },
  { id: 'avatar-14', name: 'L', url: `/avatars/avatar-14.png?${V}`, style: 'Death Note' },
  { id: 'avatar-15', name: 'Edward Elric', url: `/avatars/avatar-15.png?${V}`, style: 'Fullmetal Alchemist' },
  { id: 'avatar-16', name: 'Rimuru', url: `/avatars/avatar-16.png?${V}`, style: 'That Time I Got Reincarnated as a Slime' },
];

export const DEFAULT_FALLBACK_AVATAR = `/avatars/avatar-01.png?${V}`;

/**
 * Normalize avatar paths:
 * - ensure leading slash
 * - convert legacy .svg avatar paths to .png (old generated icons were removed)
 * - attach cache-bust query when missing
 */
function normalizeAvatarUrl(url: string): string {
  let u = url.trim();
  if (u.startsWith('avatars/')) u = `/${u}`;

  // Legacy SVG avatars no longer exist — map them to the new PNG set
  if (/\/avatars\/avatar-\d{2}\.svg/i.test(u)) {
    u = u.replace(/\.svg/i, '.png');
  }

  // Strip any previous query, then apply current cache-bust version for local avatars
  if (/\/avatars\/avatar-\d{2}\.png/i.test(u)) {
    u = u.split('?')[0] + `?${V}`;
  }

  return u;
}

/**
 * Randomly pick one avatar from the 16 anime options on new registration
 */
export function getRandomAvatar(): string {
  const index = Math.floor(Math.random() * ANIME_AVATARS.length);
  return ANIME_AVATARS[index].url;
}

/**
 * Deterministically pick an avatar based on a unique seed (User ID, email, or name).
 * Ensures existing users or sessions without an explicit avatar always get the exact
 * same consistent anime avatar every time they visit.
 */
export function getDeterministicAvatar(seed?: string | null): string {
  if (!seed || typeof seed !== 'string' || !seed.trim()) {
    return DEFAULT_FALLBACK_AVATAR;
  }

  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    const char = seed.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0; // Convert to 32bit integer
  }

  const index = Math.abs(hash) % ANIME_AVATARS.length;
  return ANIME_AVATARS[index].url;
}

/**
 * Safely resolves a user's avatar with fallbacks.
 * Returns the stored avatar URL if present and valid,
 * or deterministically calculates one from the provided seed (user ID / email),
 * never returning an empty string or null.
 *
 * Also rewrites any leftover .svg avatar paths to .png so existing DB rows keep working.
 */
export function getSafeAvatar(avatarUrl?: string | null, seed?: string | null): string {
  if (avatarUrl && typeof avatarUrl === 'string' && avatarUrl.trim()) {
    return normalizeAvatarUrl(avatarUrl);
  }
  return getDeterministicAvatar(seed);
}
