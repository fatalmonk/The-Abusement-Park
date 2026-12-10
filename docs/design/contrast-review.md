# Crystal contrast note — 2026-12-09

The existing 31-pair Chronicle review remains the baseline for live and archive semantics. Crystal Matchday adds ivory panels, obsidian text, champagne detail, and violet atmosphere. Controls and body copy continue to use the established semantic text and focus tokens; decorative light is not used as the only carrier of meaning. Final production review still requires rendered keyboard, zoom, and screen-reader testing.

## Chronicle v4 — rendered contrast review

**Source:** The League Chronicle design pack v4, `visual-system.md`, “Contrast audit” (31 foreground/background pairs).
**Implementation branch:** `design/league-chronicle-v4-20261206`.
**Method:** WCAG relative luminance, sRGB linearization and contrast ratio `(Llighter + 0.05) / (Ldarker + 0.05)`.
**Automated evidence:** Playwright test `all 31 v4 contrast pairs pass and rendered semantic roles are correct`. It attaches `chronicle-v4-31-pair-contrast-review.json` to the CI run.

## Thresholds

- Normal text: 4.5:1 minimum.
- Large text: 3:1 minimum.
- Non-text controls and focus indicators: 3:1 minimum.
- Each pair is checked against both the threshold and the source specification's documented ratio (±0.01 rounding tolerance).

## 31-pair results

| # | Foreground | Background | v4 ratio | Minimum | Result |
|---:|---|---|---:|---:|---|
| 1 | `#F3F0E8` | `#171916` | 15.53 | 4.5 | Pass |
| 2 | `#F3F0E8` | `#242923` | 13.02 | 4.5 | Pass |
| 3 | `#A9A99F` | `#171916` | 7.47 | 4.5 | Pass |
| 4 | `#A9A99F` | `#242923` | 6.26 | 4.5 | Pass |
| 5 | `#F28B82` | `#171916` | 7.41 | 4.5 | Pass |
| 6 | `#F28B82` | `#242923` | 6.21 | 4.5 | Pass |
| 7 | `#FBBF24` | `#171916` | 10.60 | 4.5 | Pass |
| 8 | `#FBBF24` | `#242923` | 8.88 | 4.5 | Pass |
| 9 | `#56B7C5` | `#171916` | 7.56 | 4.5 | Pass |
| 10 | `#56B7C5` | `#242923` | 6.34 | 4.5 | Pass |
| 11 | `#66D19E` | `#171916` | 9.42 | 4.5 | Pass |
| 12 | `#66D19E` | `#242923` | 7.89 | 4.5 | Pass |
| 13 | `#171916` | `#F3F0E8` | 15.53 | 4.5 | Pass |
| 14 | `#62665F` | `#F3F0E8` | 5.14 | 4.5 | Pass |
| 15 | `#62665F` | `#FFFFFF` | 5.86 | 4.5 | Pass |
| 16 | `#B52B32` | `#F3F0E8` | 5.49 | 4.5 | Pass |
| 17 | `#B52B32` | `#FFFFFF` | 6.26 | 4.5 | Pass |
| 18 | `#735A28` | `#F3F0E8` | 5.72 | 4.5 | Pass |
| 19 | `#735A28` | `#FFFFFF` | 6.52 | 4.5 | Pass |
| 20 | `#0F6674` | `#F3F0E8` | 5.81 | 4.5 | Pass |
| 21 | `#0F6674` | `#FFFFFF` | 6.62 | 4.5 | Pass |
| 22 | `#236B4F` | `#F3F0E8` | 5.61 | 4.5 | Pass |
| 23 | `#236B4F` | `#FFFFFF` | 6.39 | 4.5 | Pass |
| 24 | `#9A3412` | `#F3F0E8` | 6.42 | 4.5 | Pass |
| 25 | `#9A3412` | `#FFFFFF` | 7.31 | 4.5 | Pass |
| 26 | `#787C73` | `#F3F0E8` | 3.74 | 3.0 | Pass |
| 27 | `#787C73` | `#FFFFFF` | 4.26 | 3.0 | Pass |
| 28 | `#787D75` | `#171916` | 4.20 | 3.0 | Pass |
| 29 | `#787D75` | `#242923` | 3.52 | 3.0 | Pass |
| 30 | `#171916` | `#FFFFFF` | 17.69 | 3.0 | Pass |
| 31 | `#F3F0E8` | `#242923` | 13.02 | 3.0 | Pass |

## High-attention checks

| Rendered role | Expected computed color | Background | Contrast | Result |
|---|---|---|---:|---|
| Archive secondary text | `#62665F` | Paper `#F3F0E8` | 5.14:1 | Pass |
| Archive podium / honour text | `#735A28` | Paper `#F3F0E8` | 5.72:1 | Pass |
| Archive masthead title | `#171916` | Paper `#F3F0E8` | 15.53:1 | Pass |
| Archive masthead supporting text | `#62665F` | Paper `#F3F0E8` | 5.14:1 | Pass |
| Matchday negative movement | `#FBBF24` | Ink `#171916` | 10.60:1 | Pass |
| Matchday positive movement | `#66D19E` | Ink `#171916` | 9.42:1 | Pass |

**Brass rule:** Decorative brass `#B49A6A` is not used as text. The rendered podium medal and champion score use `--brass-text: #735A28`. The browser test resolves the Archive surface token and checks the rendered Archive text colors.

**Movement rule:** Down movement is not vermilion/red. `.trend-down` resolves to `--danger-on-ink: #FBBF24`; up movement resolves to `--success-on-ink: #66D19E`. The movement markup includes a directional SVG and an accessible “Rank declined/improved by N places” label. Negative/warning semantics are therefore distinct from brand vermilion.

## Scope limitation

The 31-pair table and representative rendered roles are automated. The browser gate does not prove every transient hover, disabled, overlay, screenshot-composited or image-backed state. Those still require visual inspection; Axe is complementary and is not a color-contrast substitute.
