# AGENTS.md — FanSync

FanSync: fan licenses for any artist, and the tools an artist's team uses to know those fans and reward them. Part of [Everyone](https://everyonesradio.com).

## Commands

```bash
npm run dev           # localhost:3000
npm run lint          # ESLint
npm run type-check    # tsc --noEmit
npm run test:run      # Vitest, once
npm run format        # Prettier, writes files
npm run format:check  # Prettier
npm run build         # production build
```

Lint and format config come from [@everyonesradio/config](https://github.com/everyonesradio/config). CI runs its shared workflow on every PR.

## Conventions

- **Commits:** one short lowercase sentence about why. No `feat:` prefixes. `&` for and, `w/` for with.
- **Branches:** `TS-<id>/<slug>`, where `TS-<id>` is the ticket's Task ID in the Notion Project Plan and the slug is 2–3 lowercase words, e.g. `TS-115/fix-links`. No ticket yet? Create one first. Branch from `develop` and open PRs into `develop`. Never commit to `main`.
- **PR titles:** a short Title Case headline.
- **Deploys:** a PR from `develop` into `main` titled `Deploy to prod (M/D)`, then a PR from `main` into `develop` titled `Sync w/ main (M/D)`.

## Notion is the project brain

The plan for FanSync lives in Notion: [FanSync](https://app.notion.com/p/395ae4e765bc47229bfdcf401bdd671a). It holds what the project is, the roadmap, decisions, docs and what needs a person. The rules are in [How we run projects](https://app.notion.com/p/430a631088a48140aa61d205d325b057).

- When a change alters the roadmap, a decision, what the product does or its status, update the Notion page in the same session: the date in the Now box, Roadmap, Decisions and Needs a person.
- Link GitHub issues and PRs from Notion; don't copy them.
- No Notion access? Say so in the PR body and list what the page needs.
- Clients, partnerships and money stay in Notion, never in this repo.
