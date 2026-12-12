# The Abusement Park

The Abusement Park is a private Fantasy Premier League community founded in 2008. This repository contains its live matchday dashboard, manager comparison tools, and a text-first Crystal Matchday experience.

[Open the live site](https://the-abusement-park.pages.dev/) · [Open the Crystal Matchday design](https://www.figma.com/design/FXLOUKZUsfga9i4S9kYaXQ/Crystal-Matchday-%E2%80%94-reference-fidelity?node-id=9-2)

## Website screenshots

Full-page Crystal Motion previews captured by the Playwright visual regression suite. League data shown is deterministic test data, not live standings.

### Desktop (1440 × 900 viewport)

![Full desktop website preview showing all five sections and the footer](tests/e2e/smoke.spec.js-snapshots/homepage-desktop-linux.png)

### Mobile (390 × 844 viewport)

![Full mobile website preview showing all five sections and the footer](tests/e2e/smoke.spec.js-snapshots/homepage-mobile-390-linux.png)

## What is included

- **Crystal Matchday home:** quiet-luxury editorial hero, text-first season leader board, current gameweek context, and league shortcuts.
- **Live league:** standings, rank movement, chips, captain and vice-captain, players still to play, transfer hits, ownership, and squad details.
- **Manager comparison:** side-by-side squad and season decisions, with explicit partial-data states when a manager squad is unavailable.
- **Historical archive:** Archive and Chronicle (`/archive/`) expose all 18 completed seasons, title filters, podium, awards and authentic screenshots with explicit unavailable states.
- **League insights:** mini-league captaincy and ownership drawn from loaded squads.
- **Responsive experience:** desktop navigation, compact mobile navigation, reduced-motion support, and layouts tested at 320, 390, 768, and 1440 pixels.

## Navigation and scroll behavior

The interface uses native document navigation.

- Home returns to the Matchday view.
- League moves to the live standings.
- Compare moves to the manager comparison panel.
- Same-page links use smooth scrolling. Users who prefer reduced motion receive immediate scrolling and shortened transitions.
- Matchday deep links wait for live data before scrolling. Legacy Archive links open `/archive/`; links targeting live sections retain Matchday.
- Below 768px the Motion masthead scrolls in normal document flow; at 768px and above the existing fixed desktop masthead is retained. Bottom chapter navigation remains accessible.

The Figma prototype mirrors the main navigation. Its Refresh control is a visual design control; it does not fetch live squad data. The coded site uses the existing FPL data flow and page refresh behavior.

## Architecture

The application uses static HTML, CSS, and native JavaScript modules. Cloudflare Pages serves `public/` and bundles the Pages Functions under `functions/`.

| Area | Source |
| --- | --- |
| Page structure | `public/index.html`, `public/archive/index.html` |
| Archive rendering | `public/scripts/archive.js`, `public/styles/archive.css` |
| Crystal Matchday styles | `public/styles/crystal.css`, `public/styles/crystal-reference.css` |
| Crystal navigation and live hero context | `public/scripts/crystal-nav.js`, `public/scripts/crystal-reference.js` |
| Motion chapters and player cards | `public/scripts/crystal-motion.js`, `public/scripts/motion-player-card.js` |
| Historical data and manager mapping | `public/scripts/data.js` |
| Historical calculations | `public/scripts/domain.js` |
| Live league rendering | `public/scripts/live.js` |
| View and dashboard integration | `public/scripts/app.js` |
| Live API | `functions/api/standings.js`, `functions/api/war-room/` |
| Design tokens and rules | `tokens.json`, `tailwind.theme.json`, `DESIGN.md` |

The text-first hero renders without WebGL or a scene bundle. Historical season records share the same data module with the separate `/archive/` page; the Chronicle anchors link to the Roll of Honour.

## Local development

Requirements:

- Node.js 22
- npm, using the committed `package-lock.json`

Install dependencies and the Playwright browser:

```sh
npm ci
npm run test:e2e:install
```

Start the local Cloudflare Pages application:

```sh
npm run dev
```

Open the local URL printed by Wrangler.

## Verification

Run the non-browser quality gates:

```sh
npm run check
```

Validate the static application and run the design-token audit:

```sh
npm run build
```

The audit scans maintained CSS/JavaScript source and inline HTML; no Crystal scene bundle is built.

Run browser regression tests:

```sh
npm run test:e2e
```

The browser suite uses deterministic FPL fixtures. CI must not call the live FPL API or depend on changing rankings, deadlines, points, or manager counts.

To test a deployed preview, use the immutable Cloudflare deployment URL for the exact commit:

```sh
SMOKE_BASE_URL=https://your-immutable-preview.example npm run test:smoke
```

Do not use a mutable branch alias as deployment identity. A skipped deployed smoke test is not a passing production check.

## Live data

The browser loads standings first. Ownership and manager comparison are optional enrichment, so one unavailable squad does not block the league table. Missing or provisional values are not presented as confirmed zeroes.

| Endpoint | Purpose and cache |
| --- | --- |
| `GET /api/standings` | League `113546` standings and freshness metadata; successful results cache for two minutes. |
| `GET /api/war-room/event?event=<id>` | Event performance and fixtures; separate one-minute cache. |
| `GET /api/war-room/manager/<entry>?event=<id>` | One manager's picks, projection, chip, captain, and hit cost; separate two-minute cache. Degraded responses are not cached. |

Optional Pages Function settings:

- `FPL_API_ORIGIN`: trusted upstream HTTP(S) origin; defaults to `https://fantasy.premierleague.com`.
- `FPL_UPSTREAM_TIMEOUT_MS`: request timeout from 1 to 30000 milliseconds; defaults to 8000.
- `FPL_SUBREQUEST_BUDGET`: per-request subrequest limit from 3 to 50; defaults to 50.
- `SMOKE_BASE_URL`: immutable preview URL used by the deployed smoke test.

The browser calls FPL through the Pages Functions, not a public CORS proxy. Fresh, stale, degraded, loading, partial, and unavailable states are labeled explicitly.

## Updating league history

Edit the reviewed league records and manager configuration in `public/scripts/data.js`.

| Field | Purpose |
| --- | --- |
| `LEAGUE_ID` | FPL mini-league ID used by the external league link. |
| `seasons[]` | Season records: `{ year, winner, runnerUp?, img }`. |
| `MANAGERS_EXTRA` | Managers who have never won and are not already season winners. |
| `managers` | Derived in `domain.js` from season winners and `MANAGERS_EXTRA`. Configure extras as names or objects with `name` and `avatarUrl` in `data.js`; matching names override winner roster entries. |

## Documentation

- [Agent and repository guidance](AGENTS.md)
- [Design system](DESIGN.md)
- [Crystal Matchday QA](design-qa.md)
- [Architecture audit](docs/architecture-audit.md)
- [Feature inventory](docs/feature-inventory.md)
- [Design documentation index](docs/design/README.md)
- [Implementation acceptance](docs/design/implementation-acceptance.md)
- [Testing baseline](docs/testing-baseline.md)
- [Testing strategy](docs/testing-strategy.md)
- [Upgrade roadmap](docs/upgrade-roadmap.md)
- [Contributor credits](CONTRIBUTORS.md)

## CI and deployment

Pull requests and `main` run the CI workflow. The expected gates are:

- Lint, test, and coverage
- Browser regression 1/2
- Browser regression 2/2
- CodeQL analysis where configured

Production deployment requires maintainer approval:

```sh
npm run deploy
```

Wrangler reads `pages_build_output_dir` from `wrangler.jsonc`, uploads `public/`, and bundles the root `functions/` directory. Run deployment from the repository root. Do not pass `.` as the deployment directory.

GitHub Pages is a manual static-only fallback and cannot run the API Functions.

## Known limits

- FPL availability and rate limits affect live enrichment.
- The Content Security Policy is report-only.
- Automated accessibility checks and screenshot tests are regression evidence, not a complete WCAG audit.
- Third-party football marks and league branding require owner review before production use.
- A repository merge does not prove that Cloudflare has deployed the same commit.

## License

MIT. Third-party fonts retain their included license files. External football marks remain the property of their respective owners.
