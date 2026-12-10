# PR #9 Review Remediation Design

## Intent

Make PR #9's live leaderboard and War Room merge-qualifiable without changing historical data, deploying, or modifying GitHub settings. The owner chose the roadmap's separate-endpoint architecture over revising the roadmap.

## Goals and constraints

- Keep `/api/standings` a compatible leaderboard response, with fresh/stale/degraded labels and a trustworthy last-known-good snapshot. Do not report malformed bootstrap as fresh or admit degraded/partial payloads to clean aggregate/LKG caches.
- Serve picks, captaincy, bench, transfers, live event, and fixtures through separately cached War Room endpoints. Preserve the existing rendered live-league behavior where data is available, while an unavailable War Room route must not erase usable standings.
- Bound and report upstream requests on each route. Use local fixtures only in automated tests; never call live FPL in CI.
- Repair Bench Boost ownership/comparison, keyboard focus, and zero-vs-live-score provenance. Document derived fields and their fallback/freshness semantics; do not display projections as confirmed points.
- Make lint include browser scripts, and restore passing browser regression checks on Linux; do not paper over actual visual or accessibility regressions with snapshot replacement.
- Preserve existing uncommitted work: `.github/workflows/ci.yml`, `README.md`, `functions/api/standings.js`, `tests/unit/reserve-budget.test.js`. Review and retain its verified intent. No remote setting, PR post, merge, deployment, paid service, or credentials change.

## Approaches

- **Chosen:** Retain and narrow the existing standings function, move War Room fan-out and derived metrics into focused service/route modules with independent TTLs. Browser reads leaderboard first, then optional War Room resources. This follows `docs/upgrade-roadmap.md` PR 3/5 boundaries and isolates failure/rollback.
- Rejected: keep all War Room data in `meta.managerMetrics` and merely document it. Less code, but violates the chosen endpoint architecture and makes a picks outage affect leaderboard freshness/cache.
- Rejected: duplicate the existing 1,000-line function across routes. Fast to copy but multiplies request budget, stale-data and validation bugs.

## Interfaces and recovery

- `/api/standings`: normalized league, standings, new entries, freshness metadata and current event identity; no picks/squad/comparison derived data. Keep the existing envelope so clients can render basic standings.
- War Room: independently cached resources for current event context (live performance and fixtures), per-manager picks/transfers, and manager-history/career fields; return explicit unavailable/partial state with source timestamp. Aggregating these in the browser must not turn partial data into confirmed data.
- Cache key includes route and relevant entry/event identity. Never cache an incomplete result as a clean last-known-good result. Terminal errors are `no-store`; safe stale fallback is explicitly labeled.
- Tests mock `fetch`, Cache API, clocks, and browser requests. Run `npm run check`, browser shards with local Wrangler/Chromium, and review exact candidate diff. Run on Node 22 if available; otherwise report the Node 26 limitation.
- Rollback by disabling War Room UI fetches and removing its endpoints while retaining a working standings/history page. Do not change production until a separately authorized release.

## Non-goals

No new identity registry, authentication, live Cloudflare lookup or GitHub repo variable write, redesign, historical dataset rewrite, paid usage, push, merge, or deploy. PR review and CI results require independent requalification after implementation.
