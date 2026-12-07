# Song previews for the anthem picker

Status: proposed · 2026-12-07

## What Spotify changed

**Nov 27 2024.** For new Web API use cases, Spotify cut off Related Artists, Recommendations, Audio Features, Audio Analysis, Featured Playlists, Category Playlists, algorithmic and editorial playlists, and "30-second preview URLs in multi-get responses". It applies to apps registered on or after that date and to development-mode apps without a pending extension request. Apps that already had extended quota access are not affected. [1]

**Feb 2026.** Dev-mode apps (new Client IDs from Feb 11, existing ones from Mar 9) need a Premium owner, max 5 users, and lose endpoints including `GET /artists/{id}/top-tracks` and the multi-get `GET /tracks`, plus fields like `popularity` and album `album_group`. Search `limit` max drops to 10. Extended quota apps are exempt. [3][4] `external_ids` was removed then reverted in March, so ISRC is still there. [5] A Spotify community post says endpoint removals were postponed for existing dev-mode apps. [7] July 2026 made quota per account. [6]

### `preview_url` today

- **Verified:** the Get Track reference marks `preview_url` as **Deprecated** ("Can be `null`"). `external_ids.isrc` is not deprecated. [2]
- **Not verified:** whether our Client ID still gets previews. Developers report `null` for most tracks, single-track calls included. [8] Treat it as gone unless `check:previews` says otherwise.

### Impact on our code now

- `src/utils/get-artist-catalog.ts` filters out every track with `preview_url === null`. If previews are null, **the anthem list is empty.** This filter must go regardless of the option we pick.
- The same file reads `album.album_group`, which is removed for affected dev-mode apps. [4]
- `check:previews` uses top tracks, removed for affected dev-mode apps. See below.

## Options

**(a) Spotify `preview_url`.** Free if we get it. Deprecated, so a bonus, not a dependency.

**(b) Deezer public API.** `GET https://api.deezer.com/track/isrc:{ISRC}` returns a track with a `preview` MP3 (30s), no key. Search works too (`/search?q=artist:"x" track:"y"`). Tested 2026-12-07:

- Preview URLs are signed: `...mp3?hdnea=exp=…~hmac=…`. `exp` was **~15 minutes** after the request. Without the token, or with it expired, the CDN returns 403. So we cannot cache the URL for a day.
- The MP3 response has `access-control-allow-origin: *` and accepts `Range`. `HTMLAudioElement` plays it from any origin.
- Rate limit is reported as 50 requests / 5 seconds, not confirmed by Deezer. [11]
- **ToS risk is high.** The terms limit use to "non-commercial purposes", allow access to recordings "whether excerpts or full-length" "only through the Deezer Widget", and forbid combining Content "with visual or audiovisual images". [9] The guidelines do allow exposing 30s extract URLs and forbid storing audio. [10] Our use is arguably against III(2) and III(3). Needs a legal read or a written OK from Deezer.

**(c) iTunes Search API.** Lookup takes `id`, `amgArtistId`, `upc`, `isbn`, not ISRC; `lookup?isrc=` returned 0 results in our test. [12] So: `search?term={artist} {title}&entity=song` plus matching. Returns `previewUrl` (.m4a). Terms: ~20 calls/minute, promotional use only, next to a store badge, "provided courtesy of iTunes", stream only, no caching. [12]

**(d) Spotify Embed.** An iframe with an iFrame API for play and pause. [13] No key. Heavy, Spotify-styled. Logged-out playback length isn't stated in the docs.

**(e) No audio.** A visual pulse on the anthem chip, plus "Listen on Spotify". Zero risk, zero coverage.

| Option       | Coverage                | Key          | ToS risk                               | Effort | UX                      |
| ------------ | ----------------------- | ------------ | -------------------------------------- | ------ | ----------------------- |
| (a) Spotify  | Likely near zero for us | Already have | Low                                    | Low    | Best when present       |
| (b) Deezer   | High (exact ISRC match) | No           | **High** (non-commercial, widget-only) | Low    | Good, our own player    |
| (c) iTunes   | High, fuzzy match       | No           | Medium (badge, promo only, 20/min)     | Medium | Good, needs Apple badge |
| (d) Embed    | High, Spotify catalog   | No           | Low                                    | Low    | Heavy, Spotify-styled   |
| (e) No audio | n/a                     | No           | None                                   | Lowest | Weakest                 |

## Recommendation

Build the resolver as briefed, but ship sources behind flags and turn Deezer on only after a legal read. Until then, the default chain is Spotify → iTunes (with badge) → Embed or no audio.

`previews.resolve({ spotifyTrackId })`, a tRPC query in `src/server/api/routers/previews.ts`:

1. `GET /tracks/{id}` → `preview_url`, `external_ids.isrc`, name, first artist.
2. If `preview_url` is set, return `{ url, source: "spotify" }`.
3. Else Deezer `track/isrc:{isrc}` → `preview`. Return `{ url, source: "deezer", expiresAt }` from `exp`.
4. Else iTunes `search` with artist + title, accept only when artist and title match after normalizing. Return `{ url, source: "itunes", storeUrl }`.
5. Else return `null`.

Caching:

- Cache the **resolution** (source, Deezer track ID or iTunes track ID, ISRC) for 24h, keyed by `spotifyTrackId`. Cache `null` too, for 24h.
- Cache the **Deezer URL** for no more than 10 minutes (expires in ~15). On a cache hit past that, refetch `track/{deezerId}` for a fresh URL. iTunes forbids caching; store only the ID and re-look up.
- Resolve on tap, not for the whole catalog, to stay under rate limits.

Client: one shared `HTMLAudioElement`, play on tap, stop on next pick. On a Deezer playback error, re-resolve once. Attribution under the player names the source (iTunes needs its badge).

## How to check if our Spotify app is affected

```bash
npm run check:previews
```

`scripts/check-previews.ts` fetches top tracks for a few well-known artists and prints the share with a non-null `preview_url`. Read it like this:

- Top tracks returns 403/404: we're on the Feb 2026 dev-mode rules. Switch the script to `GET /tracks/{id}` on fixed IDs.
- Share near 0%: we are affected by the Nov 2024 change. Go with the fallbacks.
- Share high: keep Spotify first, fallbacks for gaps.

Also check the quota mode in the Spotify dashboard. Extended quota is exempt from both changes.

## Links

1. Spotify, Introducing some changes to our Web API (Nov 27 2024): https://developer.spotify.com/blog/2024-11-27-changes-to-the-web-api
2. Spotify, Get Track reference: https://developer.spotify.com/documentation/web-api/reference/get-track
3. Spotify, Update on Developer Access and Platform Security (Feb 6 2026): https://developer.spotify.com/blog/2026-02-06-update-on-developer-access-and-platform-security
4. Spotify, February 2026 Dev Mode migration guide: https://developer.spotify.com/documentation/web-api/tutorials/february-2026-migration-guide and changelog: https://developer.spotify.com/documentation/web-api/references/changes/february-2026
5. Spotify, Web API changelog March 2026: https://developer.spotify.com/documentation/web-api/references/changes/march-2026
6. Spotify, Web API changelog July 2026: https://developer.spotify.com/documentation/web-api/references/changes/july-2026
7. Spotify Community, February 2026 update thread: https://community.spotify.com/t5/Spotify-for-Developers/February-2026-Spotify-for-Developers-update-thread/m-p/7330564
8. Spotify Community, Preview URLs Deprecated: https://community.spotify.com/t5/Spotify-for-Developers/Preview-URLs-Deprecated/td-p/6791368
9. Deezer, Developer terms of use: https://developers.deezer.com/termsofuse
10. Deezer, API guidelines: https://developers.deezer.com/guidelines
11. Deezer, FAQs for developers (quota exists, no number): https://support.deezer.com/hc/en-gb/articles/360011538897-Deezer-FAQs-For-Developers
12. Apple, iTunes Search API: https://performance-partners.apple.com/search-api
13. Spotify, Embeds: https://developer.spotify.com/documentation/embeds
