// ** Third-Party Imports
import type { Artist, PrismaClient, Show } from "@prisma/client";

// ** Custom Components, Hooks, Utils, etc.
import { metric } from "@vercel/functions";

import { recordEvent } from "@/server/services/history";
import { setlistfm } from "@/server/setlistfm/client";

/** Re-read setlist.fm at most this often per artist. */
const STALE_MS = 24 * 3_600_000;
/** 20 shows per page: the last ~100 shows is plenty to claim from. */
const MAX_PAGES = 5;
/** setlist.fm asks for no more than 2 requests a second. */
const pause = () => new Promise((r) => setTimeout(r, 550));

export async function syncShows(
  db: PrismaClient,
  artist: Pick<Artist, "id" | "mbid">
) {
  if (!artist.mbid) return { added: 0, total: 0 };
  let added = 0;
  let total = 0;
  for (let page = 1; page <= MAX_PAGES; page++) {
    if (page > 1) await pause();
    const { shows, pages } = await setlistfm.setlists(artist.mbid, page);
    for (const s of shows) {
      total++;
      const existing = await db.show.findUnique({
        where: { setlistId: s.setlistId },
        select: { id: true },
      });
      if (existing) {
        await db.show.update({
          where: { id: existing.id },
          data: { ...s, syncedAt: new Date() },
        });
      } else {
        await db.show.create({ data: { ...s, artistId: artist.id } });
        added++;
      }
    }
    if (page >= pages) break;
  }
  await db.artist.update({
    where: { id: artist.id },
    data: { showsSyncedAt: new Date() },
  });
  return { added, total };
}

/**
 * Daily, from Vercel Schedules: refresh every linked artist whose shows are
 * older than a day, a few at a time to stay inside setlist.fm's daily quota.
 */
export async function syncStaleArtists(db: PrismaClient, limit = 25) {
  const artists = await db.artist.findMany({
    where: {
      mbid: { not: null },
      OR: [
        { showsSyncedAt: null },
        { showsSyncedAt: { isSet: false } },
        { showsSyncedAt: { lt: new Date(Date.now() - STALE_MS) } },
      ],
    },
    orderBy: { showsSyncedAt: "asc" },
    take: limit,
  });
  let ok = 0;
  let failed = 0;
  for (const a of artists) {
    try {
      await syncShows(db, a);
      ok++;
    } catch (error) {
      failed++;
      console.error("show sync failed", a.id, error);
    }
  }
  return { artists: artists.length, ok, failed };
}

export const showLabel = (s: Pick<Show, "venue" | "city">) =>
  s.city ? `Went to ${s.venue}, ${s.city}` : `Went to ${s.venue}`;

export const isPast = (s: Pick<Show, "date">, now = new Date()) =>
  s.date.getTime() <= now.getTime();

export function publicShow(s: Show) {
  return {
    id: s.id,
    date: s.date.toISOString(),
    venue: s.venue,
    city: s.city,
    country: s.country,
    opener: s.songs[0] ?? null,
    songs: s.songs.length,
    url: s.url,
  };
}

/** Shows attended, first show, and the song heard live most often. */
export function stubStats(shows: Pick<Show, "date" | "songs">[]) {
  const sorted = [...shows].sort((a, b) => a.date.getTime() - b.date.getTime());
  const plays = new Map<string, number>();
  for (const s of shows) {
    for (const song of new Set(s.songs))
      plays.set(song, (plays.get(song) ?? 0) + 1);
  }
  let topSong: { name: string; times: number } | null = null;
  for (const [name, times] of plays) {
    if (times > 1 && (!topSong || times > topSong.times))
      topSong = { name, times };
  }
  return {
    count: shows.length,
    first: sorted[0]?.date.toISOString() ?? null,
    topSong,
  };
}

/** Claim or drop a show for a fan. Idempotent both ways. */
export async function setStub(
  db: PrismaClient,
  fan: { id: string; artistId: string },
  show: Show,
  claimed: boolean
) {
  const existing = await db.stub.findFirst({
    where: { showId: show.id, fanId: fan.id },
  });
  if (claimed && !existing) {
    await db.stub.create({
      data: { showId: show.id, fanId: fan.id, artistId: fan.artistId },
    });
    await db.show.update({
      where: { id: show.id },
      data: { stubCount: { increment: 1 } },
    });
    metric("stubs.claimed", 1);
    await recordEvent(db, {
      fanId: fan.id,
      artistId: fan.artistId,
      type: "show",
      label: showLabel(show),
      refId: show.id,
      at: show.date,
    });
  }
  if (!claimed && existing) {
    await db.stub.delete({ where: { id: existing.id } });
    await db.show.update({
      where: { id: show.id },
      data: { stubCount: { decrement: 1 } },
    });
    await db.fanEvent.deleteMany({
      where: { fanId: fan.id, type: "show", refId: show.id },
    });
  }
}
