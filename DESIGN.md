# The Abusement Park design system

## Direction

The Abusement Park combines two modes:

- **Crystal Matchday** is the live entry surface. It is calm, bright, and premium, with an editorial headline, local crystal-football artwork, champagne detail, and restrained violet light.
- **The Chronicle** is the historical mode. It is denser and archival, with season records, authentic screenshots, honours, and long-term league statistics.

The product should feel like a private football institution, not a generic sports dashboard. Decoration supports the hierarchy; scores, ranks, manager names, and data state remain the priority.

Design reference: [Crystal Matchday — reference fidelity](https://www.figma.com/design/FXLOUKZUsfga9i4S9kYaXQ/Crystal-Matchday-%E2%80%94-reference-fidelity?node-id=9-2).

## Palette

The canonical implementation tokens live in `public/styles/app.css`, `tokens.json`, and `tailwind.theme.json`.

- Ivory and paper surfaces carry the Crystal home and Archive reading surfaces.
- Obsidian and charcoal provide strong text and dense live-data contrast.
- Champagne marks premium detail, selected navigation, and non-critical emphasis.
- Violet and aqua appear as atmospheric light, not default action colors.
- Live, positive, negative, stale, degraded, and unavailable states use semantic tokens and explicit text or symbols.

Do not use medal colors for body text. Do not rely on hue alone for rank movement, freshness, errors, captaincy, or availability.

## Typography

- **Crystal Display:** Playfair Display, bundled locally, for the Crystal hero and selected editorial headings.
- **Crystal UI:** Inter, bundled locally, for navigation and interface text.
- **Chronicle editorial:** Newsreader, bundled locally.
- **Data:** IBM Plex Mono, bundled locally, for compact labels and numbers.

Keep paragraphs out of monospaced type. Use uppercase labels sparingly. Numeric hierarchy should come from size, weight, alignment, and tabular figures before color.

Font license files live beside the Crystal font assets and under `public/fonts/licenses/`.

## Layout

### Crystal Matchday

- The header overlaps the hero slightly but remains in normal document flow.
- The header is not sticky.
- The hero uses a two-column desktop composition and a stacked mobile composition.
- The artwork has a static responsive source. The WebGL scene is optional enhancement.
- Feature shortcuts sit below the hero and lead to real content.
- Live standings follow in the same document, so navigation never creates a disconnected visual demo.

### Live league

- Standings render before manager enrichment.
- Manager summaries remain compact; player scores expand within the manager row.
- Ownership and comparison are separate panels below the table.
- The pitch and comparison columns must fit without horizontal page scrolling from 320 pixels upward.
- Search, selection, and expansion must preserve focus.

### Archive

- Historical content uses authentic screenshots where available.
- Missing screenshots show a named unavailable state.
- Archive cards, honours, and statistics remain readable without live FPL access.
- The Chronicle anchor points to the historical record section.

## Navigation and scrolling

The product uses real links and view controls.

- Home activates Matchday.
- League targets `#live-widget-section`.
- Insights targets `#live-ownership`.
- Compare targets `#live-compare`.
- Archive activates the archive view.
- Chronicle activates Archive and targets `#chronicle`.

Ordinary same-page movement is smooth. The reduced-motion media query changes it to immediate movement and suppresses long transitions. View-changing deep links wait until the target view is visible. The URL history is updated without preserving stale hashes.

Do not add a scroll-jacking library, simulated inertia, autoplay camera motion, or a sticky header without a measured need.

## Components

- **Primary action:** dark surface, light text, clear focus state, minimum 40-pixel touch target.
- **Secondary action:** quiet light surface with visible border.
- **Mode controls:** use `aria-pressed`; active state must remain clear without color alone.
- **Standings row:** rank, movement, manager identity, team, gameweek, and total points in a stable reading order.
- **Player scores:** formation, player, points, captain/vice, and quieter bench treatment; expansion exposes `aria-expanded` and `aria-controls`.
- **Live provenance:** explicit fresh, stale, degraded, loading, partial, and unavailable copy.
- **Comparison:** aligned manager selectors, squad coverage, shared players, unique players, and archive rivalry where available.
- **Archive lightbox:** visible close control, keyboard navigation, focus return, and an unavailable state.
- **Footer:** AP identity, core navigation, independent-project statement, and external FPL link.

## Motion

Motion is brief and functional.

- Smooth scrolling supports orientation.
- Reduced-motion users receive immediate scrolling and near-zero transition duration.
- WebGL must never be required for content or navigation.
- No continuous decorative animation may interrupt standings or archive reading.

## Responsive and accessibility gates

Test at 320, 390, 768, and 1440 pixels; add 1024 when a layout change warrants it.

Verify:

- no page-level horizontal overflow;
- readable text and controls at zoom;
- visible keyboard focus;
- correct focus after view changes and live rerenders;
- minimum touch targets;
- reduced-motion behavior;
- useful loading, error, empty, stale, degraded, partial, and unavailable states;
- no serious or critical automated axe findings.

Automated checks are regression evidence, not a WCAG certificate.

## Asset rules

Use approved local source assets. Do not replace missing imagery with CSS drawings, text symbols, or invented archive screenshots. Keep image dimensions and responsive sources accurate.

The site is an independent fan project. Third-party football marks remain the property of their owners and require rights review before production publication.

## Change discipline

Inspect the rendered target before editing. Update tokens, docs, tests, and screenshots with intentional design changes. Do not regenerate baselines to hide a defect. Preserve data semantics and navigation while polishing the interface.
