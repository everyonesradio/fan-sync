# 4. Artist dashboards: team members now, Clerk for sign-in

Date: 2026-12-07 · Status: accepted

## Context

Claimed artists need a dashboard: their fans, a CSV export, their card look. A page's team is a handful of people, set up by us during an activation. We're adopting Clerk for accounts, but it isn't wired in yet.

## Decision

- **`ArtistMember`** says who can open an artist's dashboard: `artistId`, `email` (lowercase), `role` (`owner` or `member`), `authUserId` (the auth provider's user id), `invitedBy`, `joinedAt`. It's unique per artist and email.
- We add owners when we claim a page (`moderation.claim` with `ownerEmails`). Owners add and remove teammates under Team. Members see everything, but can't change the team. Nobody can remove the last owner.
- A membership starts email-only. The first time that person signs in, it's **bound** to their `authUserId`. After that it matches on the account, not the email, so a changed address keeps access and a different account with the same address doesn't get in.
- **Sign-in is a mock for now**: `/dashboard/login` takes an email and sets `fs_artist`, an HttpOnly, SameSite=Lax cookie holding `email.expiry.HMAC(APP_SECRET)`. The identity is `{ id: "mock_<email>", email }`.
- The mock proves nothing, so it only runs where `VERCEL_ENV` isn't `production` (local and preview), unless `MOCK_LOGIN=true` opts production in. Leave that unset while real fan data is in production.
- Every dashboard call re-checks membership, so removing someone takes effect on their next request.

## Swapping in Clerk

Everything reads the person from `getIdentity(req)` in `src/server/auth/identity.ts`, which returns `{ id, email }`. To switch:

1. `getIdentity` returns Clerk's `userId` and the primary verified email (`getAuth(req)` plus the user record).
2. `/dashboard/login` renders Clerk's `<SignIn />`, and logout calls Clerk.
3. Delete `dashboard.signIn`, `mockLoginEnabled`, the `fs_artist` cookie helpers and `MOCK_LOGIN`.
4. Memberships bound to `mock_…` ids won't match Clerk ids. Clear them with `updateMany({ where: { authUserId: { startsWith: "mock_" } }, data: { authUserId: null } })`, and they rebind on each person's first Clerk sign-in.

No other code changes: routers and the CSV route only see `ctx.viewer`.

## Consent

Fans opt in to sharing their name and email with an artist **separately** from FanSync's own emails (`Fan.artistOptIn`, with a timestamp). The toggle only shows for claimed artists, on the form and on the manage page. The dashboard shows name and email only for those fans, and the CSV includes only them. Everyone else appears without contact details.

## Trade-offs

- Until Clerk lands, anyone who can reach a preview can sign in as any team email. Previews read whatever database they're pointed at, so keep previews on a non-production database or behind Vercel Deployment Protection.
- Binding on first sign-in trusts that the provider verified the email. Clerk does.
