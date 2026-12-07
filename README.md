# FanSync

Pick any artist, build a fan license on one screen, share it everywhere. By [Everyone](https://everyonesradio.com).

## Run it

```bash
cp .env.example .env.local   # fill in values; see the comments
npm install
npm run dev                  # http://localhost:3000
```

Photo uploads need `BLOB_READ_WRITE_TOKEN` locally (`vercel env pull .env.local`); on Vercel the Blob store connection provides it.

No database or Spotify keys? Open `/a/demo/new` (the builder on fixture data) and `/styleguide` (the design system). Both work offline in development.

| Command                                    | What                                                                 |
| ------------------------------------------ | -------------------------------------------------------------------- |
| `npm run dev`                              | Dev server                                                           |
| `npm run build`                            | Production build. Runs `prisma generate`, never touches the database |
| `npm run db:push`                          | Apply `prisma/schema.prisma` to the database. **Manual, on purpose** |
| `npm run lint` / `type-check` / `test:run` | Checks                                                               |
| `npm run check:previews`                   | Does our Spotify app still get 30s previews?                         |
| `npm run migrate:legacy`                   | One-off: number and attach the pre-rebuild SGaWD licenses            |

## How it fits together

- **Pages router** (`src/pages`): `/` search, `/a/[slug]` artist page, `/a/[slug]/new` builder, `/license/[id]`, `/license/[id]/manage`, `/explore`, `/artists`, `/privacy`, `/terms`, `/lost`, `/unsubscribe`, `/styleguide`.
- **App router route handlers** (`src/app/api`): `upload` (photo → sharp → Vercel Blob) and `og/license/[id]` (share images via `next/og`).
- **tRPC** (`src/server/api/routers`): `artists`, `licenses`, `explore`, `moderation`, `waitlist`. Every procedure is rate limited per hashed IP.
- **Spotify** (`src/server/spotify`): a small fetch client, no SDK. The catalog is cached on the `Artist` row for a day.
- **The card** (`src/components/license`): a DOM card in CSS 3D while building, a floating three.js card once issued. See `docs/adr/0001-css-3d-card.md`.

## Privacy model

Public procedures return `publicLicense()` only: handle, photo, city, anthem, signature, number. Email, name and consent records never leave the server except to the owner, who proves it with an edit token. We store only a hash of that token. The token reaches the fan in the welcome email, in the URL fragment, so it never hits server logs. Date of birth is checked and dropped.

## Docs

- `docs/launch-checklist.md`: what a human has to do before real fans arrive
- `docs/design-system.md`: tokens, the card, motion, voice
- `docs/previews.md`: song previews after Spotify's deprecation
- `docs/adr/`: decisions with trade-offs
