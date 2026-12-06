# League Chronicle v4 — implementation acceptance

**Source authority:** Supplied League Chronicle design pack v4.
**Implementation branch:** `design/league-chronicle-v4-20261206`.
**Base commit:** `a292c37ae592616456e5a09f9a39e1b5f95d9041`.
**Acceptance evidence commit:** `70050344be3509161934539d16e4606335ed5eb8`.

This document records the acceptance status of the remote implementation. The v4 pack remains authoritative if a detail is not repeated here.

## 1. Shared identity and modes

- [x] Shared masthead: “The Abusement Park — The League Chronicle”.
- [x] Matchday is the default mode.
- [x] Archive is a separate mode, not a second long page below Matchday.
- [x] Mode navigation updates accessible pressed state and supports a URL query parameter.
- [x] Matchday uses Ink / raised Ink semantic surfaces.
- [x] Archive uses Paper / White semantic surfaces.
- [x] Season count and coverage range are derived from the archive dataset; no hardcoded current-season label.

## 2. Matchday behavior

- [x] Render standings as soon as the standings payload is valid; optional manager enrichment updates the existing view asynchronously.
- [x] Default to five managers; provide Show all with the loaded count.
- [x] Search the complete loaded manager list, not only the initial five.
- [x] Preserve search, expansion and squad-toggle state when enrichment updates the rows.
- [x] Display rank movement and month, gameweek and season metrics.
- [x] Expose a retry action when live standings cannot be loaded.
- [x] Distinguish current, stale and degraded standings with text, not color alone.
- [x] Display captaincy distribution with a textual count/percentage legend.
- [x] Manager comparison reports squad coverage and freshness; withhold exclusive/shared conclusions if either squad is unavailable.
- [x] Show exclusive picks before collapsed shared picks.
- [x] Keep archive rivalry limited to documented season winner/runner-up records.

## 3. Archive behavior

- [x] Historical filters and standings remain available in Archive mode.
- [x] Archive headline and date range derive from the historical dataset.
- [x] Podium cards include the winning-season sequence for each manager.
- [x] Season history remains navigable through the existing modal/lightbox.
- [x] Historical awards and manager records remain data-derived.
- [x] Mobile history reflows into a vertical list.

## 4. Design-system governance

- [x] Canonical palette primitives and semantic tokens are centralized in `public/styles/app.css`.
- [x] Components consume semantic/surface tokens rather than palette primitives.
- [x] No component aliases are currently approved or defined.
- [x] Token audit runs as part of `npm run check` and CI.
- [x] Audit covers first-party CSS and inline style assignments in first-party scripts.
- [x] Audit enforces required semantic tokens and the 12 CSS px minimum.
- [x] Audit result: 6 files scanned, 812 declarations inspected, 23 required semantic tokens, 68 defined tokens, zero primitive references, zero raw literals, zero aliases, zero undersized text and zero violations.
- [x] No Google Fonts network dependency.
- [x] Reduced-motion preference is respected.
- [x] Surface-specific control borders and dual-ring focus tokens are implemented.

## 5. Responsive and browser evidence

- [x] Browser regression passes at 320px, 390px, 768px and 1440px.
- [x] Linux screenshot baselines were reviewed and refreshed for the new Matchday design.
- [x] Existing Darwin screenshot baselines were preserved.
- [x] Automated axe gate reports no critical or serious violations.
- [x] Archive mode has browser assertions for visibility, mode state and hidden Matchday content.
- [x] Keyboard-accessible controls retain visible focus styling.

## 6. Data integrity and regression evidence

- [x] Existing FPL endpoints and response contracts were not changed.
- [x] War Room manager and event data paths remain in use.
- [x] Historical source data and historical calculations remain in place.
- [x] `npm run check`: 7 test files, 87 tests passed; coverage completed successfully.
- [x] Both Playwright CI shards passed on the acceptance commit.
- [x] No screenshot baseline was updated before reviewing the rendered Matchday layouts.

## 7. Outstanding human review

- [ ] **Font licensing and assets:** No local Newsreader, Inter or IBM Plex Mono assets were added because their exact local asset versions and licenses were not verified. The CSS uses the specified family roles with deterministic system fallbacks. Verify licenses and asset provenance before bundling local font files.
- [ ] **Full contrast worksheet:** Automated axe reports no critical/serious violations, but the design pack’s full 31-pair contrast worksheet has not been separately signed off across every rendered state, overlay and responsive mode.
- [ ] **Archive visual review:** Archive mode is covered by interaction assertions; a dedicated Archive screenshot baseline has not been established.

These are explicit review items, not silently treated as passed. The implementation is automated-test green, but final design sign-off requires resolving the outstanding human-review items.

## 8. Repository boundary

- Changes are committed only to the isolated design branch.
- `main` remains at `a292c37ae592616456e5a09f9a39e1b5f95d9041`.
- No merge, production deployment or release was performed.
