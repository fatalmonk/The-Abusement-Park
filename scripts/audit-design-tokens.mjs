import { readFileSync, readdirSync, statSync } from 'node:fs';
import { extname, join, relative } from 'node:path';

const root = process.cwd();
const scanRoots = ['public/styles', 'public/scripts'];
const extensions = new Set(['.css', '.js']);
const tokenFile = 'public/styles/app.css';
const primitiveNames = new Set([
  '--ink', '--ink-raised', '--paper', '--white', '--brand', '--brand-soft',
  '--brass', '--slate', '--hairline', '--hairline-dark',
]);
const requiredTokens = [
  '--surface-archive', '--surface-archive-raised', '--surface-matchday', '--surface-matchday-raised',
  '--border-subtle-light', '--border-subtle-dark',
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
const aliasReferences = [];
let filesScanned = 0;
let declarationsInspected = 0;
let primitiveReferences = 0;
let rawLiterals = 0;
let aliasesFound = 0;
let undersizedText = 0;

function lineAt(source, offset) {
  return source.slice(0, offset).split(/\r?\n/).length;
}

function walk(path) {
  for (const entry of readdirSync(path)) {
    const full = join(path, entry);
    const info = statSync(full);
    if (info.isDirectory()) walk(full);
    else if (extensions.has(extname(full))) inspect(full);
  }
}

function inspectCss(path, source) {
  const rel = relative(root, path);
  const rules = [...source.matchAll(/([^{}]+)\{([^{}]*)\}/g)];
  for (const rule of rules) {
    const selector = rule[1].trim();
    const line = lineAt(source, rule.index);
    const isTokenDefinition = rel === tokenFile && selector === ':root';
    for (const declaration of rule[2].split(';')) {
      const colon = declaration.indexOf(':');
      if (colon < 1) continue;
      const property = declaration.slice(0, colon).trim();
      const value = declaration.slice(colon + 1).trim();
      if (!property || !value) continue;
      declarationsInspected += 1;
      if (property.startsWith('--')) {
        if (isTokenDefinition) {
          definedTokens.add(property);
          const targets = [...value.matchAll(/var\(\s*(--[\w-]+)/g)].map(match => match[1]);
          if (targets.length) aliasesFound += 1;
          for (const target of targets) aliasReferences.push({ source: property, target, rel, line });
        } else {
          violations.push(`${rel}:${line} ${selector}: component custom property ${property} is not permitted outside the token layer`);
        }
        continue;
      }
      if (property === 'font-size' || property === 'font') {
        const sizes = [...value.matchAll(/(\d+(?:\.\d+)?)px/g)].map(match => Number(match[1]));
        const undersized = sizes.find(size => size < 12);
        if (undersized !== undefined) {
          undersizedText += 1;
          violations.push(`${rel}:${line} ${selector}: font size ${undersized}px is below the 12px minimum`);
        }
      }
      if (!colorProperties.test(property) || isTokenDefinition) continue;
      const refs = [...value.matchAll(/var\(\s*(--[\w-]+)/g)].map(match => match[1]);
      const primitive = refs.find(name => primitiveNames.has(name));
      if (primitive) {
        primitiveReferences += 1;
        violations.push(`${rel}:${line} ${selector}: component consumes primitive ${primitive}`);
      }
      const literal = value.match(colorLiteral);
      if (literal || namedColor.test(value)) {
        rawLiterals += 1;
        violations.push(`${rel}:${line} ${selector}: raw color literal in ${property}: ${literal?.[0] || value}`);
      }
    }
  }
}

function inspectJs(path, source) {
  const rel = relative(root, path);
  const assignment = /\.style\.(?:color|background|backgroundColor|borderColor|outlineColor|fill|stroke)\s*=\s*([^;\n]+)/g;
  for (const match of source.matchAll(assignment)) {
    declarationsInspected += 1;
    const value = match[1].trim();
    if (colorLiteral.test(value) || namedColor.test(value)) {
      rawLiterals += 1;
      violations.push(`${rel}:${lineAt(source, match.index)} inline style assignment contains a raw color: ${value}`);
    }
  }
  const cssText = /\.style\.cssText\s*=\s*(['"`])([\s\S]*?)\1/g;
  for (const match of source.matchAll(cssText)) {
    for (const declaration of match[2].split(';')) {
      if (colorProperties.test(declaration.split(':')[0]?.trim()) && (colorLiteral.test(declaration) || namedColor.test(declaration))) {
        rawLiterals += 1;
        violations.push(`${rel}:${lineAt(source, match.index)} inline cssText contains a raw color: ${declaration}`);
      }
    }
  }
}

function inspect(path) {
  filesScanned += 1;
  const source = readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  if (extname(path) === '.css') inspectCss(path, source);
  else inspectJs(path, source);
}

for (const path of scanRoots) walk(join(root, path));
for (const token of requiredTokens) {
  if (!definedTokens.has(token)) violations.push(`${tokenFile}: missing required semantic token ${token}`);
}
for (const alias of aliasReferences) {
  if (!definedTokens.has(alias.target)) violations.push(`${alias.rel}:${alias.line} ${alias.source}: alias target ${alias.target} is not defined in the token layer`);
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
