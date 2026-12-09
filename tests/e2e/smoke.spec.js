import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { checkEditorialLayout, checkModeAssets } from '../fixtures/static-asset-checks.js';
import {
  bootstrapFixture,
  managerHistories,
  standingsFixture
} from '../fixtures/fpl.js';

function managerMetricsFor(entry) {
  const history = managerHistories[entry];
  const current = history.current.at(-1) ?? {};
  const squad = entry === 101
    ? [
      { id: 11, name: 'Raya', team: 'ARS', position: 1, slot: 1, points: 6, multiplier: 1, captain: false, viceCaptain: true },
      { id: 33, name: 'Saka', team: 'ARS', position: 3, slot: 3, points: 16, multiplier: 2, captain: true, viceCaptain: false }
    ]
    : [
      { id: 11, name: 'Raya', team: 'ARS', position: 1, slot: 12, points: 0, multiplier: 0, captain: false, viceCaptain: false },
      { id: 44, name: 'Haaland', team: 'MCI', position: 4, slot: 9, points: 8, multiplier: 1, captain: true, viceCaptain: false }
    ];
  return {
    month: current.points ?? 0,
    event: current.event ?? null,
    gameweek: current.points ?? null,
    gameweekGross: entry === 101 ? (current.points ?? 0) + 4 : null,
    hitCost: entry === 101 ? 4 : 0,
    chip: entry === 101 ? 'wildcard' : null,
    captain: squad.find(player => player.captain) || null,
    vice: squad.find(player => player.viceCaptain) ? { id: 11, name: 'Raya' } : null,
    yetToPlay: entry === 101 ? 2 : 0,
    picksKnown: true,
    season: current.total_points ?? null,
    seasons: history.past.length,
    careerBestPct: history.past[0]?.rank_percentage ? `${history.past[0].rank_percentage}%` : null,
    careerBestSeason: history.past[0]?.season_name ?? null,
    careerAvgPct: history.past[0]?.rank_percentage ? `${history.past[0].rank_percentage}%` : null,
    squad
  };
}
async function mockStandings(page) {
  await page.route('**/api/standings', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        ...standingsFixture,
        meta: {
          fetchedAt: '2025-08-20T12:00:00.000Z',
          leagueId: '113546',
          freshness: 'fresh',
          stale: false,
          degraded: false,
          currentEvent: bootstrapFixture.events[1].id,
          nextDeadline: {
            event: bootstrapFixture.events[1].id,
            name: bootstrapFixture.events[1].name,
            deadlineTime: bootstrapFixture.events[1].deadline_time
          }
        }
      })
    });
  });
  await page.route(/\/api\/war-room\/manager\/\d+/, async (route) => {
    const entry = Number(new URL(route.request().url()).pathname.split('/').pop());
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ entry, event: 2, metrics: managerMetricsFor(entry), meta: { freshness: 'fresh', degraded: false } })
    });
  });
}
test.beforeEach(async ({ page }) => {
  await mockStandings(page);
  await page.goto('/');
});

test('editorial lead, responsive layout and local images work', async ({ page }) => {
  await checkModeAssets(page, page.url());
  await checkEditorialLayout(page);
  await page.getByRole('button', { name: 'Matchday' }).click();
  await expect(page.locator('#live-deadline')).toHaveText(/Gameweek 2 .* 17:30 UTC/);
  await expect(page.locator('#live-widget-content')).toContainText('Last updated 12:00 UTC');
});

test('homepage visual baseline matches', async ({ page }) => {
  await expect(page.locator('#live-widget-content .live-row')).toHaveCount(2);
  await expect(page).toHaveScreenshot('homepage.png', {
    fullPage: true,
    animations: 'disabled'
  });
});

test('homepage, historical filters, and deterministic live standings work', async ({ page }) => {
  await expect(page.getByRole('heading', { level: 1, name: 'The Abusement Park' })).toBeVisible();
  await expect(page.locator('#history .history-card')).toHaveCount(18);
  await expect(page.locator('#live-widget-content .live-row')).toHaveCount(2);
  await expect(page.locator('#live-widget-content')).toContainText('Alpha FC');
  await expect(page.locator('.publication-hero')).toBeVisible();
  const canonical = 'https://the-abusement-park-361.pages.dev/';
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', canonical);
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', canonical);
  await expect(page.locator('meta[name="twitter:title"]')).toHaveAttribute('content', await page.locator('meta[property="og:title"]').getAttribute('content'));
  const jsonLd = await page.locator('#json-ld').textContent();
  expect(JSON.parse(jsonLd)['@graph'][0].url).toBe(canonical);

  await page.getByRole('button', { name: 'Archive' }).click();
  await expect(page.locator('.publication-hero')).toBeVisible();
  await expect(page.locator('body')).toHaveClass(/is-archive/);
  await expect(page.locator('#archive-title')).toBeVisible();
  await expect(page.locator('#matchday-view')).toBeHidden();
  await page.getByRole('tab', { name: 'Last 5' }).click();
  await expect(page.getByRole('tab', { name: 'Last 5' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#stats-bar')).toContainText('5');

  await page.getByRole('tab', { name: 'Last 10' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('tab', { name: 'Last 10' })).toHaveAttribute('aria-selected', 'true');
});

test('archive dialog opens, handles missing image, closes with Escape, and restores focus', async ({ page }) => {
  await page.getByRole('button', { name: 'Archive' }).click();
  const card = page.locator('#history .history-card').last();
  await card.focus();
  await page.keyboard.press('Enter');

  const dialog = page.locator('#lightbox');
  await expect(dialog).toBeVisible();
  await expect(page.locator('#lightbox-error')).toBeVisible();
  await expect(page.locator('#lightbox-close')).toBeFocused();

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(card).toBeFocused();
});

test('stats cards and the show-more control do not clip their text', async ({ page }) => {
  await expect(page.locator('#live-widget-content .live-row')).toHaveCount(2);
  const clipped = await page.evaluate(() => {
    const nodes = [
      ...document.querySelectorAll('.stat-val, .stat-detail, .stat-lbl, .old-guards-list, .live-toggle, .live-jump a')
    ];
    return nodes
      .filter((node) => node.scrollWidth > node.clientWidth + 1)
      .map((node) => node.textContent.trim());
  });
  expect(clipped).toEqual([]);
});

test('page has no JavaScript exceptions or horizontal overflow', async ({ page }) => {
  const exceptions = [];
  page.on('pageerror', (error) => exceptions.push(error.message));
  await page.reload();
  await expect(page.locator('#live-widget-content .live-row')).toHaveCount(2);

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  expect(overflow).toBe(false);
  expect(exceptions).toEqual([]);
});

test('local Cloudflare Pages routing reaches the standings Function', async ({ request }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'One route integration check is sufficient.');

  const response = await request.post('/api/standings');
  expect(response.status()).toBe(405);
  expect(response.headers().allow).toBe('GET');
  await expect(response.json()).resolves.toEqual({ error: 'Method not allowed.' });
});

test('GET /api/standings returns the standings-only contract', async ({ request }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'One route integration check is sufficient.');
  const response = await request.get('/api/standings');
  expect(response.status()).toBe(200);
  const body = await response.json();
  expect(body.standings.results.map((row) => row.entry)).toEqual([101, 202]);
  expect(body.meta).toMatchObject({
    leagueId: '113546',
    freshness: 'fresh',
    stale: false,
    degraded: false,
    currentEvent: 2
  });
  expect(body.meta.managerMetrics).toBeUndefined();
});
test('GET /api/war-room/manager returns per-manager metrics without league fan-out', async ({ request }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'One route integration check is sufficient.');
  const response = await request.get('/api/war-room/manager/101?event=2');
  expect(response.status()).toBe(200);
  const body = await response.json();
  expect(body).toMatchObject({ entry: 101, event: 2 });
  expect(body.metrics.picksKnown).toBe(true);
  expect(Number.isFinite(body.metrics.season)).toBe(true);
});
test('automated accessibility baseline has no critical or serious violations', async ({ page }, testInfo) => {
  // Scan only after the standings + War Room enrichment passes have rendered,
  // so axe sees the final DOM instead of racing the two-phase live update.
  await page.waitForSelector('.live-status');
  const results = await new AxeBuilder({ page }).analyze();
  const severe = results.violations.filter((violation) =>
    ['critical', 'serious'].includes(violation.impact)
  );
  await testInfo.attach('axe-results', {
    body: JSON.stringify(results.violations, null, 2),
    contentType: 'application/json'
  });

  // Automated checks are a regression gate, not a claim of full WCAG conformance.
  expect(severe).toEqual([]);
});

test('bundled typefaces and publication photography load locally', async ({ page }) => {
  const assets = await page.evaluate(async () => {
    await document.fonts.ready;
    const checks = {
      barlowCondensed: (await document.fonts.load('900 80px "Barlow Condensed"'))
        .some((face) => face.status === 'loaded'),
      newsreader: document.fonts.check('700 40px Newsreader'),
      inter: document.fonts.check('500 16px Inter'),
      plexMono: document.fonts.check('600 12px "IBM Plex Mono"')
    };
    const resources = window.performance.getEntriesByType('resource').map((entry) => entry.name);
    const imagePaths = ['/images/chronicle-player-field.webp', '/images/chronicle-match-action.webp', '/images/chronicle-vintage-ball.webp', '/images/2016.png'];
    const imageResponses = await Promise.all(imagePaths.map(async (path) => {
      const response = await fetch(path);
      return { path, status: response.status, type: response.headers.get('content-type') };
    }));
    return {
      checks,
      localFonts: resources.filter((url) => url.includes('/fonts/')),
      externalFontRequests: resources.filter((url) => {
        const hostname = new URL(url).hostname.toLowerCase();
        return hostname === 'fonts.googleapis.com' || hostname === 'fonts.gstatic.com';
      }),
      imageResponses
    };
  });
  expect(assets.checks).toEqual({ barlowCondensed: true, newsreader: true, inter: true, plexMono: true });
  expect(assets.localFonts.length).toBeGreaterThanOrEqual(4);
  expect(assets.externalFontRequests).toEqual([]);
  expect(assets.imageResponses).toHaveLength(4);
  assets.imageResponses.forEach((asset) => {
    expect(asset.status, asset.path).toBe(200);
    expect(asset.type, asset.path).toMatch(/^image\/(webp|png)$/);
  });
});

test('the Chronicle displays printed spreads without clipping at the current viewport', async ({ page }) => {
  const spread = page.locator('.publication-spread');
  const cover = spread.locator('.spread-cover');
  const portrait = cover.locator('.portrait-leaf img');
  const feature = spread.locator('.spread-action');
  const record = spread.locator('.record-open-book');
  await expect(cover.locator('.cover-leaf')).toBeVisible();
  await expect(portrait).toBeVisible();
  await expect(feature.locator('.action-leaf')).toBeVisible();
  await expect(record.locator('img')).toBeVisible();
  await portrait.evaluate((image) => image.decode());
  await page.evaluate(() => document.fonts.ready);
  for (const mode of ['Matchday', 'Archive']) {
    await page.getByRole('button', { name: mode }).click();
    await expect(spread).toBeVisible();
    const geometry = await spread.evaluate((element) => {
      const rect = (selector) => element.querySelector(selector).getBoundingClientRect();
      const text = [...element.querySelectorAll('.cover-leaf span:not([aria-hidden]), .action-leaf strong, .record-leaf b')];
      return {
        leftBeforeRight: rect('.spread-cover').right < rect('.spread-side').left,
        actionAboveRecord: rect('.spread-action').bottom < rect('.spread-record').top,
        leafBeforePortrait: rect('.cover-leaf').right <= rect('.portrait-leaf').left + 1,
        imageBeforeCopy: rect('.spread-action img').right <= rect('.action-leaf').left + 1,
        clipped: text.filter((node) => node.scrollWidth > node.clientWidth + 1).map((node) => node.textContent.trim()),
        documentFits: document.documentElement.scrollWidth <= document.documentElement.clientWidth
      };
    });
    expect(geometry).toEqual({
      leftBeforeRight: true,
      actionAboveRecord: true,
      leafBeforePortrait: true,
      imageBeforeCopy: true,
      clipped: [],
      documentFits: true
    });
  }
});

test('Archive visual baseline matches', async ({ page }) => {
  await page.getByRole('button', { name: 'Archive' }).click();
  await expect(page.locator('#archive-view')).toBeVisible();
  await expect(page.locator('#archive-title')).toBeVisible();
  await expect(page.locator('.history-plate-missing')).toHaveCount(10);
  await expect(page.locator('.history-plate img')).toHaveCount(8);
  await page.locator('.history-plate img').evaluateAll(images => Promise.all(images.map(image => { image.loading = 'eager'; return image.decode(); })));
  await expect(page.locator('#podium .podium-card')).toHaveCount(3);
  await expect(page.locator('#history .history-card')).toHaveCount(18);
  await expect(page).toHaveScreenshot('archive.png', {
    fullPage: true,
    animations: 'disabled'
  });
});

const expectedTokens = {
  '--text-primary-dark': '#F3F0E8',
  '--surface-matchday': '#171916',
  '--surface-matchday-raised': '#242923',
  '--text-secondary-dark': '#A9A99F',
  '--brand-on-ink': '#F28B82',
  '--danger-on-ink': '#FBBF24',
  '--live-on-ink': '#56B7C5',
  '--success-on-ink': '#66D19E',
  '--text-primary-light': '#171916',
  '--surface-archive': '#F3F0E8',
  '--text-secondary-light': '#62665F',
  '--surface-archive-raised': '#FFFFFF',
  '--brand-on-light': '#B52B32',
  '--brass-text': '#735A28',
  '--live-on-light': '#0F6674',
  '--success-on-light': '#236B4F',
  '--danger-on-light': '#9A3412',
  '--border-control-light': '#787C73',
  '--border-control-dark': '#787D75',
  '--focus-ring-light': '#171916',
  '--focus-offset-light': '#FFFFFF',
  '--focus-ring-dark': '#F3F0E8'
};

const contrastPairs = [
  ['--text-primary-dark', '--surface-matchday', 15.53, 4.5],
  ['--text-primary-dark', '--surface-matchday-raised', 13.02, 4.5],
  ['--text-secondary-dark', '--surface-matchday', 7.47, 4.5],
  ['--text-secondary-dark', '--surface-matchday-raised', 6.26, 4.5],
  ['--brand-on-ink', '--surface-matchday', 7.41, 4.5],
  ['--brand-on-ink', '--surface-matchday-raised', 6.21, 4.5],
  ['--danger-on-ink', '--surface-matchday', 10.60, 4.5],
  ['--danger-on-ink', '--surface-matchday-raised', 8.88, 4.5],
  ['--live-on-ink', '--surface-matchday', 7.56, 4.5],
  ['--live-on-ink', '--surface-matchday-raised', 6.34, 4.5],
  ['--success-on-ink', '--surface-matchday', 9.42, 4.5],
  ['--success-on-ink', '--surface-matchday-raised', 7.89, 4.5],
  ['--text-primary-light', '--surface-archive', 15.53, 4.5],
  ['--text-secondary-light', '--surface-archive', 5.14, 4.5],
  ['--text-secondary-light', '--surface-archive-raised', 5.86, 4.5],
  ['--brand-on-light', '--surface-archive', 5.49, 4.5],
  ['--brand-on-light', '--surface-archive-raised', 6.26, 4.5],
  ['--brass-text', '--surface-archive', 5.72, 4.5],
  ['--brass-text', '--surface-archive-raised', 6.52, 4.5],
  ['--live-on-light', '--surface-archive', 5.81, 4.5],
  ['--live-on-light', '--surface-archive-raised', 6.62, 4.5],
  ['--success-on-light', '--surface-archive', 5.61, 4.5],
  ['--success-on-light', '--surface-archive-raised', 6.39, 4.5],
  ['--danger-on-light', '--surface-archive', 6.42, 4.5],
  ['--danger-on-light', '--surface-archive-raised', 7.31, 4.5],
  ['--border-control-light', '--surface-archive', 3.74, 3],
  ['--border-control-light', '--surface-archive-raised', 4.26, 3],
  ['--border-control-dark', '--surface-matchday', 4.20, 3],
  ['--border-control-dark', '--surface-matchday-raised', 3.52, 3],
  ['--focus-ring-light', '--focus-offset-light', 17.69, 3],
  ['--focus-ring-dark', '--surface-matchday-raised', 13.02, 3]
];

function luminance(hex) {
  const rgb = [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16) / 255);
  const linear = rgb.map((channel) => channel <= 0.04045
    ? channel / 12.92
    : ((channel + 0.055) / 1.055) ** 2.4);
  return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
}

function contrastRatio(foreground, background) {
  const [lighter, darker] = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return (lighter + 0.05) / (darker + 0.05);
}

test('all 31 v4 contrast pairs pass against computed tokens and rendered roles', async ({ page }, testInfo) => {
  const matchday = await page.evaluate((tokens) => {
    const resolve = (token) => {
      const probe = document.createElement('span');
      probe.style.color = `var(${token})`;
      document.body.append(probe);
      const rgb = window.getComputedStyle(probe).color;
      probe.remove();
      const channels = rgb.match(/[\d.]+/g).slice(0, 3).map((value) => Math.round(Number(value)));
      return `#${channels.map((value) => value.toString(16).padStart(2, '0')).join('')}`.toUpperCase();
    };
    const resolved = Object.fromEntries(Object.keys(tokens).map((token) => [token, resolve(token)]));
    const movementColor = (className) => {
      const node = document.createElement('span');
      node.className = `live-trend ${className}`;
      node.textContent = '−2 ↓';
      document.querySelector('#matchday-view').append(node);
      const rgb = window.getComputedStyle(node).color;
      node.remove();
      const channels = rgb.match(/[\d.]+/g).slice(0, 3).map((value) => Math.round(Number(value)));
      return `#${channels.map((value) => value.toString(16).padStart(2, '0')).join('')}`.toUpperCase();
    };
    return {
      resolved,
      matchdayBackground: window.getComputedStyle(document.body).backgroundColor,
      liveBackground: window.getComputedStyle(document.querySelector('.live-section')).backgroundColor,
      negativeMovement: movementColor('trend-down'),
      positiveMovement: movementColor('trend-up')
    };
  }, expectedTokens);

  await page.getByRole('button', { name: 'Archive' }).click();
  await expect(page.locator('body')).toHaveClass(/is-archive/);
  await expect(page.locator('.title')).toHaveCSS('color', 'rgb(23, 25, 22)');
  await expect(page.locator('.subtitle')).toHaveCSS('color', 'rgb(98, 102, 95)');
  await expect(page.locator('.masthead-publication')).toHaveCSS('color', 'rgb(98, 102, 95)');
  const archive = await page.evaluate(() => {
    const surface = document.createElement('div');
    surface.style.backgroundColor = 'var(--surface-archive)';
    document.body.append(surface);
    const background = window.getComputedStyle(surface).backgroundColor;
    surface.remove();
    return {
      background,
      bodyClass: document.body.classList.contains('is-archive'),
      secondary: window.getComputedStyle(document.querySelector('#archive-range')).color,
      brass: window.getComputedStyle(document.querySelector('.podium-medal')).color,
      mastheadTitle: window.getComputedStyle(document.querySelector('.title')).color,
      mastheadSubtitle: window.getComputedStyle(document.querySelector('.subtitle')).color,
      mastheadPublication: window.getComputedStyle(document.querySelector('.masthead-publication')).color
    };
  });

  const report = contrastPairs.map(([foregroundToken, backgroundToken, documented, minimum], index) => {
    const foreground = matchday.resolved[foregroundToken];
    const background = matchday.resolved[backgroundToken];
    const actual = contrastRatio(foreground, background);
    return {
      pair: index + 1,
      foregroundToken,
      foreground,
      backgroundToken,
      background,
      actual: Number(actual.toFixed(2)),
      documented,
      minimum,
      pass: actual >= minimum && Math.abs(actual - documented) < 0.015
    };
  });
  await testInfo.attach('chronicle-v4-31-pair-contrast-review.json', {
    body: JSON.stringify({ pairs: report, matchday, archive }, null, 2),
    contentType: 'application/json'
  });

  expect(report).toHaveLength(31);
  expect(report.filter((pair) => !pair.pass)).toEqual([]);
  expect(matchday.resolved).toMatchObject(expectedTokens);
  expect(matchday.matchdayBackground).toBe('rgb(243, 240, 232)');
  expect(matchday.liveBackground).toBe('rgb(23, 25, 22)');
  expect(matchday.negativeMovement).toBe('#FBBF24');
  expect(matchday.positiveMovement).toBe('#66D19E');
  expect(archive.background).toBe('rgb(243, 240, 232)');
  expect(archive.bodyClass).toBe(true);
  expect(archive.secondary).toBe('rgb(98, 102, 95)');
  expect(archive.brass).toBe('rgb(115, 90, 40)');
  expect(archive.mastheadTitle).toBe('rgb(23, 25, 22)');
  expect(archive.mastheadSubtitle).toBe('rgb(98, 102, 95)');
  expect(archive.mastheadPublication).toBe('rgb(98, 102, 95)');
});

test('selected mode buttons keep their keyboard focus ring', async ({ page }) => {
  for (const [view, archive] of [['Matchday', false], ['Archive', true]]) {
    await page.goto(archive ? '/?view=archive' : '/');
    const button = page.getByRole('button', { name: view });
    await page.keyboard.press('Tab');
    await button.focus();
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    const focus = await button.evaluate(element => {
      const style = window.getComputedStyle(element);
      return { visible: element.matches(':focus-visible'), shadow: style.boxShadow, outline: style.outlineStyle };
    });
    expect(focus.visible).toBe(true);
    expect(focus.shadow).toContain('inset');
    expect(focus.outline !== 'none' || focus.shadow.split(/,\s*(?![^()]*\))/).length > 1).toBe(true);
  }
});

test('the sticky Archive filter stays reachable beneath mobile navigation', async ({ page }) => {
  await page.goto('/?view=archive');
  const filter = page.locator('#filter-sticky');
  const mobile = page.viewportSize().width <= 640;
  if (!mobile) {
    await expect(filter).toHaveCSS('top', '0px');
    return;
  }
  await filter.evaluate(element => window.scrollTo(0, element.getBoundingClientRect().top + window.scrollY + 160));
  const geometry = await filter.evaluate(element => {
    const nav = document.querySelector('.mode-nav').getBoundingClientRect();
    const box = element.getBoundingClientRect();
    const tab = element.querySelector('#tab-last5');
    const t = tab.getBoundingClientRect();
    return {
      top: box.top,
      navBottom: nav.bottom,
      hit: tab.contains(document.elementFromPoint(t.left + t.width / 2, t.top + t.height / 2)),
    };
  });
  expect(geometry.top).toBeGreaterThanOrEqual(geometry.navBottom - 1);
  expect(geometry.hit).toBe(true);
  await page.getByRole('tab', { name: 'Last 5' }).click();
  await expect(page.getByRole('tab', { name: 'Last 5' })).toHaveAttribute('aria-selected', 'true');
});
