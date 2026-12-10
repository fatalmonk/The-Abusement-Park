import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MISSING_ARCHIVE_IMAGES, seasons } from '../public/scripts/data.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const siteRoot = join(root, 'public');
const html = readFileSync(join(siteRoot, 'index.html'), 'utf8');
const stylesheet = readFileSync(join(siteRoot, 'styles/app.css'), 'utf8');
const canonical = 'https://the-abusement-park-361.pages.dev';
const required = ['<!DOCTYPE html>', '<title>', 'id="history"', 'id="standings"', 'id="live-widget-content"', 'role="dialog"'];
const failures = required.filter(needle => !html.includes(needle)).map(needle => `index.html missing ${needle}`);
const absent = new Set(MISSING_ARCHIVE_IMAGES);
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

function checkAsset(target, source, { mayBeMissing = false, image = false } = {}) {
  if (!target || target.startsWith('#') || /^(?:data:|blob:)/i.test(target)) return;
  const url = new URL(target, canonical);
  if (url.origin !== canonical) {
    if (image) failures.push(`${source}: use a committed local image: ${target}`);
    return;
  }
  const pathname = decodeURIComponent(url.pathname);
  if (pathname === '/') return;
  if (!target.startsWith('/') && !target.startsWith(canonical + '/')) {
    failures.push(`${source}: use a root-relative asset reference: ${target}`);
  }
  if (image && !/^\/(?:images|assets)\//.test(pathname)) {
    failures.push(`${source}: expected an image in public/images or public/assets: ${target}`);
  }
  checked++;
  const exists = exactFile(pathname);
  if (mayBeMissing && absent.has(pathname)) {
    if (exists) failures.push(`Available archive image is still marked missing: ${pathname}`);
  } else if (!exists) failures.push(`${source}: missing or mis-cased local asset: ${target}`);
}

for (const tag of html.matchAll(/<(?:link|script|img|source|meta)\b[^>]*>/gi)) {
  const source = tag[0];
  for (const [, target] of source.matchAll(/\b(?:src|href)=["']([^"']+)["']/gi)) {
    checkAsset(target, 'index.html', { image: /^<(?:img|source)\b|\brel=["']icon["']/i.test(source) });
  }
  if (/\b(?:property|name)=["'](?:og|twitter):image["']/i.test(source)) {
    const target = source.match(/\bcontent=["']([^"']+)["']/i)?.[1];
    checkAsset(target, 'index.html social image', { image: true });
  }
}
for (const [, target] of stylesheet.matchAll(/\burl\(\s*["']?([^'"\s)]+)["']?\s*\)/gi)) {
  checkAsset(target, 'styles/app.css', { image: /\.(?:png|webp|svg|avif|gif|jpe?g)(?:[?#]|$)/i.test(target) });
}
for (const season of seasons) checkAsset(season.img, `Archive ${season.year}`, { mayBeMissing: true, image: true });
for (const path of absent) {
  if (!seasons.some(season => season.img === path)) failures.push(`Unreferenced missing archive image: ${basename(path)}`);
}

for (const file of ['_routes.json', 'wrangler.jsonc', 'functions/api/standings.js']) {
  if (!existsSync(join(root, file))) failures.push(`Missing required Cloudflare file: ${file}`);
}

if (failures.length) {
  console.error(failures.join('\n'));
  process.exitCode = 1;
} else {
  console.log(`Static application validation passed: ${checked} local references, ${absent.size} known archive gaps.`);
}
