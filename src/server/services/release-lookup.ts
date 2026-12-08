// ** Custom Components, Hooks, Utils, etc.
import type { ServiceKey } from "@/lib/releases";
import { pickImage } from "@/server/services/artists";
import { spotify } from "@/server/spotify/client";
import type { SpotifyAlbumSimple } from "@/server/spotify/types";

export type LookupResult = {
  title: string;
  kind: "single" | "ep" | "album";
  coverUrl: string | null;
  releaseDate: string | null;
  upc: string | null;
  spotifyId: string | null;
  links: { service: ServiceKey; url: string }[];
};

/** A Spotify album link or URI, or a bare UPC/EAN. */
export function parseLookup(
  input: string
): { spotifyId: string } | { upc: string } | null {
  const s = input.trim();
  const spotifyId =
    /open\.spotify\.com\/(?:intl-[a-z]+\/)?album\/([A-Za-z0-9]{22})/.exec(
      s
    )?.[1] ?? /^spotify:album:([A-Za-z0-9]{22})$/.exec(s)?.[1];
  if (spotifyId) return { spotifyId };
  const upc = s.replace(/\s|-/g, "");
  if (/^\d{12,14}$/.test(upc)) return { upc };
  return null;
}

/** Spotify calls EPs singles; four or more tracks reads as an EP to fans. */
const kindOf = (a: Pick<SpotifyAlbumSimple, "album_type" | "total_tracks">) =>
  a.album_type === "album" ? "album" : a.total_tracks >= 4 ? "ep" : "single";

const date = (d: string | undefined) =>
  d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : null;

async function deezerByUpc(upc: string) {
  try {
    const res = await fetch(`https://api.deezer.com/album/upc:${upc}`);
    const json = (await res.json()) as { link?: string; error?: unknown };
    return json.link && !json.error ? json.link : null;
  } catch {
    return null;
  }
}

async function appleByUpc(upc: string) {
  try {
    const res = await fetch(
      `https://itunes.apple.com/lookup?upc=${upc}&entity=album`
    );
    const json = (await res.json()) as {
      results?: { collectionViewUrl?: string }[];
    };
    const url = json.results?.[0]?.collectionViewUrl;
    return url ? url.replace(/[?&]uo=\d+/, "") : null;
  } catch {
    return null;
  }
}

/**
 * Fills a release from Spotify, then finds the same UPC on Apple Music and
 * Deezer. Every source is best-effort: a missing one leaves its link empty for
 * the artist to paste, and an unreleased album often isn't anywhere yet.
 */
export async function lookupRelease(
  input: string
): Promise<LookupResult | null> {
  const parsed = parseLookup(input);
  if (!parsed) return null;

  let upc: string | null = "upc" in parsed ? parsed.upc : null;
  let album = null;
  try {
    if ("spotifyId" in parsed) {
      album = await spotify.album(parsed.spotifyId);
      upc = album.external_ids?.upc ?? album.external_ids?.ean ?? upc;
    } else if (upc) {
      const hit = await spotify.albumByUpc(upc);
      if (hit) album = await spotify.album(hit.id);
    }
  } catch {
    album = null;
  }

  const [apple, deezer] = upc
    ? await Promise.all([appleByUpc(upc), deezerByUpc(upc)])
    : [null, null];

  if (!album && !apple && !deezer) return null;

  const links: LookupResult["links"] = [];
  if (album)
    links.push({ service: "spotify", url: album.external_urls.spotify });
  if (apple) links.push({ service: "apple", url: apple });
  if (deezer) links.push({ service: "deezer", url: deezer });

  return {
    title: album?.name ?? "",
    kind: album ? kindOf(album) : "single",
    coverUrl: album ? (pickImage(album.images, 600) ?? null) : null,
    releaseDate: date(album?.release_date),
    upc,
    spotifyId: album?.id ?? null,
    links,
  };
}
