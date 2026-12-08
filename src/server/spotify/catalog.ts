import type { Catalog, Image } from "@/types/catalog";

import type {
  SpotifyAlbumFull,
  SpotifyAlbumSimple,
  SpotifyImage,
  SpotifyTrackSimple,
} from "./types";

/** Run `fn` over `items` with at most `limit` in flight. Keeps input order. */
export async function mapLimit<T, R>(
  items: T[],
  limit: number,
  fn: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let cursor = 0;

  const worker = async () => {
    while (cursor < items.length) {
      const index = cursor++;
      results[index] = await fn(items[index], index);
    }
  };

  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, worker)
  );
  return results;
}

export const chunk = <T>(items: T[], size: number): T[][] => {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size)
    out.push(items.slice(i, i + size));
  return out;
};

const toImages = (images: SpotifyImage[]): Image[] =>
  images.map((img) => ({
    url: img.url,
    height: img.height ?? 640,
    width: img.width ?? 640,
  }));

const ALBUM_RANK: Record<string, number> = {
  album: 3,
  single: 2,
  compilation: 1,
};

/** Normalise a title so "Song", "Song - Remastered" and "song (feat. X)" collapse. */
export const titleKey = (name: string) =>
  name
    .toLowerCase()
    .replace(/\s*[-–]\s*(remaster(ed)?|live|radio edit|mono|stereo).*$/i, "")
    .replace(/\s*[([](feat\.?|ft\.?|with)[^)\]]*[)\]]/gi, "")
    .replace(/\s+/g, " ")
    .trim();

type Candidate = { track: SpotifyTrackSimple; album: SpotifyAlbumSimple };

/**
 * Turn albums (with their tracks) into a de-duplicated list of anthems.
 * - "appears_on" releases only contribute tracks the artist is credited on.
 * - When the same song appears on several releases, keep the album version.
 * - Tracks without a preview stay in: previews are resolved separately.
 */
export function buildCatalog(
  albums: (SpotifyAlbumFull & { album_group?: string })[],
  artistId: string
): Catalog[] {
  const best = new Map<string, Candidate>();

  for (const album of albums) {
    const group = album.album_group ?? album.album_type;
    for (const track of album.tracks.items) {
      const credited = track.artists.some((a) => a.id === artistId);
      if (group === "appears_on" && !credited) continue;
      if (!credited && !album.artists.some((a) => a.id === artistId)) continue;

      const key = titleKey(track.name);
      const existing = best.get(key);
      const rank = ALBUM_RANK[album.album_type] ?? 0;
      const existingRank = existing
        ? (ALBUM_RANK[existing.album.album_type] ?? 0)
        : -1;

      if (
        !existing ||
        rank > existingRank ||
        (rank === existingRank &&
          album.release_date < existing.album.release_date)
      ) {
        best.set(key, { track, album: { ...album, album_group: group } });
      }
    }
  }

  return Array.from(best.values())
    .sort((a, b) => b.album.release_date.localeCompare(a.album.release_date))
    .map(({ track, album }) => ({
      id: track.id,
      name: track.name,
      preview_url: track.preview_url ?? null,
      track_url: track.external_urls.spotify,
      artists: track.artists.map((a) => ({ id: a.id, name: a.name })),
      images: toImages(album.images),
      album_name: album.name,
      album_type: album.album_type,
      album_group: album.album_group ?? album.album_type,
      release_date: album.release_date,
    }));
}
