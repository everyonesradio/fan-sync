# Launch checklist

The code is ready. These steps need a human with access to Vercel, Spotify, MongoDB, Firebase and SendGrid. Do them in order.

## Before the first deploy of this branch

- [ ] **Rotate the Spotify client secret.** The old one shipped to every browser as `NEXT_PUBLIC_SPOTIFY_CLIENT_SECRET`. Rotate it in the Spotify dashboard, set `SPOTIFY_CLIENT_SECRET` in Vercel, and **delete** the `NEXT_PUBLIC_` variable.
- [ ] Set in Vercel: `APP_SECRET` (`openssl rand -hex 32`), `ADMIN_SECRET`, `MAIL_POSTAL_ADDRESS` (required by CAN-SPAM in every marketing email), `DEFAULT_MAIL_FROM`, `SENDGRID_API_KEY`.
- [ ] Optional: `NEXT_PUBLIC_TURNSTILE_SITE_KEY` + `TURNSTILE_SECRET_KEY` for bot protection on issue.
- [ ] `npm run db:push` against production, by hand. Builds no longer push the schema.
- [ ] In Atlas, add a TTL index on `RateLimit.resetAt` (`expireAfterSeconds: 0`).
- [ ] `npm run migrate:legacy -- --dry-run`, read the output, then run it for real. This attaches the existing SGaWD licenses to the new Artist model and numbers them.
- [ ] **Photo storage.** `/api/upload` stores photos with the Firebase _client_ SDK and no service account, so the bucket has to allow unauthenticated writes to `licenses/`, and anyone with the public config could write or delete there. Before launch, either move uploads to `firebase-admin` with a service account and lock the bucket to read-only, or move to Vercel Blob. Only `src/server/services/storage.ts` changes either way.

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
