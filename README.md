# The Abusement Park 🏆

The live table and season archive for a Fantasy Premier League mini-league founded in 2008.

[Open the live site](https://the-abusement-park.pages.dev/)

## Explore

- **Live standings:** all-time, last-five and last-ten rankings, position changes, chips, captain and vice-captain, players still to play, transfer hits, league ownership and manager comparisons.
- **League history:** champions, podiums, timelines, cumulative titles, droughts, the “Never won” panel and the Wall of Shame awards.
- **Season archive:** season-by-season results and authentic screenshots when available. Missing screenshots show an unavailable message.
- **Manager profiles:** optional photo avatars and a link to the FPL mini-league.

## Run locally

Requirements: Node.js 22 and npm.

```sh
npm ci
npm run dev
```

Open the local URL printed by Wrangler. The app is static HTML, CSS and native JavaScript modules, served locally with its Cloudflare Pages Functions.

## Contribute

Create a branch, make a focused change and run the checks relevant to it. Push your branch and open a pull request with the rationale, verification results, limitations and screenshots for visual changes. Maintainers review and approve merges and production deployments.

- [Agent and repository guidance](AGENTS.md)
- [Design conventions](DESIGN.md)
- [Chronicle v4 design authority and implementation notes](docs/design/README.md)
- [Contributor credits](CONTRIBUTORS.md)

### Update league data

The reviewed archive and manager configuration live in [`public/scripts/data.js`](public/scripts/data.js).

| Field | Purpose |
| --- | --- |
| `LEAGUE_ID` | FPL mini-league ID used by the “View league on FPL” link. |
| `seasons[]` | Season records: `{ year, winner, runnerUp?, img }`. |
| `MANAGERS_EXTRA` | Managers who have never won and are not already listed among season winners. |
| `managers` | Built from winners and `MANAGERS_EXTRA`; add `avatarUrl` to an applicable entry for a photo. |

Add `runnerUp` to a season to include it in the “Bottle” award. Save archive screenshots under `public/images/` at the path in that season’s `img` field. See [`docs/missing-archive-images.md`](docs/missing-archive-images.md) for missing files; do not add placeholders.

## Verify changes

Run the full non-browser check with:

```sh
npm run check
```

Frontend scripts are included in the standard lint command. To lint them separately:

```sh
npx --no-install eslint public/scripts
```

Browser regression uses deterministic FPL fixtures. Install Chromium once with `npm run test:e2e:install`, then run:

```sh
npm run test:e2e
```

To smoke-test a deployed preview, set `SMOKE_BASE_URL` to the immutable Cloudflare deployment URL for the exact commit under test:

```sh
SMOKE_BASE_URL=https://your-immutable-preview.example npm run test:smoke
```

Do not use a mutable branch alias as deployment identity. CI does not call the live FPL API or depend on volatile rankings, deadlines, points or manager counts. `npm run build` runs static validation; this project has no compilation step.

Pull requests and `main` run [the CI workflow](.github/workflows/ci.yml). Repository administrators should require `Lint, test, and coverage`, `Browser regression (1/2)` and `Browser regression (2/2)` before merging. Branch protection is configured in GitHub, not in this repository.

Known limitations and the accessibility baseline are documented in [`docs/testing-baseline.md`](docs/testing-baseline.md).

## Live data and configuration

The browser loads standings first. War Room data is optional enrichment, so an unavailable manager squad does not prevent standings from rendering. Missing or provisional scores are not shown as confirmed zeroes. API responses validate upstream data and cache successful results; stale data is marked, and unavailable data has an explicit state.

| Endpoint | Data and cache |
| --- | --- |
| `GET /api/standings` | League `113546` standings and freshness metadata; successful results are cached for two minutes. The response has no per-manager metrics. |
| `GET /api/war-room/event?event=<id>` | Event performance and fixtures for one gameweek; separate one-minute cache. |
| `GET /api/war-room/manager/<entry>?event=<id>` | One manager’s picks, squad projection, chip, captain and hit cost; separate two-minute cache. Degraded responses are marked and not cached. |

Optional Pages Function settings:

- `FPL_API_ORIGIN` — Trusted upstream HTTP(S) origin. Defaults to `https://fantasy.premierleague.com`.
- `FPL_UPSTREAM_TIMEOUT_MS` — Request timeout in milliseconds (`1`–`30000`); defaults to `8000`.
- `FPL_SUBREQUEST_BUDGET` — Per-request subrequest limit (`3`–`50`); defaults to `50`.
- `SMOKE_BASE_URL` — Immutable preview URL used by `npm run test:smoke`. CI should only set this when it can resolve the deployment for the exact commit.

Standings and War Room resources use separate cache keys so a manager request cannot evict or degrade the standings response. Degraded War Room aggregates are not cached; stale standings may serve the last successful response. The browser calls FPL through the Pages Functions, not a public CORS proxy.

## Deploy

Production deployments require maintainer approval. From the repository root, run:

```sh
npm run deploy
```

Wrangler reads `pages_build_output_dir` from `wrangler.jsonc`, uploads `public/` and bundles the root `functions/` directory. Do not pass `.` as the deployment directory. GitHub Pages is a manual static-only fallback and cannot run the API Functions.

## Implementation notes

`public/_headers` sends a report-only Content Security Policy; it does not enforce the policy. `html2canvas` 1.4.1 is vendored at [`public/vendor/html2canvas.min.js`](public/vendor/html2canvas.min.js) under its MIT license.

## License

MIT License.

---

Built for the managers of The Abusement Park.
