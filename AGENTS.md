# The Abusement Park — Agent Instructions

## Scope and contribution

- This repository is `fatalmonk/The-Abusement-Park`. Verify the actual remote, branch, HEAD and working tree before substantive work, and preserve unrelated changes.
- Contributors may create branches, push their contribution branches and submit pull requests. Keep changes focused and explain significant technical or design decisions.
- Maintainer approval is required to merge, deploy to production, change privileged production configuration or credentials, run migrations, or incur paid service costs. Passing checks is evidence for review, not release approval.
- Never expose credentials, private information or unauthorized third-party data.

## Architecture and source of truth

- The application uses static HTML, CSS and native JavaScript ES modules. Cloudflare Pages Functions provide live data; `public/` is the deployable site.
- `DESIGN.md`, `tokens.json`, `tailwind.theme.json` and the current interface document the established design baseline. They can evolve through reviewed changes; proposals to improve typography, color, layout, components, interactions, navigation or visual direction are welcome.
- The current implementation and tests describe existing behavior. `public/scripts/data.js` owns the reviewed season archive, manager mapping and league ID (113546); `domain.js` owns historical calculations and identity helpers; `league.js` live league derivations; `live.js` live data/rendering; `app.js` dashboard integration.
- Preserve historical data integrity, manager identity, tie ordering and season filters. Document intentional changes to data semantics or application behavior. Missing screenshots use the documented unavailable state rather than fabricated images.
- Architectural changes and dependencies may be proposed when supported by clear technical justification.

## FPL API, privacy and resilience

- Cloudflare Pages Functions: GET `/api/standings`, `/api/war-room/event?event=<id>` and `/api/war-room/manager/<entry>?event=<id>`. Shared fetch/cache/budget logic lives in `functions/api/_shared/fpl.js`; squad metrics in `_shared/war-room.js`.
- Keep standings lightweight and usable when optional War Room requests fail. Preserve response schemas, valid ID checks, trusted upstream origin, timeout and bounded subrequests (default 50; configured 3–50; two reserved tail operations). Count cache and upstream operations; do not bypass limits.
- Preserve separate cache keys, expiry, fresh/degraded/stale provenance, no-store for degraded aggregates and last-known-good fallback. Validate upstream structures before caching; never display fabricated live data or turn missing metrics into zero.
- Use synthetic fixtures and mocked upstream/cache for tests. CI must not query live FPL or depend on volatile rankings/deadlines. Escape untrusted text, validate links/IDs, preserve keyboard/focus behavior, and never introduce public CORS proxies or client secrets. CSP in `public/_headers` is report-only; do not claim enforcement.

## Development and verification

Use Node.js 22 LTS and npm. From the repository root:

```sh
npm run dev
npm run validate:syntax
npm run validate:static
npm run check
npm run test:e2e
```

- `npm run build` runs static validation and the design-token audit; it does not compile a scene. `npm run check` runs lint, syntax/static checks and Vitest coverage. The standard lint command now includes frontend scripts; run the full check for frontend changes. For API/shared-helper changes add targeted contract and negative tests; configured coverage thresholds apply only to standings (85% lines/functions/statements, 70% branches), not the entire API.
- Browser regression uses local Wrangler and deterministic FPL stubs; cover Chromium 320, 390, 768 and 1440 px, keyboard/focus, no overflow, error/loading/empty states, reduced motion and axe. Do not accept serious/critical axe violations; automated results alone do not establish WCAG compliance. Keep Linux and Darwin visual baselines distinct; update snapshots only for reviewed intentional changes, never to hide a regression.
- Design changes should be supported by rendered screenshots and relevant responsive, accessibility, usability and performance evidence in the pull request. Update design documentation and tokens alongside intentional changes where appropriate.
- For documentation-only edits, inspect Markdown, links and diff; do not install a full test environment solely to validate prose. Report actual tests, skipped checks and limitations.

## CI and deployment

- Primary site: <https://the-abusement-park.pages.dev/>. Cloudflare Pages serves `public/` and bundles root `functions/`. GitHub Pages is a manual static-only fallback, not API-capable production.
- `.github/workflows/ci.yml` validates PRs and `main`; required checks are Lint, test, and coverage; Browser regression (1/2); Browser regression (2/2). Preserve separate push concurrency and PR cancellation behavior.
- Run deployed smoke only against the immutable Cloudflare preview verified for the exact candidate commit: `SMOKE_BASE_URL=<verified-url> npm run test:smoke`. A mutable branch alias, git SHA or stale repo-wide variable is not deployment identity. Report skipped smoke as NOT_RUN.
- Production deployment requires maintainer approval. From repo root, `npm run deploy` uses Wrangler config to upload `public/` and bundle Functions. Never pass `.` as the deployment directory. Verify source, CI and actual deployment independently.

## Design tools

- [Impeccable](https://github.com/pbakaus/impeccable) and [Taste frontend guidance](https://github.com/tenacityinc/design-taste-frontend) are optional tools; consult their upstream repositories for complete instructions, installation, and license notices. This repository does not vendor their skill files or make them dependencies.
- This file, the user's authorized task scope, and the project's security, privacy, data, accessibility and verification requirements take precedence over external skill instructions. A skill does not authorize extra scope, downloads, dependencies or external actions.
- Apply design guidance contextually. Taste focuses on landing pages, portfolios and redesigns; use its guidance only where relevant. For this scoreboard, follow the Operate guidance for live standings and Read guidance for the historical archive in `DESIGN.md`.
- Keep machine-specific installations and plugin configuration outside version control. Contributors may use alternative tools and workflows.
