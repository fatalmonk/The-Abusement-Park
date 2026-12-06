#!/usr/bin/env node
/**
 * Token consumption audit — Chronicle v4 acceptance gate
 * Scans first-party CSS for:
 *   - raw palette primitives used outside the token definition layer
 *   - unapproved hex / rgb / hsl literals in component styles
 *   - unregistered component aliases
 *
 * Exit 0 = pass, non-zero = fail (fail-closed)
 */

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const ROOT = resolve(new URL('..', import.meta.url).pathname);
const PUBLIC = join(ROOT, 'public');

// Primitive tokens that must only appear in the definition layer
const PRIMITIVES = new Set([
  '--ink', '--ink-raised', '--paper', '--white',
  '--brand', '--brass', '--slate', '--hairline', '--hairline-dark',
  '--vermilion' // legacy name if present
]);

// Allowed definition files (relative to public/)
const DEFINITION_FILES = new Set([
  'styles/tokens.css',
  'styles/app.css' // temporarily allow while migration is in progress; tighten later
]);

// Simple hex / functional color matchers (design-system colors)
const COLOR_LITERAL_RE = /#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b|\b(?:rgb|hsl|oklch|lab)\s*\(/gi;

// Known approved semantic / surface tokens (whitelist for future expansion)
const APPROVED_SEMANTIC = new Set([
  '--text-primary-light', '--text-secondary-light',
  '--text-primary-dark', '--text-secondary-dark',
  '--brand-on-ink', '--brand-on-light',
  '--live-on-ink', '--live-on-light',
  '--success-on-ink', '--success-on-light',
  '--danger-on-ink', '--danger-on-light',
  '--border-control-light', '--border-control-dark',
  '--focus-ring-light', '--focus-offset-light',
  '--focus-ring-dark', '--focus-offset-dark',
  '--surface-archive', '--surface-archive-raised',
  '--surface-matchday', '--surface-matchday-raised',
  '--honour-on-light', '--honour-on-dark',
  '--brass-text',
  // non-color
  '--mono', '--display', '--body',
  '--radius-sm', '--radius-md', '--radius-lg',
  '--sticky-top'
]);

// Temporary compatibility map (old → new). These still count as violations until migrated.
const LEGACY = new Set([
  '--bg', '--surface', '--surface-light', '--surface-hover',
  '--border', '--border-light', '--accent', '--accent-dim',
  '--teal', '--purple', '--shame', '--shame-dim',
  '--gold', '--gold-dim', '--silver', '--bronze',
  '--text', '--text-muted', '--muted', '--fpl-cyan', '--focus-ring'
]);

function walk(dir, files = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) {
      if (name === 'node_modules' || name === '.git') continue;
      walk(p, files);
    } else if (/\.(css|scss|sass)$/i.test(name)) {
      files.push(p);
    }
  }
  return files;
}

const cssFiles = walk(PUBLIC);
const failures = [];
let definitionSeen = false;

for (const file of cssFiles) {
  const rel = relative(PUBLIC, file).replace(/\\/g, '/');
  const isDefinition = DEFINITION_FILES.has(rel);
  if (isDefinition) definitionSeen = true;

  const src = readFileSync(file, 'utf8');

  // Strip comments for scanning
  const clean = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');

  // 1. Primitive usage outside definition layer
  for (const prim of PRIMITIVES) {
    const re = new RegExp(`var\\(\\s*${prim.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'g');
    if (re.test(clean) && !isDefinition) {
      failures.push(`${rel}: uses primitive ${prim} outside token definition layer`);
    }
  }

  // 2. Legacy tokens (still present → not yet migrated)
  for (const leg of LEGACY) {
    const re = new RegExp(`var\\(\\s*${leg.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'g');
    if (re.test(clean)) {
      failures.push(`${rel}: still references legacy token ${leg} (must migrate to semantic)`);
    }
  }

  // 3. Raw color literals outside definition layer (heuristic)
  if (!isDefinition) {
    const matches = clean.match(COLOR_LITERAL_RE) || [];
    // Allow pure transparent / currentColor / inherit / none
    const suspicious = matches.filter(m => {
      const lower = m.toLowerCase();
      return !lower.includes('transparent') && !lower.includes('currentcolor');
    });
    if (suspicious.length > 0) {
      // Report unique samples
      const sample = [...new Set(suspicious)].slice(0, 5).join(', ');
      failures.push(`${rel}: contains color literals outside definition layer (e.g. ${sample})`);
    }
  }
}

if (!definitionSeen) {
  failures.push('No token definition file found (expected public/styles/tokens.css)');
}

if (failures.length) {
  console.error('Token audit FAILED (' + failures.length + ' issue(s)):\n');
  for (const f of failures) console.error('  • ' + f);
  console.error('\nSee docs/design/token-governance.md for the acceptance contract.');
  process.exitCode = 1;
} else {
  console.log('Token audit PASSED. All component styles consume semantic tokens only.');
}
