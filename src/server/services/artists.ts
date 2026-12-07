// ** Third-Party Imports
import type { Artist } from "@prisma/client";
import sharp from "sharp";

// ** Custom Components, Hooks, Utils, etc.
import { HOUSE_THEME, themeFromPixels, type CardTheme } from "@/lib/color";
import { slugify } from "@/lib/slug";
import prisma from "@lib/prisma";

import { spotify } from "../spotify/client";
import type { SpotifyArtist } from "../spotify/types";

export type ArtistResult = {
  spotifyId: string;
  name: string;
  imageUrl: string | null;
  followers: number;
  genres: string[];
};

export const toArtistResult = (a: SpotifyArtist): ArtistResult => ({
  spotifyId: a.id,
  name: a.name,
  imageUrl: a.images[1]?.url ?? a.images[0]?.url ?? null,
  followers: a.followers?.total ?? 0,
  genres: a.genres?.slice(0, 3) ?? [],
});

const searchCache = new Map<string, { at: number; results: ArtistResult[] }>();

export async function searchArtists(q: string) {
  const key = q.trim().toLowerCase();
  const hit = searchCache.get(key);
  if (hit && Date.now() - hit.at < 10 * 60 * 1000) return hit.results;

  // Search limit is capped at 10 for development-mode apps since Feb 2026.
  const results = (await spotify.searchArtists(key, 10)).map(toArtistResult);
  if (searchCache.size > 500) searchCache.clear();
  searchCache.set(key, { at: Date.now(), results });
  return results;
}

export async function themeFromImage(url: string | null): Promise<CardTheme> {
  if (!url) return HOUSE_THEME;
  try {
    const res = await fetch(url);
    if (!res.ok) return HOUSE_THEME;
    const { data, info } = await sharp(Buffer.from(await res.arrayBuffer()))
      .resize(48, 48, { fit: "cover" })
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    return themeFromPixels(new Uint8Array(data), info.channels);
  } catch {
    return HOUSE_THEME;
  }
}

async function uniqueSlug(name: string, spotifyId: string) {
  const base = slugify(name);
  const taken = await prisma.artist.findUnique({ where: { slug: base } });
  if (!taken) return base;
  return `${base}-${spotifyId.slice(0, 6).toLowerCase()}`;
}

/** Find the artist row for a Spotify id, creating it (with theme) on first pick. */
export async function ensureArtist(spotifyId: string): Promise<Artist> {
  const existing = await prisma.artist.findUnique({ where: { spotifyId } });
  if (existing) return existing;

  const a = toArtistResult(await spotify.artist(spotifyId));
  const theme = await themeFromImage(a.imageUrl);

  try {
    return await prisma.artist.create({
      data: {
        spotifyId,
        slug: await uniqueSlug(a.name, spotifyId),
        name: a.name,
        imageUrl: a.imageUrl,
        followers: a.followers,
        genres: a.genres,
        theme,
      },
    });
  } catch {
    // Two fans picked the same new artist at once: the other insert won.
    return prisma.artist.findUniqueOrThrow({ where: { spotifyId } });
  }
}

/** Public shape of an artist. Never includes the cached catalog. */
export const publicArtist = (a: Artist) => ({
  id: a.id,
  slug: a.slug,
  spotifyId: a.spotifyId,
  name: a.name,
  imageUrl: a.imageUrl,
  followers: a.followers,
  genres: a.genres,
  theme: a.theme ?? HOUSE_THEME,
  claimed: a.claimed,
  licenseCount: a.licenseCount,
});

export type PublicArtist = ReturnType<typeof publicArtist>;
