import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
await build({
  entryPoints: ['scripts/crystal-scene.js'],
  outfile: 'public/scripts/crystal-scene.bundle.js',
  bundle: true,
  minify: true,
  format: 'esm',
  platform: 'browser',
  target: ['chrome109', 'safari16.4', 'firefox115'],
  legalComments: 'inline',
});
// Bundled Three.js shader chunks include trailing tabs/spaces. Normalize only
// insignificant whitespace so signed source diffs pass Git whitespace checks.
const target = 'public/scripts/crystal-scene.bundle.js';
const bundled = readFileSync(target, 'utf8');
writeFileSync(target, bundled.replace(/[ \t]+$/gm, '').replace(/^ +\t/gm, '\t'));
console.log('Crystal Matchday scene bundled for local serving.');
