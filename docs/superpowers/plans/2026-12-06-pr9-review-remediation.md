# PR #9 Review Remediation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Separate live War Room data from reliable standings, repair PR #9's correctness/accessibility/quality regressions, and produce repeatable local merge-qualification evidence.

**Architecture:** Preserve the standings envelope while removing its War Room fan-out; share bounded FPL fetch/normalization helpers with independent resource routes. Browser fetches standings first and treats separately cached manager/event resources as optional, preserving usable leaderboard during partial outage.

**Tech Stack:** JavaScript ES modules, Cloudflare Pages Functions and Cache API, Vitest 5, Playwright/Chromium, ESLint, Markdownlint.

**Spec:** `docs/superpowers/specs/2026-12-06-pr9-review-remediation-design.md`

## Global Constraints

- No remote repo settings, push, merge, deployment, paid inference, live FPL calls in CI, or credential writes.
- Protect the four pre-existing dirty source files; tests must use deterministic mock FPL responses.
- Node `>=22 <23` is the project runtime; report if only local Node 26 is available.
- Keep existing `/api/standings` league/standings/new_entries envelope, with explicit fresh/stale/degraded/fetchedAt metadata and last-known-good only for complete data.
- Repository-wide `SMOKE_BASE_URL` must remain unset unless CI resolves and verifies a deployment for its own commit.

## Review Focus

- HTTP 200 `{}` bootstrap: standings remains usable but cannot claim fresh optional event data or cache an aggregate as clean (Task 1).
- One manager history/picks failure: other entries render, missing fields remain unknown, and no clean aggregate/LKG cache write occurs (Tasks 1–3).
- Event changes between independent requests: stale picks/fixtures never appear as current event data (Tasks 2–3).
- Browser receives an unavailable War Room endpoint: leaderboard remains visible with unavailable optional data, not a fake GW zero (Task 3).
- Bench Boost active slot 12–15: counted as playing while projection-subs remain separately marked (Task 4).

---

### Task 1: Standings-only contract and trustworthy cache admission

**Files:**
- Modify: `functions/api/standings.js`
- Create: `functions/api/_shared/fpl.js` (bounded fetch, cache, validation helpers moved from standings)
- Modify: `tests/api/standings.test.js`
- Keep: `tests/unit/reserve-budget.test.js` testing the real exported budget guard.

**Interfaces:**
- Produces: `GET /api/standings` with `league`, `standings.results`, `new_entries.results`, `meta.{leagueId,fetchedAt,freshness,stale,degraded,currentEvent,nextDeadline}`; no `managerMetrics`. Existing exported `reserve(stats,{tail})` remains tested.
- Produces shared `createRequestState(env)`, `fetchFplJson(url, state)`, `readCachedJson(cache,key,state)`, `writeCachedJson(cache,key,value,ttl,state)`, `fplUrl(env,path)` for Task 2; only move helpers after baseline behavior is pinned.

- [ ] **Step 1: Write failing contract tests** proving the response omits `meta.managerMetrics`, a malformed bootstrap `{}` sets degraded metadata and does not cache aggregate/LKG, and history/picks failures cannot block fresh basic standings (no manager calls). Preserve existing standings row, cache hit, stale, invalid-shape, timeout and method assertions by adjusting only War Room-specific expectations.
- [ ] **Step 2: Run** `npx vitest run tests/api/standings.test.js` and observe contract failures (not import/setup errors).
- [ ] **Step 3: Extract shared fetch/cache helpers; change `buildPayload` to standings/bootstrap only and `onRequestGet` admission to `!degraded && !incomplete`; validate `bootstrap.events`, `bootstrap.elements`, `bootstrap.teams` shape before accepting it. Require `no-store` for degraded output; stale read remains explicitly labeled.**
- [ ] **Step 4: Run** `npx vitest run tests/api/standings.test.js tests/unit/reserve-budget.test.js` then `npm run check`; expect green coverage thresholds. Keep baseline API tests meaningful rather than deleting cases without relocating them to Task 2.
- [ ] **Step 5: Review diff and commit only this task's known paths** if doing so does not overwrite or absorb unrelated dirty work.

### Task 2: Independent War Room resources

**Files:**
- Create: `functions/api/war-room/event.js` (event live/fixtures)
- Create: `functions/api/war-room/manager/[[entry]].js` or route structure compatible with Pages' path parameters, with safe positive-integer entry IDs
- Create: `functions/api/_shared/war-room.js` (existing metric/formation/fixture/picks/history functions moved, not copied, from standings)
- Create: `tests/api/war-room.test.js`
- Modify: `tests/api/standings.test.js` to relocate legacy manager metrics tests to new route contracts.

**Interfaces:**
- Consumes: Task 1's bounded shared FPL/cache helpers and `meta.currentEvent`.
- Produces: `GET /api/war-room/event?event=<positive integer>` with live player/fixture state; `GET /api/war-room/manager/<entry>?event=<positive integer>` with `entry`, `event`, `metrics`, `meta.{freshness,degraded,fetchedAt,partialFailures}`. Manager metrics retain existing `month`, `gameweek`, `gameweekGross`, `hitCost`, `chip`, `captain`, `vice`, `yetToPlay`, `picksKnown`, `season`, `squad`, career fields; event and manager cache keys are event-specific. Non-GET returns 405; invalid IDs 400; upstream failure no-store/unavailable. Prefer one bounded request per manager over league-wide fan-out.

- [ ] **Step 1: Write failing tests** for event/manager GET, event-scoped cache HIT/MISS/expiry, invalid ID, non-GET, timeout, malformed upstream, partial history/picks, and stale-versus-current event identity; assert no more than configured subrequest budget and manager concurrency.
- [ ] **Step 2: Run** `npx vitest run tests/api/war-room.test.js` and observe expected missing-route/contract failures.
- [ ] **Step 3: Move existing derivation code into shared War Room module, expose focused routes and independently cached TTLs (live 60s, fixtures 60s, picks 120s, history 600s); normalize all upstream data before caching; do not store degraded aggregates as fresh.**
- [ ] **Step 4: Run** `npx vitest run tests/api/war-room.test.js tests/api/standings.test.js` and `npm run check`; expect green.
- [ ] **Step 5: Review diff and commit only Task 2's known paths.**

### Task 3: Browser migration and data provenance

**Files:**
- Modify: `public/scripts/live.js`
- Modify: `tests/dom/dashboard.test.js`
- Modify: `tests/e2e/smoke.spec.js`
- Modify: `tests/helpers/load-historical-app.js` only if the VM helper needs a new imported module.

**Interfaces:**
- Consumes: Task 1's `meta.currentEvent`, Task 2's event and per-manager routes. Produces existing leaderboard, squad/ownership/compare UI with unknown instead of `0` when event data is unavailable; official score and projection must have distinct labels.

- [ ] **Step 1: Write failing DOM and browser tests**: browser requests new endpoints, standings survives War Room failure; event mismatch discards old metrics; official GW zero does not suppress confirmed live points into false "GW 0"; incomplete optional metrics remain unknown; stale/projection labels distinguish sources.
- [ ] **Step 2: Run** `npx vitest run tests/dom/dashboard.test.js` and focused `npx playwright test tests/e2e/smoke.spec.js --project=desktop -g '<new test name>'`; confirm failures are behavioral.
- [ ] **Step 3: Fetch standings first, then event/manager data by validated entry/current-event; render optional data progressively without replacing standings on failure. Adjust deterministic mocks and comparison/ownership to use the new metrics.**
- [ ] **Step 4: Run** `npm run check` and `npm run test:e2e -- --project=desktop`; inspect failures rather than replacing snapshots blindly.
- [ ] **Step 5: Review diff and commit only Task 3's paths.**

### Task 4: Bench Boost and accessible live-list controls

**Files:**
- Modify: `public/scripts/league.js`
- Modify: `public/scripts/live.js`
- Modify: `tests/unit/league-live.test.js`
- Modify: `tests/dom/dashboard.test.js`
- Modify: `tests/e2e/smoke.spec.js`

**Interfaces:**
- Produces: `isBenched(player,chip)` shared by ownership and comparison; Bench Boost active players count as playing even in slots 12–15, while projected-out remains inactive. List toggle retains keyboard focus after expand/collapse.

- [ ] **Step 1: Write failing unit/DOM/browser tests** for Bench Boost slot 12 ownership/comparison and list-toggle focus after Enter in both directions.
- [ ] **Step 2: Run** `npx vitest run tests/unit/league-live.test.js tests/dom/dashboard.test.js` and focused desktop Playwright; expect the specific wrong classification and focus failures.
- [ ] **Step 3: Use one chip-aware classification and focus the replacement list toggle after rerender only when activation had focus.**
- [ ] **Step 4: Run** `npm run check` and focused Playwright; expect green.
- [ ] **Step 5: Review diff and commit only Task 4's paths.**

### Task 5: Lint, contract documentation, CI/browser qualification

**Files:**
- Modify: `package.json` (`lint` includes `public/scripts`)
- Modify: browser JS flagged by the now-expanded lint scope, if needed
- Modify: `docs/testing-baseline.md`, `README.md`, `.github/workflows/ci.yml` (preserve earlier dirty changes)
- Modify: `tests/e2e/smoke.spec.js-snapshots/*-linux.png` only after confirmed intentional screenshot differences against Linux Chromium.

**Interfaces:**
- Produces: reproducible `npm run check` and two browser shards; documented source/formula/fallback for every derived metric; no static shared `SMOKE_BASE_URL` misrepresented as commit-specific.

- [ ] **Step 1: Confirm red baseline** `npx eslint public/scripts` and browser shards; write regression tests for any repaired browser lint issues where behavior changes.
- [ ] **Step 2: Change lint target, fix reported source lint errors, and document current-event/month/season/gross/net/yet-to-play formulas plus route failure/caching contract. Keep provider and deployment settings untouched.**
- [ ] **Step 3: Run** `npm run check`, `CI=1 npm run test:e2e -- --shard=1/2`, `CI=1 npm run test:e2e -- --shard=2/2`; inspect Linux image differences in a Linux browser before any baseline update. If Linux is unavailable, mark browser shard gate unverified rather than inventing green evidence.
- [ ] **Step 4: Review diff and commit only Task 5's paths. Summarize deferred unrelated action-version warnings and PR size; do not assert GitHub CI green without authenticated readback.**

## Final gate

- Re-run coverage, full E2E, lint on Node 22 where possible; compare changed paths with this plan. Obtain an independent review of the complete candidate, including prior PR #9 review blockers and earlier dirty-file provenance.
- Record exact pass/fail, unverified GitHub status, remaining blockers and rollback path in Project-Memory journal; make a narrow local journal commit. Do not merge or deploy.
