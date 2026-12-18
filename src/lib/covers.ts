// AniVault Profile Cover Backgrounds
// 16 anime-themed profile banner options

export interface AnimeCoverOption {
  id: string;
  name: string;
  url: string;
  series: string;
}

const V = 'v1';

export const ANIME_COVERS: AnimeCoverOption[] = [
  { id: 'cover-01', name: 'One Piece', url: `/covers/cover-01.jpg?${V}`, series: 'One Piece' },
  { id: 'cover-02', name: 'Naruto', url: `/covers/cover-02.jpg?${V}`, series: 'Naruto' },
  { id: 'cover-03', name: 'Jujutsu Kaisen', url: `/covers/cover-03.jpg?${V}`, series: 'Jujutsu Kaisen' },
  { id: 'cover-04', name: 'Demon Slayer', url: `/covers/cover-04.jpg?${V}`, series: 'Demon Slayer' },
  { id: 'cover-05', name: 'Dragon Ball', url: `/covers/cover-05.jpg?${V}`, series: 'Dragon Ball' },
  { id: 'cover-06', name: 'Attack on Titan', url: `/covers/cover-06.jpg?${V}`, series: 'Attack on Titan' },
  { id: 'cover-07', name: 'Bleach', url: `/covers/cover-07.jpg?${V}`, series: 'Bleach' },
  { id: 'cover-08', name: 'Sword Art Online', url: `/covers/cover-08.jpg?${V}`, series: 'Sword Art Online' },
  { id: 'cover-09', name: 'Tokyo Ghoul', url: `/covers/cover-09.jpg?${V}`, series: 'Tokyo Ghoul' },
  { id: 'cover-10', name: 'Hunter x Hunter', url: `/covers/cover-10.jpg?${V}`, series: 'Hunter x Hunter' },
  { id: 'cover-11', name: 'Akatsuki', url: `/covers/cover-11.jpg?${V}`, series: 'Naruto' },
  { id: 'cover-12', name: 'Solo Leveling', url: `/covers/cover-12.jpg?${V}`, series: 'Solo Leveling' },
  { id: 'cover-13', name: 'Your Name', url: `/covers/cover-13.jpg?${V}`, series: 'Your Name' },
  { id: 'cover-14', name: 'Death Note', url: `/covers/cover-14.jpg?${V}`, series: 'Death Note' },
  { id: 'cover-15', name: 'Fullmetal Alchemist', url: `/covers/cover-15.jpg?${V}`, series: 'Fullmetal Alchemist' },
  { id: 'cover-16', name: 'Cherry Blossom Shrine', url: `/covers/cover-16.jpg?${V}`, series: 'Aesthetic' },
];

export const DEFAULT_FALLBACK_COVER =
  'https://images.unsplash.com/photo-1578632767115-351597cf2477?w=1600&q=80';

/**
 * Resolve a cover URL for display.
 * Uses stored cover if present, otherwise the default banner.
 */
export function getSafeCover(coverUrl?: string | null): string {
  if (coverUrl && typeof coverUrl === 'string' && coverUrl.trim()) {
    let u = coverUrl.trim();
    if (u.startsWith('covers/')) u = `/${u}`;
    // Ensure cache-bust for local cover assets
    if (/\/covers\/cover-\d{2}\.jpe?g/i.test(u)) {
      u = u.split('?')[0] + `?${V}`;
    }
    return u;
  }
  return DEFAULT_FALLBACK_COVER;
}
