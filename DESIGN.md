---
version: 5.0
name: The Abusement Park — Chronicle
description: Unified football editorial design system for live FPL Matchday operations and the 18-season Historical Archive.
colors:
  ink: "#171916"
  ink-raised: "#242923"
  paper: "#F3F0E8"
  white: "#FFFFFF"
  brand: "#B52B32"
  brand-soft: "#F28B82"
  brass: "#B49A6A"
  brass-text: "#735A28"
  text-secondary-light: "#62665F"
  text-secondary-dark: "#A9A99F"
  live-on-ink: "#56B7C5"
  live-on-light: "#0F6674"
  success-on-ink: "#66D19E"
  success-on-light: "#236B4F"
  danger-on-ink: "#FBBF24"
  danger-on-light: "#9A3412"
  hairline: "#D8D4C9"
  hairline-dark: "#343A33"
  border-control-light: "#787C73"
  border-control-dark: "#787D75"
typography:
  display-xl:
    fontFamily: Playfair Display
    fontSize: 3.5rem
    fontWeight: 600
    lineHeight: 0.96
    letterSpacing: "-0.045em"
  display-md:
    fontFamily: Playfair Display
    fontSize: 2.5rem
    fontWeight: 600
    lineHeight: 1.02
    letterSpacing: "-0.03em"
  body-md:
    fontFamily: Inter
    fontSize: 1rem
    fontWeight: 400
    lineHeight: 1.5
  body-semibold:
    fontFamily: Inter
    fontSize: 1rem
    fontWeight: 600
    lineHeight: 1.4
  label-mono:
    fontFamily: IBM Plex Mono
    fontSize: 0.75rem
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "0.08em"
rounded:
  sm: 4px
  md: 6px
  lg: 8px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
---

# The Abusement Park Design System

## Unified Chronicle Revision

The Abusement Park unifies its live Matchday scoreboard (`/`) and permanent Historical Archive (`/archive/`) under a single **Chronicle** football editorial design system.

- **Single token contract**: All palette primitives and semantic tokens live exclusively in `public/styles/app.css`.
- **Route-scoped stylesheets**: Shared base rules live in `public/styles/app.css`; route-specific presentation lives in `public/styles/matchday.css` and `public/styles/archive.css`.
- **Two complementary modes**:
  - **Operate (`/`)**: Live matchday scoreboard alternating between Chronicle ink (`#171916`) hero/player-card chapters and warm almanac paper (`#F3F0E8`) standings/intelligence chapters.
  - **Read (`/archive/`)**: Almanac record on warm paper (`#F3F0E8`) with white hairline tables (`#FFFFFF`), crimson editorial rules (`#B52B32`), and brass championship accents (`#735A28`).

## Color Tokens and Contrast

All component styles consume semantic tokens rather than raw color literals or primitive variables. `scripts/audit-design-tokens.mjs` enforces zero raw color literals (including inside `filter`), zero primitive token usage outside `:root`, and minimum `12px` typography across CSS, JS, `public/index.html`, and `public/archive/index.html`.

| Semantic Token | Value | Role |
| --- | --- | --- |
| `--surface-matchday` | `#171916` | Dark Matchday canvas |
| `--surface-matchday-raised` | `#242923` | Raised dark cards and controls |
| `--surface-archive` | `#F3F0E8` | Warm almanac paper canvas |
| `--surface-archive-raised` | `#FFFFFF` | Hairline tables and raised light panels |
| `--text-primary-dark` | `#F3F0E8` | Primary ink on dark surfaces (15.53:1) |
| `--text-secondary-dark` | `#A9A99F` | Secondary metadata on dark surfaces (7.47:1) |
| `--text-primary-light` | `#171916` | Primary ink on light surfaces (15.53:1) |
| `--text-secondary-light` | `#62665F` | Secondary metadata on light surfaces (5.14:1) |
| `--brand-on-light` | `#B52B32` | Crimson editorial accent on light surfaces (5.49:1) |
| `--brand-on-ink` | `#F28B82` | Soft crimson accent on dark surfaces (7.41:1) |
| `--brass-text` | `#735A28` | Championship brass on light surfaces (5.72:1) |
| `--brass-on-ink` | `#B49A6A` | Championship brass on dark surfaces |
| `--success-on-light` / `--success-on-ink` | `#236B4F` / `#66D19E` | Positive rank movement |
| `--danger-on-light` / `--danger-on-ink` | `#9A3412` / `#FBBF24` | Negative rank movement and projection alerts |

## Typography

Three local variable/weight fonts serve the entire site with no duplicate families:

- **Editorial serif (`--font-editorial`)**: `Playfair Display` for display titles, section headings, and player card names (`text-wrap: balance`).
- **Interface sans (`--font-ui`)**: `Inter` for manager names, table copy, and readable body text.
- **Tabular data mono (`--font-data`)**: `IBM Plex Mono` (`font-variant-numeric: tabular-nums lining-nums`) for ranks, points, gameweeks, deadlines, and section kickers.

## Accessibility and Motion

- Both `/` and `/archive/` provide focus-visible skip links (`#matchday-view` and `#archive-view`) and scoped `color-scheme` declarations matching dark and light chapters.
- Animations are scoped inside `@media (prefers-reduced-motion: no-preference)` and disabled cleanly under `prefers-reduced-motion: reduce` without global `!important` resets.
- Interactive controls target a minimum `44px` hit height and preserve visible high-contrast `:focus-visible` rings on both dark and light surfaces.
