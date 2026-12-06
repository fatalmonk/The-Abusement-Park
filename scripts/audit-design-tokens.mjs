import { readFileSync, readdirSync, statSync } from 'node:fs';
import { extname, join, relative } from 'node:path';

const root = process.cwd();
const scanRoots = ['public/styles', 'public/scripts'];
const extensions = new Set(['.css', '.js', '.mjs']);
const primitiveNames = new Set([
  '--ink', '--ink-raised', '--paper', '--white', '--brand', '--brass',
  '--slate', '--hairline', '--hairline-dark',
]);
const allowedTokenFiles = new Set(['public/styles/app.css']);
const colorLiteral = /#[\da-f]{3,8}\b|\b(?:rgba?|hsla?)\s*\(|\boklch\s*\(/i;
const colorProperty = /^(?:color|background|background-color|border(?:-.+)?|outline(?:-.+)?|box-shadow|text-shadow|fill|stroke)$/i;
const tokenUse = /var\(\s*(--[\w-]+)/g;
const aliasRegister = new Map();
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
  const source = readFileSync(path, 'utf8');
  const lines = source.split(/\r?\n/);
  let selector = '';
  let inTokenRoot = false;
  let braceDepth = 0;

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index].trim();
    if (!line || line.startsWith('/*') || line.startsWith('*')) continue;
    if (line.endsWith('{')) {
      selector = line.slice(0, -1).trim();
      braceDepth += 1;
      inTokenRoot = allowedTokenFiles.has(relative(root, path)) && selector === ':root';
      continue;
    }
    if (line === '}') {
      braceDepth = Math.max(0, braceDepth - 1);
      if (braceDepth === 0) { selector = ''; inTokenRoot = false; }
      continue;
    }
    const match = line.match(/^([\w-]+)\s*:\s*(.+?);?$/);
    if (!match) continue;
    const [, property, value] = match;
    declarationsInspected += 1;

    if (property.startsWith('--')) {
      if (property.startsWith('--component-')) aliasesFound += 1;
      if (property.startsWith('--component-') && !aliasRegister.has(property)) {
        violations.push(`${relative(root, path)}:${index + 1} ${selector}: unregistered alias ${property}`);
      }
      if (!inTokenRoot && primitiveNames.has(value.match(/var\(\s*(--[\w-]+)/)?.[1])) {
        violations.push(`${relative(root, path)}:${index + 1} ${selector}: alias maps directly to primitive ${value}`);
      }
      continue;
    }

    if (!colorProperty.test(property)) continue;
    if (inTokenRoot) continue;

    const refs = [...value.matchAll(tokenUse)].map(item => item[1]);
    const primitive = refs.find(name => primitiveNames.has(name));
    if (primitive) {
      primitiveReferences += 1;
      violations.push(`${relative(root, path)}:${index + 1} ${selector}: component consumes primitive ${primitive}`);
    }
    if (colorLiteral.test(value)) {
      rawLiterals += 1;
      violations.push(`${relative(root, path)}:${index + 1} ${selector}: raw color literal in component declaration`);
    }
    if (/(?:^|\s)(?:red|green|blue|black|white|gray|grey|orange|purple|yellow)(?:\s|$)/i.test(value)) {
      rawLiterals += 1;
      violations.push(`${relative(root, path)}:${index + 1} ${selector}: named color literal in component declaration`);
    }
    if (/var\(\s*--component-/.test(value)) {
      for (const alias of refs.filter(name => name.startsWith('--component-'))) {
        if (!aliasRegister.has(alias)) violations.push(`${relative(root, path)}:${index + 1} ${selector}: unregistered alias use ${alias}`);
      }
    }
  }
}

for (const path of scanRoots) walk(join(root, path));

const report = {
  filesScanned,
  declarationsInspected,
  primitiveReferences,
  rawLiterals,
  aliasesFound,
  approvedExceptions: 0,
  violations: violations.length,
};
console.log(JSON.stringify(report, null, 2));
if (violations.length) {
  console.error(violations.join('\n'));
  process.exitCode = 1;
}
