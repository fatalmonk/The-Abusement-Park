# The Abusement Park — Product Overview

## Purpose

The Abusement Park is the live Fantasy Premier League (FPL) matchday scoreboard and permanent historical archive for a private mini-league founded in the 2008/09 season (FPL League ID `113546`).

## Core Surfaces

1. **Matchday (`/`)**: Real-time gameweek scoreboard, live league standings with expandable inline manager squads, player score cards, head-to-head manager comparison, and league ownership insights powered by Cloudflare Pages Functions (`/api/standings`, `/api/war-room/event`, `/api/war-room/manager/:entry`).
2. **Historical Archive (`/archive/`)**: Permanent 18-season almanac featuring all-time / last-5 / last-10 title filters, the championship podium (with on-demand image download), the Roll of Honour with authentic final-table scans and documented pre-scan placeholders, Wall of Shame awards, and the full champions ledger.

## Design and Engineering Principles

- **Data over decoration**: FPL standings, points, captaincy, and historical records take visual priority over ornamental effects.
- **Resilience and honesty**: Degraded or stale upstream FPL responses are surfaced transparently; missing historical screenshots use explicit unavailable states rather than fabricated imagery.
- **Zero-framework static architecture**: Native HTML, CSS, and ES modules backed by bounded Cloudflare Pages Functions with deterministic local E2E and unit test gates.
- **Accessibility and performance**: Semantic landmarks, keyboard navigation, scoped reduced motion, WCAG AA contrast tokens, and lean initial asset budgets.
