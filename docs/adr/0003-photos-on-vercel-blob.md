# 3. Fan photos live in Vercel Blob

Date: 2026-12-07 · Status: accepted

## Context

Photos were stored in Firebase Storage through the Firebase **client** SDK, called from our server with no service account. That only works if the bucket allows unauthenticated writes, and then anyone holding the public Firebase config could write to or delete from it.

## Decision

Store photos in a **public** Vercel Blob store. Only the server writes, through `/api/upload`, with credentials from the store connection (OIDC on Vercel, `BLOB_READ_WRITE_TOKEN` locally). Firebase is removed from the app.

## Why

- **Credentials stay on the server.** No public config, no bucket rules to get right.
- **One fewer vendor.** We already host on Vercel, so there's no extra account or console.
- **Public is fine for these files.** Photos appear on public license pages, explore and share images anyway. Names are 24 random hex characters.

## How it's guarded

- Every upload goes through sharp: rotate, strip EXIF (phones embed GPS), 800px square JPEG.
- `licenses.create` accepts a photo only if the URL is a license path on a public Blob host **and** `head()` finds it with our credentials, so a URL on someone else's Blob store fails.
- Deleting a license deletes its blob.
- `npm run migrate:legacy` copies legacy Firebase photos into Blob through the same cleanup, so "delete my data" covers old licenses too. After that, Firebase can be retired.

## Trade-offs

- Public URLs can be shared outside FanSync. A private store with signed delivery would prevent that, at the cost of a route in front of every image, including the share images and emails. Revisit if fans ask for private licenses.
