# 2. Stay on React 18 and the pages router for the rebuild

Date: 2026-12-07 · Status: accepted

## Context

The rebuild was a chance to move to React 19 and the app router.

## Decision

Keep React 18 and the pages router for pages and tRPC. Use app router **route handlers** only where they help: `src/app/api/upload` (native `request.formData()`) and `src/app/api/og/license/[id]` (`next/og`).

## Why

- The rebuild already changes the data model, API, UI and styling. Moving the router as well would make regressions hard to trace.
- tRPC's pages adapter works, and Algorhythm uses the same setup, so the two apps stay alike.
- Nothing in the plan needs server components. The pages that need data on the server (`/license/[id]` for previews, `/a/[slug]`) use `getServerSideProps`.

## Revisit when

- We want streaming or server components on explore, or
- tRPC or Next drops pages router support, or
- Algorhythm moves.

Note: Next.js doesn't allow the `server-only` package under the pages router, so server modules rely on `@t3-oss/env-nextjs`, which throws if a server variable is read in the browser.
