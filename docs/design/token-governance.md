# Crystal token extension — 2026-12-09

The Crystal layer adds `--font-crystal-editorial`, `--font-crystal-ui`, and the `--cm-ref-*` semantic visual tokens to the root token layer. Component selectors may consume these tokens but must not declare replacement token values. The token audit enforces that boundary.

## Token governance and implementation acceptance contract (v4)

**Authority:** Normative companion to the League Chronicle visual system.
**Applies to:** Global styles, component styles, page styles, state selectors, inline styles and design-system-related SVG/CSS.
**Acceptance rule:** A component may consume semantic tokens only. A component alias is an explicitly registered exception in naming—not an exception to semantic indirection.

## 1. Token taxonomy

| Class | Examples | May components consume it? | Rule |
|---|---|---:|---|
| Palette primitive | `--ink`, `--paper`, `--brand`, `--brand-soft`, `--brass`, `--slate`, `--hairline` | No | Define identity values centrally; use them to construct semantic tokens. |
| Semantic token | `--danger-on-ink`, `--danger-on-light`, `--brand-on-ink`, `--live-on-light`, `--success-on-light`, `--border-control-dark`, `--focus-ring-light`, `--text-primary-dark` | Yes | Express intent and surface/state context; preferred component API. |
| Surface token | `--surface-archive`, `--surface-matchday-raised` | Yes | Explicitly names a surface role; use for backgrounds and surfaces. |
| Component alias | `--podium-champion-accent` (illustrative only; not pre-approved) | Only if registered | Must map to a semantic token and have a genuine component role. |
| Raw palette literal | `#B52B32`, `rgb(...)`, `hsl(...)` | No | Forbidden in component styling for design-system colors. |

## 2. Required architecture

Maintain one canonical token layer (`:root` plus explicit mode scopes). Keep primitive definitions and semantic mappings centralized. Component styles consume semantic tokens; they do not restate primitive values or create local palette systems.

```css
:root {
  /* Primitive identity layer */
  --ink: #171916;
  --paper: #F3F0E8;
  --vermilion: #B52B32;

  /* Semantic role + surface layer */
  --text-primary-light: var(--ink);
  --text-primary-dark: var(--paper);
  --brand-on-light: var(--vermilion);
  --danger-on-ink: #FBBF24;
}

/* Component layer: semantic tokens only */
.podium-card {
  color: var(--text-primary-dark);
  border-color: var(--border-control-dark);
}
```

The snippet is illustrative. Use the complete canonical token set in the approved visual system; do not copy an incomplete example as the token sheet.

## 3. Component alias policy

Component aliases must use the `--component-` prefix and be registered in the table below. An alias is allowed only when all conditions hold:

1. The name describes a durable component-specific role, not merely the component selector or a shortened color name.
2. No existing semantic token accurately expresses that role.
3. The alias maps to one existing semantic token (or a documented semantic composition), never directly to a primitive or literal color.
4. The alias is registered below before use.
5. The alias does not fork behavior by theme/surface in a way that bypasses semantic surface variants.

**Prohibited:** `--button-red: #B52B32`, `--card-ink: var(--ink)`, `--danger: #FBBF24`, or any alias whose only purpose is to hide a primitive/literal from a source scan.

**Potentially valid:** `--podium-champion-accent: var(--brass-text)` only if the champion accent is a real, stable component role, its contrast and surface behavior are verified, and it is registered. This is illustrative, not pre-approved.

### Alias register

No component aliases are approved by default. Add entries only after review.

| Alias | Component role | Maps to semantic token | Rationale | Consumers | Status |
|---|---|---|---|---|---|
| *(none)* | — | — | No component currently requires a distinct semantic role beyond the shared token set. | — | No aliases approved |

## 4. Static acceptance checks

Run automated checks locally and in CI. The implementation must provide a reproducible audit script that scans first-party component styling sources, including CSS and inline style sources where present.

| Check | Pass condition | Fail condition |
|---|---|---|
| Primitive-token usage | Primitive references occur only in token-definition declarations. | A component declaration consumes `--ink`, `--paper`, `--brand`, `--brass`, etc. directly. |
| Literal color usage | No unapproved design-system color literal in component styles. | Component declarations contain palette hex/RGB/HSL/OKLCH literals outside registered exceptions. |
| Semantic coverage | Color-bearing declarations resolve to semantic/surface tokens. | A color-bearing declaration uses an unregistered value or unresolved token. |
| Alias integrity | Every component alias exists in the register and maps to a semantic token. | Unregistered alias, primitive mapping, literal mapping or alias without rationale. |
| Dead/duplicate aliases | Alias is used and semantically distinct. | Unused alias or alias duplicates an existing semantic token. |
| Theme completeness | Required semantic roles resolve in Matchday and Archive contexts. | Missing, undefined or cross-surface-inappropriate mapping. |

### Scanner requirements

- Parse CSS rather than relying only on fragile text grep where practical.
- Enforce the 12 CSS px minimum for all declared font sizes, including font shorthand declarations.
- Include first-party CSS and inline styles; extend coverage when CSS modules, preprocessors or CSS-in-JS are introduced.
- Exclude token-definition declarations only through an explicit allowlist; do not blanket-exclude arbitrary component files.
- Recognize hex, `rgb()`, `rgba()`, `hsl()`, `hsla()`, `oklch()` and named color literals.
- Treat `currentColor` as acceptable when inherited from semantic text tokens.
- Emit file, line and selector for every violation.
- CI must fail on any unapproved violation; baseline suppression is not a pass.

The audit reports files scanned, declarations inspected, primitive references, raw literals, aliases found and violations.

## 5. Exception register

No exceptions are pre-approved. For each exception record: file/path, selector or component, exact declaration, reason, why semantic tokens are insufficient, contrast/effect evidence, scope, owner and review/expiry date. Vendor isolation and categorical data-visualization exceptions still require explicit registration.

## 6. Rendered acceptance checks

Verify computed styles and screenshots for Matchday Ink and Archive Paper surfaces; primary/secondary text; brand, live, success, danger and brass variants; controls; default, hover, active, selected, disabled, error, success and focus-visible states; dual-ring focus on both surfaces; charts, legends, badges, overlays, modal surfaces and share output; all responsive states and reduced-motion mode.

Measure rendered contrast. Do not rely solely on the token table when opacity, gradients, overlays, images or compositing alter effective color.

## 7. Release acceptance gates

The remote implementation is accepted only when all are evidenced:

- [ ] Canonical primitive and semantic token layer matches the approved visual system.
- [ ] Automated token audit runs locally and in CI with zero unapproved violations.
- [ ] Alias register is complete; no unregistered or primitive-mapped aliases remain.
- [ ] Matchday and Archive rendered styles conform to approved wireframes and surface rules.
- [ ] Typography roles, font licensing/fallback behavior and 12 CSS px minimum are verified.
- [ ] Contrast, control boundaries and dual-ring keyboard focus pass in rendered states.
- [ ] Responsive reflow, keyboard operation, accessible names, reduced motion and zoom/reflow tests pass.
- [ ] FPL endpoint contracts, War Room behavior, archive data and historical calculations remain correct.
- [ ] Existing tests pass; skips/failures are disclosed.
- [ ] Screenshot diffs are reviewed; baselines are not blindly refreshed.
- [ ] Evidence and exceptions are attached to the implementation review.

Any unchecked item means **not accepted**. Build success or passing unit tests cannot override a failed token or data-integrity gate.

## 8. Implementation baseline

Implementation branch: `design/league-chronicle-v4-20261206`.
Base: `main` at `a292c37ae592616456e5a09f9a39e1b5f95d9041`.
This branch is isolated from `main`. The branch must not be merged or deployed without separate approval.
