// ** Third-Party Imports
import type { Artist } from "@prisma/client";
import sharp from "sharp";

// ** Custom Components, Hooks, Utils, etc.
import { HOUSE_THEME, themeFromPixels, type CardTheme } from "@/lib/color";
import { slugify } from "@/lib/slug";

import prisma from "@lib/prisma";

import { spotify } from "../spotify/client";
import type { SpotifyArtist, SpotifyImage } from "../spotify/types";

const DAY = 24 * 60 * 60 * 1000;

/** Smallest Spotify image at least `min` px wide, else the largest there is. */
export function pickImage(images: SpotifyImage[], min: number) {
  const sorted = [...images].sort((a, b) => (a.width ?? 0) - (b.width ?? 0));
  return (
    sorted.find((i) => (i.width ?? 0) >= min)?.url ?? sorted.at(-1)?.url ?? null
  );
}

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
  // Search thumbnails are small; the card header uses cardImage().
  imageUrl: pickImage(a.images, 160),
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

/** The card header: the artist's Spotify photo, big enough for a 1080px story. */
const cardImage = (a: SpotifyArtist) => pickImage(a.images, 600);

/**
 * Re-read name, photo and followers from Spotify at most once a day, so a new
 * press photo reaches the card. Unclaimed artists get a fresh theme when the
 * photo changes; claimed artists keep theirs (they'll set their own look).
 * Never throws: a Spotify outage leaves the row as it was.
 */
export async function refreshArtist(artist: Artist): Promise<Artist> {
  if (
    artist.spotifySyncedAt &&
    Date.now() - artist.spotifySyncedAt.getTime() < DAY
  )
    return artist;
  try {
    const a = await spotify.artist(artist.spotifyId);
    const imageUrl = cardImage(a);
    const photoChanged = imageUrl !== artist.imageUrl;
    return await prisma.artist.update({
      where: { id: artist.id },
      data: {
        name: a.name,
        imageUrl,
        followers: a.followers?.total ?? artist.followers,
        genres: a.genres?.slice(0, 3) ?? artist.genres,
        spotifySyncedAt: new Date(),
        ...(photoChanged && !artist.claimed
          ? { theme: await themeFromImage(imageUrl) }
          : {}),
      },
    });
  } catch {
    return artist;
  }
}

/** Find the artist row for a Spotify id, creating it (with theme) on first pick. */
export async function ensureArtist(spotifyId: string): Promise<Artist> {
  const existing = await prisma.artist.findUnique({ where: { spotifyId } });
  if (existing) return refreshArtist(existing);

  const full = await spotify.artist(spotifyId);
  const a = { ...toArtistResult(full), imageUrl: cardImage(full) };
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
        spotifySyncedAt: new Date(),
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
  /** A claimed artist's own header wins over the Spotify photo. */
  imageUrl: a.headerImageUrl ?? a.imageUrl,
  followers: a.followers,
  genres: a.genres,
  theme: a.theme ?? HOUSE_THEME,
  claimed: a.claimed,
  licenseCount: a.licenseCount,
});

export type PublicArtist = ReturnType<typeof publicArtist>;
