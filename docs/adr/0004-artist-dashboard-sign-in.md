# 4. Artist dashboards sign in by email link

Date: 2026-12-07 · Status: accepted

## Context

Claimed artists need a dashboard: their fans, a CSV export, their card look. Fans already prove ownership with an emailed edit link. Artists are a handful of people per page, set up by us during an activation.

## Decision

- `Artist.ownerEmails` lists who may sign in. We set it when we claim a page (`moderation.claim`). Owners can add and remove teammates, but not the last owner.
- `/dashboard/login` emails a one-time link (`LoginToken`, hash only, 20 minutes, single use with a conditional update). The token rides in the URL fragment, like the fan manage link, so it never reaches logs.
- Spending it sets `fs_artist`: an HttpOnly, SameSite=Lax cookie holding `email.expiry.HMAC(APP_SECRET)`. It's stateless, so there's no session table.
- Every dashboard call re-checks that the email is on that artist's `ownerEmails`, so removing someone takes effect on their next request.

## Consent

Fans opt in to sharing their name and email with an artist **separately** from FanSync's own emails (`Fan.artistOptIn`, with a timestamp). The toggle only shows for claimed artists, on the form and on the manage page. The dashboard shows name and email only for those fans, and the CSV includes only them. Everyone else appears without contact details.

## Trade-offs

- No passwords or SSO to manage, but sign-in depends on email delivery. SendGrid domain authentication is on the launch checklist.
- A stolen cookie works until it expires (30 days) or the email is removed from the team. Rotating `APP_SECRET` signs everyone out, and also breaks unsubscribe links already sent.
- No roles yet: every team member can export. That's fine for the size of a team; add roles when a label runs many artists.
