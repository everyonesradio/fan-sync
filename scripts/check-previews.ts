/**
 * Does our Spotify app still get 30s preview_url values?
 *   SPOTIFY_CLIENT_ID=… SPOTIFY_CLIENT_SECRET=… npm run check:previews
 * Uses single-track GETs on fixed ids, because top-tracks and multi-get /tracks
 * are gone for development-mode apps since Feb 2026 (docs/previews.md).
 */
const TRACKS = [
  "4uLU6hMCjMI75M1A2tKUQC", // Rick Astley – Never Gonna Give You Up
  "7qiZfU4dY1lWllzX7mPBI3", // Ed Sheeran – Shape of You
  "0VjIjW4GlUZAMYd2vXMi3b", // The Weeknd – Blinding Lights
  "3n3Ppam7vgaVa1iaRUc9Lp", // The Killers – Mr. Brightside
  "6habFhsOp2NvshLv26DqMb", // Luis Fonsi – Despacito
  "2Fxmhks0bxGSBdJ92vM42m", // Billie Eilish – bad guy
  "0e7ipj03S05BNilyu5bRzt", // Post Malone – rockstar
];

async function main() {
  const id = process.env.SPOTIFY_CLIENT_ID;
  const secret = process.env.SPOTIFY_CLIENT_SECRET;
  if (!id || !secret)
    throw new Error("Set SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET");

  const auth = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });
  if (!auth.ok) throw new Error(`Auth failed: ${auth.status}`);
  const { access_token } = (await auth.json()) as { access_token: string };

  let withPreview = 0;
  let albumId: string | null = null;
  let ok = 0;
  for (const track of TRACKS) {
    const res = await fetch(`https://api.spotify.com/v1/tracks/${track}`, {
      headers: { Authorization: `Bearer ${access_token}` },
    });
    if (!res.ok) {
      console.log(`  ${track}  HTTP ${res.status}`);
      continue;
    }
    ok++;
    const t = (await res.json()) as {
      name: string;
      preview_url: string | null;
      external_ids?: { isrc?: string };
      album?: { id: string };
    };
    albumId ??= t.album?.id ?? null;
    if (t.preview_url) withPreview++;
    console.log(
      `  ${t.preview_url ? "✓" : "·"} ${t.name}  isrc=${t.external_ids?.isrc ?? "—"}`
    );
  }

  // Also check the endpoints the catalog fetch relies on.
  const batch = await fetch(
    `https://api.spotify.com/v1/albums?ids=${albumId ?? ""}`,
    {
      headers: { Authorization: `Bearer ${access_token}` },
    }
  );

  console.log(`\n${withPreview}/${ok} tracks have preview_url.`);
  console.log(
    `Batch /albums?ids= → HTTP ${batch.status}${batch.ok ? "" : " (catalog falls back to one call per album)"}`
  );
  console.log(
    withPreview === 0
      ? "Affected: Spotify gives us no previews. The builder will use the silent pulse unless another source is enabled."
      : "Spotify previews work for this app. Keep spotify first in PREVIEW_PROVIDERS."
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
