// ** Custom Components, Hooks, Utils, etc.
import type { Catalog } from "@/types/catalog";
import prisma from "@lib/prisma";

import { buildCatalog, chunk, mapLimit } from "../spotify/catalog";
import { spotify, SpotifyError } from "../spotify/client";
import type { SpotifyAlbumFull, SpotifyAlbumSimple } from "../spotify/types";

const DAY = 24 * 60 * 60 * 1000;
const memory = new Map<string, { at: number; items: Catalog[] }>();

let batchAlbumsAvailable = true;

/**
 * Fetch full albums with as few calls as Spotify allows.
 * The multi-get `/albums?ids=` takes 20 at a time; apps on the Feb 2026
 * development-mode rules lose it, so on 403/404 we fall back to one call per
 * album, four at a time.
 */
async function fetchAlbums(
  albums: SpotifyAlbumSimple[]
): Promise<SpotifyAlbumFull[]> {
  const group = new Map(albums.map((a) => [a.id, a.album_group]));
  const withGroup = (full: SpotifyAlbumFull): SpotifyAlbumFull => ({
    ...full,
    album_group: group.get(full.id) ?? full.album_group,
  });

  if (batchAlbumsAvailable) {
    try {
      const batches = await mapLimit(
        chunk(
          albums.map((a) => a.id),
          20
        ),
        3,
        (ids) => spotify.albums(ids)
      );
      return batches.flat().map(withGroup);
    } catch (error) {
      if (
        !(error instanceof SpotifyError) ||
        ![403, 404].includes(error.status)
      )
        throw error;
      batchAlbumsAvailable = false;
    }
  }

  const singles = await mapLimit(
    albums,
    4,
    async (album): Promise<SpotifyAlbumFull | null> => {
      try {
        return withGroup(await spotify.album(album.id));
      } catch {
        return null;
      }
    }
  );
  return singles.filter((a): a is SpotifyAlbumFull => !!a);
}

export async function fetchCatalogFromSpotify(spotifyArtistId: string) {
  const albums = await spotify.artistAlbums(spotifyArtistId);
  const full = await fetchAlbums(albums);
  return buildCatalog(full, spotifyArtistId);
}

/** Catalog for an artist row: memory → Mongo (1 day) → Spotify. */
export async function getCatalog(artist: { id: string; spotifyId: string }) {
  const hit = memory.get(artist.id);
  if (hit && Date.now() - hit.at < DAY) return hit.items;

  const row = await prisma.artist.findUnique({
    where: { id: artist.id },
    select: { catalog: true, catalogAt: true },
  });

  if (
    row?.catalog &&
    row.catalogAt &&
    Date.now() - row.catalogAt.getTime() < DAY
  ) {
    const items = row.catalog as unknown as Catalog[];
    memory.set(artist.id, { at: row.catalogAt.getTime(), items });
    return items;
  }

  try {
    const items = await fetchCatalogFromSpotify(artist.spotifyId);
    await prisma.artist.update({
      where: { id: artist.id },
      data: { catalog: items as unknown as object, catalogAt: new Date() },
    });
    memory.set(artist.id, { at: Date.now(), items });
    return items;
  } catch (error) {
    console.error("catalog fetch failed", error);
    // Serve a stale catalog rather than nothing.
    return (row?.catalog as unknown as Catalog[] | null) ?? [];
  }
}
