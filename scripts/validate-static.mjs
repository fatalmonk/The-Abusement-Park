import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MISSING_ARCHIVE_IMAGES, seasons } from '../public/scripts/data.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const siteRoot = join(root, 'public');
const html = readFileSync(join(siteRoot, 'index.html'), 'utf8');
const archive = readFileSync(join(siteRoot, 'archive/index.html'), 'utf8');
const stylesheet = readFileSync(join(siteRoot, 'styles/app.css'), 'utf8');
const canonical = 'https://the-abusement-park.pages.dev';
const required = ['<!DOCTYPE html>', '<title>', 'id="crystal-hero-title"', 'id="live-widget-content"'];
const failures = required.filter(needle => !html.includes(needle)).map(needle => `index.html missing ${needle}`);
for (const removed of ['id="archive-view"', 'id="lightbox"', 'data-crystal-stage']) {
  if (html.includes(removed)) failures.push('Retired Matchday markup: ' + removed);
}
for (const needle of ['id="archive-view"', 'id="history"', 'id="standings"', 'role="dialog"', 'id="tab-last5"', 'id="tab-last10"']) {
  if (!archive.includes(needle)) failures.push('Archive markup missing: ' + needle);
}
let checked = 0;

function exactFile(pathname) {
  let dir = siteRoot;
  const segments = pathname.split('/').filter(Boolean);
  return segments.length > 0 && segments.every((segment, index) => {
    const entry = readdirSync(dir, { withFileTypes: true }).find(item => item.name === segment);
    if (!entry) return false;
    dir = join(dir, segment);
    return index === segments.length - 1 ? entry.isFile() : entry.isDirectory();
  });
}

function checkAsset(target, source, { image = false } = {}) {
  if (!target || target.startsWith('#') || /^(?:data:|blob:)/i.test(target)) return;
  const url = new URL(target, canonical);
  if (url.origin !== canonical) {
    if (image) failures.push(`${source}: use a committed local image: ${target}`);
    return;
  }
  const pathname = decodeURIComponent(url.pathname);
  if (pathname === '/' || pathname === '/archive/') return;
  if (!target.startsWith('/') && !target.startsWith(canonical + '/')) {
    failures.push(`${source}: use a root-relative asset reference: ${target}`);
  }
  if (image && !/^\/(?:images|assets)\//.test(pathname)) {
    failures.push(`${source}: expected an image in public/images or public/assets: ${target}`);
  }
  checked++;
  if (!exactFile(pathname)) failures.push(`${source}: missing or mis-cased local asset: ${target}`);
}

for (const [page, markup] of [['index.html', html], ['archive/index.html', archive]]) {
for (const tag of markup.matchAll(/<(?:link|script|img|source|meta)\b[^>]*>/gi)) {
  const source = tag[0];
  for (const [, target] of source.matchAll(/\b(?:src|href)=["']([^"']+)["']/gi)) {
    checkAsset(target, page, { image: /^<(?:img|source)\b|\brel=["']icon["']/i.test(source) });
  }
  if (/\b(?:property|name)=["'](?:og|twitter):image["']/i.test(source)) {
    const target = source.match(/\bcontent=["']([^"']+)["']/i)?.[1];
    checkAsset(target, page + ' social image', { image: true });
  }
}
}
for (const season of seasons) {
  const missing = MISSING_ARCHIVE_IMAGES.includes(season.img);
  if (!season.img || missing === exactFile(season.img)) failures.push('Archive image availability mismatch: ' + season.year);
}
for (const [, target] of stylesheet.matchAll(/\burl\(\s*["']?([^'"\s)]+)["']?\s*\)/gi)) {
  checkAsset(target, 'styles/app.css', { image: /\.(?:png|webp|svg|avif|gif|jpe?g)(?:[?#]|$)/i.test(target) });
}
for (const file of ['_routes.json', 'wrangler.jsonc', 'functions/api/standings.js']) {
  if (!existsSync(join(root, file))) failures.push(`Missing required Cloudflare file: ${file}`);
}

if (failures.length) {
  console.error(failures.join('\n'));
  process.exitCode = 1;
} else {
  console.log(`Static application validation passed: ${checked} local references.`);
}
