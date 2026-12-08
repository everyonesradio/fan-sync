# Launch checklist

The code is ready. These steps need a person with access to Vercel, Spotify, MongoDB and SendGrid. Do them in order.

## Before the first deploy of this branch

- [ ] **Rotate the Spotify client secret.** The old one shipped to every browser as `NEXT_PUBLIC_SPOTIFY_CLIENT_SECRET`. Rotate it in the Spotify dashboard, set `SPOTIFY_CLIENT_SECRET` in Vercel, and **delete** the `NEXT_PUBLIC_` variable.
- [ ] Set in Vercel: `APP_SECRET` (`openssl rand -hex 32`), `ADMIN_SECRET`, `MAIL_POSTAL_ADDRESS` (required by CAN-SPAM in every marketing email), `DEFAULT_MAIL_FROM`, `SENDGRID_API_KEY`.
- [ ] Optional: `NEXT_PUBLIC_TURNSTILE_SITE_KEY` + `TURNSTILE_SECRET_KEY` for bot protection on issue.
- [x] Production and staging are separate databases on the same cluster. Vercel's `DATABASE_URL` points Production at `FanSync`, and Preview and Development at `FanSync_staging`. `lib/prisma.ts` refuses the production database anywhere else unless `ALLOW_PROD_DB=true`.
- [x] Schema pushed to `FanSync` and `FanSync_staging`, including the TTL index on `RateLimit.resetAt`. After a schema change, push to staging first, then production: `ALLOW_PROD_DB=true DATABASE_URL=<prod url> npm run db:push`.
- [x] Pre-rebuild test data deleted from production (64 licenses, 28 waitlist rows). We start from zero, so the legacy migration is gone.
- [x] **Photo storage (Vercel Blob).** The public store is connected and `BLOB_READ_WRITE_TOKEN` is set.
- [ ] Retire Firebase: delete the bucket (or empty `licenses/`) and the `FIREBASE_*` variables in Vercel. Nothing reads them any more.
- [ ] Optional: give staging its own Atlas database user, limited to `FanSync_staging`, so a staging credential can't touch production at all.

## Claiming an artist

When we've confirmed an artist or their team, call `moderation.claim` with `{ adminSecret, slug, claimed: true, ownerEmails: ["manager@label.com"] }`. The page turns official and each email becomes an owner who can open the dashboard at `/dashboard/login`. Owners add teammates themselves under Team.

Sign-in is a mock until Clerk lands (see `docs/adr/0004-artist-dashboard-members.md`). It's off in production. Only set `MOCK_LOGIN=true` there for a demo, and unset it after.

## Releases

- [ ] `npm run db:push` adds `Release`, `ReleaseSignup` and `ReleaseClick`.
- [ ] Release-day emails run on **Vercel Schedules** (beta): `release-day-emails`, hourly at :05, calling the private function `api/schedules/release-day`. Static schedules start active in production. Check the project's **Schedules** tab after the first production deploy, and use **Run Schedule** to test it.
- [ ] Artists add releases under Dashboard → Releases. "Fill from a link" takes a Spotify album link or a UPC and finds the same UPC on Apple Music and Deezer. Unreleased music often isn't listed anywhere yet, so they may type it in by hand.

## Shows

- [ ] Get a setlist.fm API key (api.setlist.fm, free for non-commercial use: check the terms before charging an artist for Shows) and set `SETLISTFM_API_KEY` in Vercel.
- [ ] `npm run db:push` adds `Show` and `Stub`.
- [ ] The artist links their setlist.fm artist under Dashboard → Shows. That pulls their last ~100 shows. After that, the `show-sync` schedule refreshes linked artists daily at 04:17 UTC. setlist.fm answers are held in Vercel's Runtime Cache for 6 hours, which keeps us inside its daily quota.

## Private listens

Links work as soon as `db:push` runs: an artist pastes a private SoundCloud, unlisted YouTube, Spotify, Drive or Dropbox link and each listener gets it only through their own listen link. Uploads are the second option and need the private store below.

- [ ] **Private Blob store (uploads only):** `fansync-private-listens` (private, iad1) already exists on the team but isn't connected. In the Vercel dashboard, open it and choose **Connect Project** for fan-sync, then set the **environment variable prefix to `PRIVATE_BLOB`** so its token arrives as `PRIVATE_BLOB_READ_WRITE_TOKEN` (prefix `PRIVATE` also works: the app reads `PRIVATE_READ_WRITE_TOKEN` too). Without the prefix it would overwrite the photo store's `BLOB_READ_WRITE_TOKEN`. For local dev, `vercel env pull`.
- [ ] `npm run db:push` adds `Listen`, `ListenTrack`, `ListenLink`, `ListenPlay` and `Contact`.
- [ ] Artists add links or upload under Dashboard → Private listens. Uploaded audio goes from the browser straight to the private store (client upload, up to 200 MB). Every play gets a presigned URL that's valid for 20 minutes. There's no public URL at any point.

## Inner Circle

- [ ] `npm run db:push` adds `Tier`, `Perk`, `PerkCode` and `PerkClaim`, and `tierIds` on `Listen`.
- [ ] Artists set tiers and perks under Dashboard → Inner Circle. Membership is worked out from fan history on each request (ADR 0005), so a fan joins the moment they qualify.
- [ ] After deploy, check the **Schedules** tab for `perk-unlock-emails` (hourly at :25). It emails members who opted into artist email when a perk opens, once per perk.
- [ ] Paid tiers (Stripe Connect) are a follow-up: see #119.

## Email

- [ ] Authenticate the sending domain in SendGrid: SPF, DKIM, DMARC.
- [ ] Send yourself a license, check the image, buttons, one-click unsubscribe (Gmail shows it in the header) and the manage link.

## Legal

- [ ] `src/content/legal/privacy.ts` and `terms.ts` are **drafts** with `{{PLACEHOLDERS}}` (entity, address, governing law, liability cap). A lawyer fills them in and reviews before launch. The pages show a "Draft" banner until `draft: false`.

## Checks

- [ ] `npm run check:previews`: confirms whether our Spotify app still gets 30-second previews. If not, read `docs/previews.md` before enabling another provider.
- [ ] Make a license on a phone end to end: search → build → issue → email → share to stories.
- [ ] Report a license 3 times from 3 networks, confirm it hides, then unhide it via `moderation.setHidden`.

## Follow-ups (not blocking)

- Moderation UI (today: tRPC procedures behind `ADMIN_SECRET`)
- Artist claim flow UI (today: `moderation.claim` + the contact form on `/artists`)
- Edit license content after issue (today: visibility and marketing only)
- Apple/Google wallet pass, stamps for shows, referral
- Previews: iTunes behind `PREVIEW_PROVIDERS=spotify,itunes` once terms are reviewed; Deezer only with written OK
