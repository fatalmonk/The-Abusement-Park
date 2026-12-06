import { readFileSync, readdirSync, statSync } from 'node:fs';
import { extname, join, relative } from 'node:path';

const root = process.cwd();
const scanRoots = ['public/styles'];
const extensions = new Set(['.css']);
const tokenFile = 'public/styles/app.css';
const primitiveNames = new Set([
  '--ink', '--ink-raised', '--paper', '--white', '--brand', '--brand-soft',
  '--brass', '--slate', '--hairline', '--hairline-dark',
]);
const requiredTokens = [
  '--surface-archive', '--surface-archive-raised', '--surface-matchday', '--surface-matchday-raised',
  '--text-primary-light', '--text-secondary-light', '--text-primary-dark', '--text-secondary-dark',
  '--brand-on-light', '--brand-on-ink', '--brass-text', '--live-on-ink', '--live-on-light',
  '--success-on-ink', '--success-on-light', '--danger-on-ink', '--danger-on-light',
  '--border-control-light', '--border-control-dark', '--focus-ring-light', '--focus-ring-dark',
];
const colorProperties = /^(color|background|background-color|background-image|border(?:-[a-z-]+)?|outline(?:-[a-z-]+)?|box-shadow|text-shadow|fill|stroke|caret-color)$/i;
const colorLiteral = /#[\da-f]{3,8}\b|\b(?:rgba?|hsla?)\s*\(|\boklch\s*\(/i;
const namedColor = /\b(?:red|green|blue|black|white|gray|grey|orange|purple|yellow)\b/i;
const violations = [];
const definedTokens = new Set();
let filesScanned = 0;
let declarationsInspected = 0;
let primitiveReferences = 0;
let rawLiterals = 0;
let aliasesFound = 0;
let undersizedText = 0;

function walk(path) {
  for (const entry of readdirSync(path)) {
    const full = join(path, entry);
    const info = statSync(full);
    if (info.isDirectory()) walk(full);
    else if (extensions.has(extname(full))) inspect(full);
  }
}

function inspect(path) {
  filesScanned += 1;
  const rel = relative(root, path);
  const source = readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = [...source.matchAll(/([^{}]+)\{([^{}]*)\}/g)];
  for (const rule of rules) {
    const selector = rule[1].trim();
    const isTokenDefinition = rel === tokenFile && selector === ':root';
    for (const declaration of rule[2].split(';')) {
      const colon = declaration.indexOf(':');
      if (colon < 1) continue;
      const property = declaration.slice(0, colon).trim();
      const value = declaration.slice(colon + 1).trim();
      if (!property || !value) continue;
      declarationsInspected += 1;

      if (property.startsWith('--')) {
        if (isTokenDefinition) definedTokens.add(property);
        if (property.startsWith('--component-')) {
          aliasesFound += 1;
          violations.push(`${rel}: ${selector}: alias ${property} is unregistered`);
        }
        continue;
      }

      if (property === 'font-size' || property === 'font') {
        const sizes = [...value.matchAll(/(\d+(?:\.\d+)?)px/g)].map(match => Number(match[1]));
        const undersized = sizes.find(size => size < 12);
        if (undersized !== undefined) {
          undersizedText += 1;
          violations.push(`${rel}: ${selector}: font size ${undersized}px is below the 12px minimum`);
        }
      }

      if (!colorProperties.test(property) || isTokenDefinition) continue;
      const refs = [...value.matchAll(/var\(\s*(--[\w-]+)/g)].map(match => match[1]);
      const primitive = refs.find(name => primitiveNames.has(name));
      if (primitive) {
        primitiveReferences += 1;
        violations.push(`${rel}: ${selector}: component consumes primitive ${primitive}`);
      }
      for (const token of refs) {
        if (!definedTokens.has(token) && rel === tokenFile) {
          // Token declarations are collected before component rules in the canonical stylesheet.
          violations.push(`${rel}: ${selector}: unresolved token reference ${token}`);
        }
      }
      const literal = value.match(colorLiteral);
      if (literal || namedColor.test(value)) {
        rawLiterals += 1;
        violations.push(`${rel}: ${selector}: raw color literal in ${property}: ${literal?.[0] || value}`);
      }
    }
  }
}

for (const path of scanRoots) walk(join(root, path));
for (const token of requiredTokens) {
  if (!definedTokens.has(token)) violations.push(`${tokenFile}: missing required semantic token ${token}`);
}
const report = {
  filesScanned, declarationsInspected, primitiveReferences, rawLiterals,
  aliasesFound, undersizedText, requiredTokens: requiredTokens.length,
  definedTokens: definedTokens.size, approvedExceptions: 0, violations: violations.length,
};
console.log(JSON.stringify(report, null, 2));
if (violations.length) {
  console.error(violations.join('\n'));
  process.exitCode = 1;
}
