// ** Third-Party Imports
import { getCache, metric } from "@vercel/functions";

// ** Custom Components, Hooks, Utils, etc.
import { env } from "@/env";

const API = "https://api.setlist.fm/rest/1.0";

export class SetlistUnavailable extends Error {}

type RawSetlist = {
  id: string;
  eventDate: string; // dd-MM-yyyy
  url?: string;
  venue?: {
    name?: string;
    city?: { name?: string; country?: { code?: string; name?: string } };
  };
  sets?: { set?: { song?: { name?: string; tape?: boolean }[] }[] };
};

type RawArtist = { mbid: string; name: string; disambiguation?: string };

export type SetlistShow = {
  setlistId: string;
  date: Date;
  venue: string;
  city: string;
  country: string | null;
  songs: string[];
  url: string | null;
};

/**
 * GET with Vercel's Runtime Cache in front. setlist.fm allows 2 requests a
 * second and 1,440 a day per key, and past shows rarely change, so every
 * function in a region shares one answer for `ttl` seconds. Cache failures
 * fall through to the API.
 */
async function get<T>(path: string, ttl: number): Promise<T | null> {
  if (!env.SETLISTFM_API_KEY) {
    throw new SetlistUnavailable("Shows aren't connected yet.");
  }
  const cache = getCache({ namespace: "setlistfm" });
  try {
    const hit = await cache.get(path);
    if (hit) {
      metric("setlistfm.request", 1, { outcome: "cache_hit" });
      return (hit as { body: T | null }).body;
    }
  } catch {
    // Cache unavailable: go to the API.
  }

  const started = performance.now();
  const res = await fetch(`${API}${path}`, {
    headers: { "x-api-key": env.SETLISTFM_API_KEY, Accept: "application/json" },
  });
  metric("setlistfm.duration_ms", performance.now() - started);
  if (res.status !== 404 && !res.ok) {
    metric("setlistfm.request", 1, { outcome: `http_${res.status}` });
    throw new SetlistUnavailable(`setlist.fm ${res.status}`);
  }
  metric("setlistfm.request", 1, { outcome: "ok" });
  const body = res.status === 404 ? null : ((await res.json()) as T);
  try {
    await cache.set(
      path,
      { body },
      { ttl, tags: ["setlistfm"], name: "setlistfm" }
    );
  } catch {
    // Not cached this time; fine.
  }
  return body;
}

/** dd-MM-yyyy → noon UTC that day, so the date reads the same in every zone. */
export function parseEventDate(s: string) {
  const m = /^(\d{2})-(\d{2})-(\d{4})$/.exec(s);
  if (!m) return null;
  return new Date(Date.UTC(Number(m[3]), Number(m[2]) - 1, Number(m[1]), 12));
}

export function toShow(s: RawSetlist): SetlistShow | null {
  const date = parseEventDate(s.eventDate);
  if (!date || !s.venue?.name) return null;
  return {
    setlistId: s.id,
    date,
    venue: s.venue.name,
    city: s.venue.city?.name ?? "",
    country: s.venue.city?.country?.code ?? null,
    // Tape = intro music played from a recording, not a song they performed.
    songs: (s.sets?.set ?? [])
      .flatMap((set) => set.song ?? [])
      .filter((song) => song.name && !song.tape)
      .map((song) => song.name!),
    url: s.url ?? null,
  };
}

export const setlistfm = {
  async searchArtists(name: string) {
    const json = await get<{ artist?: RawArtist[] }>(
      `/search/artists?artistName=${encodeURIComponent(name)}&sort=relevance`,
      86_400
    );
    return (json?.artist ?? []).slice(0, 8).map((a) => ({
      mbid: a.mbid,
      name: a.name,
      disambiguation: a.disambiguation ?? null,
    }));
  },

  /** Newest first, 20 per page. */
  async setlists(mbid: string, page = 1) {
    const json = await get<{
      setlist?: RawSetlist[];
      total?: number;
      itemsPerPage?: number;
    }>(`/artist/${mbid}/setlists?p=${page}`, 6 * 3600);
    const shows = (json?.setlist ?? []).flatMap((s) => toShow(s) ?? []);
    const pages = json
      ? Math.ceil((json.total ?? 0) / (json.itemsPerPage || 20))
      : 0;
    return { shows, pages };
  },
};
