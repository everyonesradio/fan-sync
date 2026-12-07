// ** Custom Components, Hooks, Utils, etc.
import { env } from "@/env";

import type {
  SpotifyAlbumFull,
  SpotifyAlbumSimple,
  SpotifyArtist,
  SpotifyPage,
  SpotifyTrack,
} from "./types";

const API = "https://api.spotify.com/v1";

let token: { value: string; expiresAt: number } | null = null;

async function getToken(): Promise<string> {
  if (token && token.expiresAt > Date.now() + 30_000) return token.value;

  const basic = Buffer.from(
    `${env.SPOTIFY_CLIENT_ID}:${env.SPOTIFY_CLIENT_SECRET}`
  ).toString("base64");

  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${basic}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });

  if (!res.ok) throw new Error(`Spotify auth failed: ${res.status}`);

  const json = (await res.json()) as {
    access_token: string;
    expires_in: number;
  };
  token = {
    value: json.access_token,
    expiresAt: Date.now() + json.expires_in * 1000,
  };
  return token.value;
}

export class SpotifyError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
  }
}

async function get<T>(path: string, attempt = 0): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    headers: { Authorization: `Bearer ${await getToken()}` },
  });

  // Respect Spotify's back-off instead of hammering it.
  if (res.status === 429 && attempt < 3) {
    const wait = Number(res.headers.get("retry-after") ?? "1");
    await new Promise((r) => setTimeout(r, Math.min(wait, 10) * 1000));
    return get<T>(path, attempt + 1);
  }

  if (res.status === 401 && attempt === 0) {
    token = null;
    return get<T>(path, attempt + 1);
  }

  if (!res.ok)
    throw new SpotifyError(res.status, `Spotify ${res.status} on ${path}`);

  return (await res.json()) as T;
}

export const spotify = {
  searchArtists: async (q: string, limit = 8) => {
    const params = new URLSearchParams({
      q,
      type: "artist",
      limit: String(limit),
    });
    const json = await get<{ artists: SpotifyPage<SpotifyArtist> }>(
      `/search?${params.toString()}`
    );
    return json.artists.items;
  },

  artist: (id: string) =>
    get<SpotifyArtist>(`/artists/${encodeURIComponent(id)}`),

  artistAlbums: async (id: string): Promise<SpotifyAlbumSimple[]> => {
    const items: SpotifyAlbumSimple[] = [];
    let next: string | null =
      `/artists/${encodeURIComponent(id)}/albums?include_groups=album,single,appears_on&limit=50`;

    // Cap at 4 pages (200 releases). Enough for nearly every catalog.
    for (let page = 0; next && page < 4; page++) {
      const json: SpotifyPage<SpotifyAlbumSimple> = await get(next);
      items.push(...json.items);
      next = json.next ? json.next.replace(API, "") : null;
    }
    return items;
  },

  /** Up to 20 ids per call. Each album includes its first 50 tracks. */
  albums: async (ids: string[]) => {
    const json = await get<{ albums: (SpotifyAlbumFull | null)[] }>(
      `/albums?ids=${ids.map(encodeURIComponent).join(",")}`
    );
    return json.albums.filter((a): a is SpotifyAlbumFull => !!a);
  },

  album: (id: string) =>
    get<SpotifyAlbumFull>(`/albums/${encodeURIComponent(id)}`),

  track: (id: string) => get<SpotifyTrack>(`/tracks/${encodeURIComponent(id)}`),

  /** Spotify's `upc:` search filter. Null when Spotify doesn't have it yet. */
  albumByUpc: async (upc: string) => {
    const params = new URLSearchParams({
      q: `upc:${upc}`,
      type: "album",
      limit: "1",
    });
    const json = await get<{ albums: SpotifyPage<SpotifyAlbumSimple> }>(
      `/search?${params.toString()}`
    );
    return json.albums.items[0] ?? null;
  },
};
