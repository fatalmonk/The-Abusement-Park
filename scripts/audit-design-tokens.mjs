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
const colorProperties = /^(color|background|background-color|border(?:-[a-z-]+)?|outline(?:-[a-z-]+)?|box-shadow|text-shadow|fill|stroke)$/i;
const colorLiteral = /#[\da-f]{3,8}\b|\b(?:rgba?|hsla?)\s*\(|\boklch\s*\(/i;
const namedColor = /\b(?:red|green|blue|black|white|gray|grey|orange|purple|yellow)\b/i;
const violations = [];
let filesScanned = 0;
let declarationsInspected = 0;
let primitiveReferences = 0;
let rawLiterals = 0;
let aliasesFound = 0;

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
  const source = readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = [...source.matchAll(/([^{}]+)\{([^{}]*)\}/g)];
  for (const rule of rules) {
    const selector = rule[1].trim();
    const isTokenDefinition = relative(root, path) === tokenFile && selector === ':root';
    const declarations = rule[2].split(';');
    for (const declaration of declarations) {
      const colon = declaration.indexOf(':');
      if (colon < 1) continue;
      const property = declaration.slice(0, colon).trim();
      const value = declaration.slice(colon + 1).trim();
      if (!property || !value) continue;
      declarationsInspected += 1;
      if (property.startsWith('--')) {
        if (property.startsWith('--component-')) {
          aliasesFound += 1;
          violations.push(`${relative(root, path)}: ${selector}: component alias ${property} is not approved; register it before use`);
        }
        continue;
      }
      if (!colorProperties.test(property) || isTokenDefinition) continue;
      const refs = [...value.matchAll(/var\(\s*(--[\w-]+)/g)].map(match => match[1]);
      const primitive = refs.find(name => primitiveNames.has(name));
      if (primitive) {
        primitiveReferences += 1;
        violations.push(`${relative(root, path)}: ${selector}: component consumes primitive ${primitive}`);
      }
      if (colorLiteral.test(value) || namedColor.test(value)) {
        rawLiterals += 1;
        violations.push(`${relative(root, path)}: ${selector}: raw color literal in ${property}: ${value}`);
      }
    }
  }
}

for (const path of scanRoots) walk(join(root, path));
const report = { filesScanned, declarationsInspected, primitiveReferences, rawLiterals, aliasesFound, approvedExceptions: 0, violations: violations.length };
console.log(JSON.stringify(report, null, 2));
if (violations.length) {
  console.error(violations.join('\n'));
  process.exitCode = 1;
}
