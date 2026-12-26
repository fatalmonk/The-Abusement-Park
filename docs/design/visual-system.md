# Crystal Matchday visual layer — 2026-12-09

Current Crystal Motion displays five chapters and uses the historical dataset for rivalry context; the standalone historical Archive and Chronicle are available at `/archive/`. The v4 section below documents the previous visual system.

- Playfair Display carries the Crystal hero.
- Inter carries Crystal navigation and controls.
- Newsreader and IBM Plex Mono remain available to the Chronicle and data surfaces.
- Ivory, obsidian, champagne, violet, and aqua are expressed through semantic tokens in `public/styles/app.css`.
- `crystal.css` contains the broad layout and component layer.
- `crystal-reference.css` contains the final reference-fidelity adjustments.
- The current hero is a text-first points board; no WebGL scene or hero artwork is loaded.
- Native scrolling and reduced-motion support remain design requirements; the masthead is in normal document flow below 768px and fixed at 768px and above.

## The League Chronicle — visual system v4

**Design authority:** The League Chronicle / Modern Football Heritage.

## Mode surfaces
- Matchday: shared Ivory publication canvas with an Ink live terminal; dense live data, freshness and projections.
- Archive: Paper canvas and White raised surfaces; editorial season history, winners and records.
- Both modes share masthead, typography roles, navigation, vermilion identity mark, grid and focus system.
- Matchday is the default. Archive is a separate mode, not a second page stacked beneath Matchday.

## Canonical color tokens
Palette primitives are declared only in `public/styles/app.css :root`. Components consume semantic tokens; see [token governance](token-governance.md).

| Role | Token |
|---|---|
| Matchday canvas / raised | `--surface-matchday` / `--surface-matchday-raised` |
| Archive canvas / raised | `--surface-archive` / `--surface-archive-raised` |
| Text | `--text-primary-dark`, `--text-secondary-dark`, `--text-primary-light`, `--text-secondary-light` |
| Brand | `--brand-on-ink`, `--brand-on-light` |
| Live | `--live-on-ink`, `--live-on-light` |
| Success | `--success-on-ink`, `--success-on-light` |
| Danger | `--danger-on-ink`, `--danger-on-light` |
| Historical brass text | `--brass-text` |
| Control boundaries | `--border-control-dark`, `--border-control-light` |
| Subtle dividers | `--border-subtle-dark`, `--border-subtle-light` |
| Dual-ring focus | `--focus-ring-dark`, `--focus-offset-dark`, `--focus-ring-light`, `--focus-offset-light` |

Decorative brass is not text-safe. Brand vermilion is not the danger semantic. Surface-specific status tokens are mandatory.

## Typography

Typography scale (desktop / mobile):

- Site masthead: Barlow Condensed 900, `clamp(32px, 4.2vw, 50px)`.
- Publication headline: Barlow Condensed 900, `clamp(42px, 7vw, 98px)`; up to 700px, `clamp(40px, 12vw, 60px)`.
- Archive hero: Barlow Condensed 900, `clamp(36px, 6vw, 64px)`; up to 640px, 40px.
- Matchday and Archive section titles use Barlow Condensed.
- `heading-3`: 18px / 18px — Inter component heading
- `body-lg`: 18px / 17px — Inter introduction
- `body`: 16px / 16px — Inter body copy
- `body-sm`: 14px / 14px — Inter supporting copy
- `label`: 12px / 12px — Inter labels
- `data-lg`: 24px / 20px — IBM Plex Mono primary score
- `data`: 14px / 13px — IBM Plex Mono table data
- `data-sm`: 12px / 12px — IBM Plex Mono metadata

- Barlow Condensed: the shared display face for masthead, publication headline, Archive hero, and section titles.
- Newsreader: the Matchday editorial lead, supporting editorial copy and the annual cover monogram.
- Inter: body, navigation, manager/team names, controls and descriptions.
- IBM Plex Mono: numeric data only.
- Fallbacks: Impact/Arial Narrow for display; Georgia/Times for editorial copy; system UI and monospace for their roles.
- No network font request is required. Use local fonts only after version, license, source and attribution are verified.
- No content may render below **12 CSS px**. Numeric values use tabular and lining figures.

## Layout
- Max content width: 1,180px.
- Gutters: 32px desktop, 24px tablet, 16px mobile.
- Grid: 12 desktop, 8 tablet, 4 mobile.
- Spacing scale: 4, 8, 12, 16, 24, 32, 48, 64px.
- Breakpoints: 640px and 900px; 1,200px is the wide-layout cap.

## Interaction and motion
- Controls use surface-appropriate control-border tokens, never hairlines alone.
- Focus-visible uses a dual ring on both surfaces.
- Status is conveyed with text/icon/shape as well as color.
- Respect `prefers-reduced-motion`; no ambient loops, parallax or continuous score animation.
- Mobile Matchday rows reflow, Archive plates, the podium and awards stack in one column up to 640px, and comparisons stack. Known missing scans use labeled placeholders; no substitute records are fabricated.
