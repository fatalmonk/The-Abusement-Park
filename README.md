# The Abusement Park 🏆

Welcome to the official home of **The Abusement Park**, the premier Fantasy Premier League (FPL) mini-league where suffering meets glory.

The live site is <https://the-abusement-park.pages.dev/>.

## About
Founded in 2008, this league has hosted 18 seasons of high-stakes FPL management. This repository contains the source code for our historical dashboard, tracking winners, statistics, and season-by-season performance data.

## Features
- **Dynamic leaderboard** with All Time / Last 5 / Last 10 filters
- **Live league:** position change, chips, captain and vice, players still to play, transfer hits, in-league ownership, and a two-manager comparison
- **Podium**, **timeline**, and cumulative titles chart (Chart.js)
- **Never won** and **longest drought** panels
- **Wall of Shame** fun awards
- **Season archive** with lightbox (← → arrow keys between seasons)
- **Photo avatars** (optional), FPL league link, JSON-LD for SEO

## Environment variables

- `FPL_API_ORIGIN` — Optional upstream origin for the Pages Function; defaults to `https://fantasy.premierleague.com`. Use only a trusted HTTP(S) origin.
- `FPL_UPSTREAM_TIMEOUT_MS` — Optional upstream timeout in milliseconds (integer `1`–`30000`); defaults to `8000`.
- `FPL_SUBREQUEST_BUDGET` — Optional per-request subrequest cap (integer `3`–`50`); defaults to `50`.
- `SMOKE_BASE_URL` — URL used by `npm run test:smoke` to test an already deployed preview. Supply the immutable Cloudflare deployment URL for the **commit under test** when running locally. CI currently reads this from a GitHub Actions repository variable, but a static repository-wide value cannot track different PR commits and may test an unrelated deployment. Leave the variable unset until CI resolves and verifies the deployment for each run; without it, CI skips this smoke step.

## Setup for Contributors

Contributions are welcome. Create a branch, make a focused change, run the relevant checks below, then push your branch and open a pull request with the rationale, verification results, known limitations and screenshots for visual changes. Maintainers review and approve merges and production deployments.

See [AGENTS.md](AGENTS.md) for repository architecture, safety and verification guidance, [DESIGN.md](DESIGN.md) for current design conventions, and [CONTRIBUTORS.md](CONTRIBUTORS.md) for optional contributor credits. Optional upstream frontend guidance: [Impeccable](https://github.com/pbakaus/impeccable) and [Taste](https://github.com/tenacityinc/design-taste-frontend).

Edit the reviewed configuration and archive data in `public/scripts/data.js`:

| Field | Purpose |
|--------|---------|
| `LEAGUE_ID` | FPL mini-league ID — shows “View league on FPL” in header |
| `MANAGERS_EXTRA` | Members who have **never won** (not in `seasons` winners) |
| `seasons[]` | `{ year, winner, runnerUp?, img }` per season |
| `managers` (auto) | Built from winners + `MANAGERS_EXTRA`; set `avatarUrl` on extras or winners |

**Runner-up:** Add `runnerUp` on each season to enable the “Bottle” award.

**Avatars:** e.g. `{ name: 'Mac Alvi', avatarUrl: 'images/avatars/mac.png' }` in `MANAGERS_EXTRA` or extend winner entries.

**Screenshots:** Save PNGs in `public/images/` matching each `img` path (e.g. `images/2026.png`). Ten seasons do not have a screenshot yet. Those paths are listed in [`docs/missing-archive-images.md`](docs/missing-archive-images.md) and the lightbox shows “Screenshot not available” without requesting them. Do not add placeholder images.

## Local development and testing

Requirements:

- Node.js 22 LTS
- npm

Install the pinned dependencies and the Chromium browser used by Playwright:

```sh
npm ci
npm run test:e2e:install
```

Run the local Cloudflare Pages application:

```sh
npx wrangler pages dev public
```

Run the validation commands:

```sh
npm run lint
npm run test
npm run test:coverage
npm run test:e2e
SMOKE_BASE_URL=https://your-preview.example npm run test:smoke
npm run build
npm run check
```

This static application has no compilation step. `npm run build` performs static application validation instead of producing a synthetic build artifact. `npm run check` runs the essential non-browser quality gates; browser tests run separately because they start Wrangler and Chromium. `npm run test:smoke` verifies a deployed Cloudflare preview without calling the live FPL upstream.

Tests use small deterministic fixtures under `tests/fixtures/`. CI must not call the live FPL API or assert volatile rankings, deadlines, points, or manager counts. Coverage output is written to `coverage/`, with risk-based thresholds focused on the Cloudflare API Function.

The dedicated `.github/workflows/ci.yml` workflow validates pull requests and `main` without deploying. The legacy GitHub Pages workflow is manual-only because GitHub Pages cannot execute `functions/api/standings.js`; production continues to use Cloudflare Pages. Repository administrators must configure `main` branch protection to require these three checks before merging:

- `Lint, test, and coverage`
- `Browser regression (1/2)`
- `Browser regression (2/2)`

Branch protection itself is a repository setting and is not stored in this repo. The preview smoke check does not run unless the `SMOKE_BASE_URL` repository variable is set to the immutable Cloudflare deployment URL for the commit under test. That hostname is a Cloudflare deployment id, not the git SHA, and resolving it requires the Cloudflare API. This workflow has no Cloudflare credentials, so it does not guess the mutable `https://<branch>.<project>.pages.dev` alias.

Known limitations and the accessibility baseline are documented in [`docs/testing-baseline.md`](docs/testing-baseline.md).

## Cloudflare Pages

The live site is <https://the-abusement-park.pages.dev/>. Standings are served by the Pages Function at `/api/standings`. It
fetches league `113546` directly from FPL, validates the response, and caches
successful results at the edge for two minutes. The browser no longer depends
on a public CORS proxy.

Live War Room details come from two smaller Functions with their own cache
keys, so a heavy manager request can never evict or degrade the standings
payload:

- `GET /api/war-room/event?event=<id>` — event performance (`live`) and
  fixtures for one gameweek, cached independently for one minute.
- `GET /api/war-room/manager/<entry>?event=<id>` — one manager's picks, squad
  projection, chip, captain, and hit cost for one gameweek, cached
  independently for two minutes. Responses include a `meta.freshness` of
  `fresh` or `degraded`; degraded responses are never cached.

`/api/standings` deliberately returns no per-manager metrics. The browser
fetches standings first and treats the War Room resources as optional
enrichment, so the leaderboard stays usable during a partial upstream outage.

Run the complete site locally with:

```sh
npx wrangler pages dev public
```

Then open the URL printed by Wrangler. After authenticating Wrangler, deploy
from the repository root with:

```sh
npx wrangler pages deploy
```

Wrangler 4 reads `pages_build_output_dir` from `wrangler.jsonc` when no directory is passed, so this uploads `public/` and does not upload the rest of the repository. Pages Functions are not taken from inside that directory: `wrangler pages deploy` bundles `./functions` relative to the working directory (this repo’s `functions/api/standings.js`). Run the command from the repository root. Do not pass `.` as the directory; that uploads the repository itself. `npm run deploy` is the same command.

Failed FPL requests display an explicit unavailable state instead of presenting
hard-coded rows as live data. A standings outage serves the last successful
payload with `meta.freshness` set to `stale` and `meta.stale` set to `true`.

`html2canvas` 1.4.1 is vendored at `public/vendor/html2canvas.min.js` (MIT).
`public/_headers` sends a report-only Content Security Policy for Pages static
files. It allows this origin plus Google Fonts and does not enforce yet, so a
report cannot block the page.

## License
MIT License.

---
*Built for the managers of The Abusement Park.*
