# 0005: Inner Circle membership is worked out, not stored

## Context

Inner Circle tiers come from fan history: shows, release sign-ups, early listens and how long someone has held a license. An artist can change a tier's rules at any time, and fans earn history all the time.

## Decision

Membership is computed on each request from `FanEvent` counts and the license date. We don't store a per-fan tier.

- A fan's view (`circle.mine`) is one `findMany` over their own events.
- Artist views and the unlock email run one `groupBy` over the artist's events, plus one read of their fans.
- Joining a tier still writes a `tier` history event the first time the fan's view sees it. That event is a history line, not the source of truth.

Perks stay hidden on the server until a member opens one. A unique code is taken with a conditional update (`fanId` unset → this fan), so two members can't get the same code and one member can't get two.

## Trade-offs

- **For:** changing a rule takes effect immediately, nothing goes stale, and there's no backfill job.
- **Against:** artist-wide views read every event for the artist. That's fine at the thousands-of-fans scale we're at. If an artist passes roughly 100k events, cache `artistStats` in Vercel Runtime Cache (tagged by artist) or keep a counter per fan.
- Paid tiers (Stripe) will need stored state: a subscription is a fact, not a count. They'd sit alongside computed tiers as a second kind of rule.
