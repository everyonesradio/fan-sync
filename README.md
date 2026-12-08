# FanSync

Fan licenses for any artist, and the tools an artist's team uses to know those fans and reward them. By [Everyone](https://everyonesradio.com).

**For fans:** pick an artist, build a license on one screen, share it everywhere. Add the shows you've been to, sign up for releases, hear music early, and unlock perks the more you show up.

**For artists and their teams:** a dashboard for every fan who holds your license. You get their history, a CSV of the fans who opted in, release pages, private listening links, and Inner Circle tiers with presale codes and drops.

## Features

| Feature             | Where                                      | What it does                                                                                                                                                                                                |
| ------------------- | ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Licenses**        | `/a/[slug]/new`, `/license/[id]`           | One-screen builder, 3D card, share images, numbered per artist. Fans manage visibility and email from a private link.                                                                                       |
| **Workspaces**      | `/dashboard/[slug]`                        | Fans, per-fan history, team members, CSV export (only fans who said yes to "Let {artist}'s team contact me").                                                                                               |
| **Releases**        | `/a/[slug]/r/[release]`                    | Pre-release pages with notify-me and links to every service. A release-day email goes out on the day.                                                                                                       |
| **Shows**           | Dashboard → Shows, the license manage page | Pulls the artist's past shows from setlist.fm. Fans add the shows they went to. Each one shows up on their license.                                                                                         |
| **Private listens** | `/l/[key]`, Dashboard → Private listens    | Link first (private SoundCloud, unlisted YouTube, Spotify, Drive, Dropbox), upload second. Every listener gets their own link with a play limit. You can limit a listen to tiers.                           |
| **Inner Circle**    | Dashboard → Inner Circle, the manage page  | Tiers worked out from what fans do (shows, presaves, listens, license age). Perks are presale codes (one shared code or a pool of unique codes) or drops. Fans who opted in get an email when a perk opens. |

Paid tiers (Stripe Connect) are next: #119.

## Run it

```bash
npm install
vercel env pull .env.local   # or: cp .env.example .env.local and fill it in
npm run dev                  # http://localhost:3000
```

No database or Spotify keys? Open `/a/demo/new` (the builder on fixture data) and `/styleguide` (the design system). Both work offline in development.

| Command                                    | What                                                                  |
| ------------------------------------------ | --------------------------------------------------------------------- |
| `npm run dev`                              | Dev server                                                            |
| `npm run build`                            | Production build. Runs `prisma generate`, never touches the database. |
| `npm run db:push`                          | Apply `prisma/schema.prisma` to the database. **Manual, on purpose.** |
| `npm run lint` / `type-check` / `test:run` | Checks                                                                |
| `npm run check:previews`                   | Does our Spotify app still get 30s previews?                          |

## Databases: production vs staging

One Atlas cluster, two databases:

| Database          | Used by                               | Vercel `DATABASE_URL` target |
| ----------------- | ------------------------------------- | ---------------------------- |
| `FanSync`         | Production deploys only               | Production                   |
| `FanSync_staging` | Preview deploys and local development | Preview, Development         |

`vercel env pull .env.local` gives you the staging URL. As a backstop, `lib/prisma.ts` refuses to start when the URL points at `FanSync` and we're not in a Vercel production deploy (`src/lib/db-guard.ts`). To run something against production on purpose, like a schema push, set `ALLOW_PROD_DB=true` for that one command. The Prisma CLI doesn't load the app, so `db:push` takes whichever URL you give it. Check it first.

## Environment variables

| Variable                                                 | Needed for                                                                                                            |
| -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                                           | MongoDB. Production uses `FanSync` and everything else uses `FanSync_staging` (above).                                |
| `APP_SECRET`                                             | Signs edit tokens, sessions and listen links. 32+ random characters.                                                  |
| `NEXT_PUBLIC_BASE_URL`                                   | Absolute links in emails and share images.                                                                            |
| `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`             | Artist search, catalog, anthems, filling in releases.                                                                 |
| `SENDGRID_API_KEY`, `DEFAULT_MAIL_FROM`                  | Welcome, lost-link, release-day and perk emails.                                                                      |
| `MAIL_POSTAL_ADDRESS`                                    | The postal address CAN-SPAM requires in every marketing email.                                                        |
| `BLOB_READ_WRITE_TOKEN`                                  | Fan photos (public Blob store). The store connection sets it on Vercel.                                               |
| `PRIVATE_BLOB_READ_WRITE_TOKEN`                          | Uploaded audio for private listens (private Blob store, connected with prefix `PRIVATE_BLOB`). Links work without it. |
| `SETLISTFM_API_KEY`                                      | Shows.                                                                                                                |
| `ADMIN_SECRET`                                           | `moderation.*` and claiming an artist for a team.                                                                     |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | Optional bot check when a fan issues a license.                                                                       |
| `MOCK_LOGIN`                                             | Mock dashboard sign-in until Clerk. On everywhere except production. `true` turns it on in production for a demo.     |
| `PREVIEW_PROVIDERS`                                      | Song preview sources, in order. Defaults to `spotify`. See `docs/previews.md`.                                        |
| `ALLOW_PROD_DB`                                          | Escape hatch for the production database guard. Never set it in Vercel.                                               |

## How it fits together

- **Pages router** (`src/pages`) for the site. **App router route handlers** (`src/app/api`) for uploads, share images (`next/og`) and the scheduled jobs.
- **tRPC** (`src/server/api/routers`): `artists`, `licenses`, `explore`, `moderation`, `waitlist`, `dashboard`, `releases`, `stubs` (Shows), `listens`, `circle`. Every procedure is rate limited per hashed IP. Dashboard calls need a signed-in team member: a mock until Clerk lands (`docs/adr/0004-artist-dashboard-members.md`).
- **Fan history** (`FanEvent`, `src/server/services/history.ts`): one row for each thing a fan did with an artist. Artists see it per fan and in the CSV. Inner Circle tiers count it (`docs/adr/0005-inner-circle-computed-membership.md`).
- **Vercel:**
  - **Schedules** are private functions:
    - `release-day-emails` runs hourly at :05.
    - `show-sync` runs daily at 04:17 UTC.
    - `perk-unlock-emails` runs hourly at :25.
  - **Runtime Cache** holds setlist.fm answers for 6 hours.
  - **Blob** holds fan photos (public store) and uploaded audio (private store, presigned for 20 minutes per play).
  - **Custom Metrics** record outcomes such as emails sent, plays and perks claimed. Querying them needs Observability Plus.
- **Spotify** (`src/server/spotify`): a small fetch client with no SDK. The catalog is cached on the `Artist` row for a day.
- **The card** (`src/components/license`): a DOM card in CSS 3D while building, a floating three.js card once issued (`docs/adr/0001-css-3d-card.md`).

## Privacy model

Public procedures return `publicLicense()` only: handle, photo, city, anthem, signature, number, tier names. Email, name and consent records never leave the server except to the owner, who proves who they are with an edit token. We store only a hash of that token. The token reaches the fan in the welcome email, in the URL fragment, so it never shows up in server logs. Date of birth is checked, then dropped.

Artist teams see every license for their page. They see name and email only for fans who turned on "Let {artist}'s team contact me" (`artistOptIn`), and the CSV export holds only those fans. Private listen URLs are revealed only after a play is spent, and perk codes only after a fan claims them.

## Docs

- `docs/launch-checklist.md`: what a person has to do before real fans arrive
- `docs/design-system.md`: tokens, the card, motion, voice
- `docs/previews.md`: song previews after Spotify's deprecation
- `docs/adr/`: decisions with trade-offs
