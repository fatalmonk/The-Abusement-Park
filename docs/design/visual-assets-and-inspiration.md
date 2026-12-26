# Crystal Matchday asset register — 2026-12-09

The Motion points-board hero is rendered by `public/index.html` and `public/styles/crystal-reference.css`; Crystal assets contain local fonts and OFL licenses. Retained heritage gallery sources live under `public/assets/heritage-gallery/`.

The current hero requires no artwork or WebGL scene. The following Chronicle asset register preserves historical provenance; the restored Archive uses the eight authentic season scans and explicit placeholders for the ten unavailable scans.

The project is independent and not affiliated with the Premier League. Third-party football marks need owner review before production deployment.

## Chronicle visual assets and provenance

## Design direction

Current direction: Modern Football Heritage — one editorial system expressed as newspaper, annual yearbook, and matchday terminal. Use a warm paper/ink palette for Archive and the publication spread, restrained red accents, oversized editorial display typography, compact IBM Plex Mono data labels, disciplined print-like grids, historical football photography, and real season records. Keep Matchday and Archive as distinct functional modes; live standings remain a compact terminal and must not be replaced by decorative mock data.

## Bundled typefaces

All fonts are self-hosted; the site makes no runtime request to Google Fonts.

| Family | Local files | Intended role | Source / licence |
|---|---|---|---|
| Barlow Condensed | `public/fonts/barlow-condensed-{700,900}.woff2` | Oversized display headlines and section titles | [Google Fonts](https://github.com/google/fonts/tree/main/ofl/barlowcondensed), SIL OFL 1.1 |
| Newsreader | `public/fonts/newsreader-variable.woff2` | Editorial supporting typography | [Production Type / Google Fonts](https://github.com/productiontype/Newsreader), SIL OFL 1.1 |
| Inter | `public/fonts/inter-variable.woff2` | UI and body | [The Inter Project](https://github.com/rsms/inter), SIL OFL 1.1 |
| IBM Plex Mono | `public/fonts/ibm-plex-mono-{400,500,600}.woff2` | Scores, metadata and labels | [IBM Plex](https://github.com/IBM/plex), SIL OFL 1.1 |

The exact OFL text is bundled under `public/fonts/licenses/`. Font binaries are unmodified Latin WOFF2 web subsets. Keep the corresponding licence files with the binaries if they are moved or repackaged.

## Bundled editorial photography

| Local asset | Photographer | Intended use | Source / licence |
|---|---|---|---|
| `public/images/chronicle-player-field.webp` | Salah Regouane | Lead player portrait on the publication cover | [Unsplash photo](https://unsplash.com/photos/a-soccer-player-in-a-jersey-on-a-field-S_qssYPcDPw), Unsplash License; published May 24, 2025 |
| `public/images/chronicle-match-action.webp` | Md Mahdi | Editorial action photograph in the open-spread panel | [Unsplash photo](https://unsplash.com/photos/person-in-white-and-red-soccer-jersey-kicking-soccer-ball-lQpFRPrepQ8), Unsplash License; published December 2, 2020 |
| `public/images/chronicle-vintage-ball.webp` | Bernd Dittrich | Legacy Archive identity asset, retained for reuse | [Unsplash photo](https://unsplash.com/photos/close-up-of-a-vintage-leather-soccer-ball-W5IZKe3bGgM), Unsplash License |

Images are locally optimized WebP derivatives. The Unsplash photo pages identify each source as free to use under the Unsplash License. Do not imply endorsement by the photographers, venues, clubs, or visible sponsors. Do not hotlink source images at runtime.

## Inspiration references

- [TYPENORM — Magazine / Editorial](https://typenorm.com/landings/styles/magazine): grid discipline, strong type hierarchy, deliberate image placement.
- [Terrace — Football creative direction archive](https://creativedirector.pplx.app/): football culture, kit/editorial art direction and restrained campaign imagery.
- [Dark Editorial reference](https://github.com/chrislemke/website_designs/blob/main/designs/Dark_Editorial.md): dark layered surfaces, high-contrast typography and photographic restraint.

## Implementation rules

- No hotlinked third-party images or fonts at runtime. Display typography and all three active Matchday/Archive photos are self-hosted.
- Keep images decorative unless they convey unique content; decorative CSS imagery must not be the only source of information.
- Preserve the 320px minimum viewport and verify both Matchday and Archive at 320px, 390px, tablet and desktop.
- Do not replace historic screenshots, league records, or FPL marks with generic stock imagery.
