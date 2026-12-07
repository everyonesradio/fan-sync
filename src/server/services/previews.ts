// ** Custom Components, Hooks, Utils, etc.
import { env } from "@/env";

import { titleKey } from "../spotify/catalog";
import { spotify } from "../spotify/client";

export type Preview = {
  url: string;
  source: "spotify" | "itunes";
  /** Store page link, shown next to iTunes previews as their terms require. */
  storeUrl?: string;
} | null;

const DAY = 24 * 60 * 60 * 1000;
const cache = new Map<string, { at: number; value: Preview }>();

export const enabledProviders = () =>
  env.PREVIEW_PROVIDERS.split(",")
    .map((s) => s.trim())
    .filter(Boolean);

async function fromItunes(title: string, artist: string): Promise<Preview> {
  const params = new URLSearchParams({
    term: `${artist} ${title}`,
    entity: "song",
    limit: "5",
  });
  const res = await fetch(
    `https://itunes.apple.com/search?${params.toString()}`
  );
  if (!res.ok) return null;
  const json = (await res.json()) as {
    results: {
      trackName: string;
      artistName: string;
      previewUrl?: string;
      trackViewUrl?: string;
    }[];
  };
  const match = json.results.find(
    (r) =>
      r.previewUrl &&
      titleKey(r.trackName) === titleKey(title) &&
      r.artistName.toLowerCase().includes(artist.toLowerCase())
  );
  return match?.previewUrl
    ? { url: match.previewUrl, source: "itunes", storeUrl: match.trackViewUrl }
    : null;
}

/**
 * Resolve a 30s preview for one track, on tap. See docs/previews.md.
 * Deezer is deliberately not implemented until its terms are cleared.
 */
export async function resolvePreview(spotifyTrackId: string): Promise<Preview> {
  const hit = cache.get(spotifyTrackId);
  if (hit && Date.now() - hit.at < DAY) return hit.value;

  const providers = enabledProviders();
  let value: Preview = null;

  if (providers.length > 0) {
    try {
      const track = await spotify.track(spotifyTrackId);
      for (const provider of providers) {
        if (provider === "spotify" && track.preview_url) {
          value = { url: track.preview_url, source: "spotify" };
        } else if (provider === "itunes") {
          value = await fromItunes(track.name, track.artists[0]?.name ?? "");
        }
        if (value) break;
      }
    } catch (error) {
      console.error("preview resolve failed", error);
    }
  }

  // iTunes asks partners not to cache their URLs, so only Spotify results are kept.
  if (!value || value.source === "spotify")
    cache.set(spotifyTrackId, { at: Date.now(), value });
  return value;
}
