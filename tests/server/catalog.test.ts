import { describe, expect, it } from "vitest";

import {
  buildCatalog,
  chunk,
  mapLimit,
  titleKey,
} from "@/server/spotify/catalog";
import type { SpotifyAlbumFull } from "@/server/spotify/types";

const ME = "artist000000000000000a";
const OTHER = "artist000000000000000b";

const album = (
  id: string,
  type: string,
  date: string,
  tracks: [string, string[], string | null][],
  group?: string,
  artists = [ME]
): SpotifyAlbumFull & { album_group?: string } => ({
  id,
  name: `Album ${id}`,
  album_type: type,
  album_group: group,
  release_date: date,
  images: [{ url: `https://i.scdn.co/${id}`, height: 640, width: 640 }],
  artists: artists.map((a) => ({ id: a, name: a })),
  total_tracks: tracks.length,
  external_urls: { spotify: "" },
  tracks: {
    next: null,
    total: tracks.length,
    items: tracks.map(([name, by, preview], i) => ({
      id: `${id}-${i}`,
      name,
      preview_url: preview,
      duration_ms: 1,
      explicit: false,
      artists: by.map((a) => ({ id: a, name: a })),
      external_urls: { spotify: `https://open.spotify.com/track/${id}-${i}` },
    })),
  },
});

describe("buildCatalog", () => {
  it("keeps tracks without previews (previews resolve separately)", () => {
    const items = buildCatalog(
      [album("a1", "album", "2024-01-01", [["Song", [ME], null]])],
      ME
    );
    expect(items).toHaveLength(1);
    expect(items[0]!.preview_url).toBeNull();
  });

  it("prefers the album version of a song released as a single too", () => {
    const items = buildCatalog(
      [
        album("s1", "single", "2023-06-01", [["Song", [ME], null]]),
        album("a1", "album", "2024-01-01", [
          ["Song - Remastered", [ME], null],
          ["Other", [ME], null],
        ]),
      ],
      ME
    );
    expect(items.map((t) => t.album_name)).toEqual(["Album a1", "Album a1"]);
  });

  it("only takes credited tracks from appears_on releases, with or without album_group", () => {
    const comp = (group?: string) =>
      album(
        "c1",
        "compilation",
        "2022-01-01",
        [
          ["Feature", [OTHER, ME], null],
          ["Not me", [OTHER], null],
        ],
        group,
        [OTHER]
      );
    expect(buildCatalog([comp("appears_on")], ME).map((t) => t.name)).toEqual([
      "Feature",
    ]);
    expect(buildCatalog([comp(undefined)], ME).map((t) => t.name)).toEqual([
      "Feature",
    ]);
  });

  it("normalises titles", () => {
    expect(titleKey("Song (feat. X) - Live")).toBe("song");
  });
});

describe("helpers", () => {
  it("chunks", () =>
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]));

  it("mapLimit keeps order and caps concurrency", async () => {
    let running = 0;
    let peak = 0;
    const out = await mapLimit([30, 10, 20, 5, 15], 2, async (ms, i) => {
      running++;
      peak = Math.max(peak, running);
      await new Promise((r) => setTimeout(r, ms));
      running--;
      return i;
    });
    expect(out).toEqual([0, 1, 2, 3, 4]);
    expect(peak).toBe(2);
  });
});
