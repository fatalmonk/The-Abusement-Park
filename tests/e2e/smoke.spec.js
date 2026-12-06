import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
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
      body: JSON.stringify({ entry, event: 2, metrics: managerMetricsFor(entry) })
    });
  });
}
test.beforeEach(async ({ page }) => {
  await mockStandings(page);
  await page.goto('/');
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

  await page.getByRole('button', { name: 'Archive' }).click();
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

test('Archive visual baseline matches', async ({ page }) => {
  await page.getByRole('button', { name: 'Archive' }).click();
  await expect(page.locator('#archive-view')).toBeVisible();
  await expect(page.locator('#archive-title')).toBeVisible();
  await expect(page.locator('#podium .podium-card')).toHaveCount(3);
  await expect(page.locator('#history .history-card')).toHaveCount(18);
  await expect(page).toHaveScreenshot('archive.png', {
    fullPage: true,
    animations: 'disabled'
  });
});

const contrastPairs = [
  ['#F3F0E8', '#171916', 15.53, 4.5],
  ['#F3F0E8', '#242923', 13.02, 4.5],
  ['#A9A99F', '#171916', 7.47, 4.5],
  ['#A9A99F', '#242923', 6.26, 4.5],
  ['#F28B82', '#171916', 7.41, 4.5],
  ['#F28B82', '#242923', 6.21, 4.5],
  ['#FBBF24', '#171916', 10.60, 4.5],
  ['#FBBF24', '#242923', 8.88, 4.5],
  ['#56B7C5', '#171916', 7.56, 4.5],
  ['#56B7C5', '#242923', 6.34, 4.5],
  ['#66D19E', '#171916', 9.42, 4.5],
  ['#66D19E', '#242923', 7.89, 4.5],
  ['#171916', '#F3F0E8', 15.53, 4.5],
  ['#62665F', '#F3F0E8', 5.14, 4.5],
  ['#62665F', '#FFFFFF', 5.86, 4.5],
  ['#B52B32', '#F3F0E8', 5.49, 4.5],
  ['#B52B32', '#FFFFFF', 6.26, 4.5],
  ['#735A28', '#F3F0E8', 5.72, 4.5],
  ['#735A28', '#FFFFFF', 6.52, 4.5],
  ['#0F6674', '#F3F0E8', 5.81, 4.5],
  ['#0F6674', '#FFFFFF', 6.62, 4.5],
  ['#236B4F', '#F3F0E8', 5.61, 4.5],
  ['#236B4F', '#FFFFFF', 6.39, 4.5],
  ['#9A3412', '#F3F0E8', 6.42, 4.5],
  ['#9A3412', '#FFFFFF', 7.31, 4.5],
  ['#787C73', '#F3F0E8', 3.74, 3],
  ['#787C73', '#FFFFFF', 4.26, 3],
  ['#787D75', '#171916', 4.20, 3],
  ['#787D75', '#242923', 3.52, 3],
  ['#171916', '#FFFFFF', 17.69, 3],
  ['#F3F0E8', '#242923', 13.02, 3]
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

test('all 31 v4 contrast pairs pass and rendered semantic roles are correct', async ({ page }, testInfo) => {
  await page.getByRole('button', { name: 'Archive' }).click();
  const rendered = await page.evaluate(() => {
    const root = getComputedStyle(document.documentElement);
    const body = document.body;
    const archive = document.querySelector('#archive-view');
    const sample = (className, parent = document.querySelector('#matchday-view')) => {
      const node = document.createElement('span');
      node.className = className;
      node.textContent = '−2 ↓';
      parent.append(node);
      const color = getComputedStyle(node).color;
      node.remove();
      return color;
    };
    const rgbToHex = (rgb) => {
      const channels = rgb.match(/[\\d.]+/g).slice(0, 3).map((value) => Math.round(Number(value)));
      return `#${channels.map((value) => value.toString(16).padStart(2, '0')).join('')}`.toUpperCase();
    };
    return {
      secondaryLight: root.getPropertyValue('--text-secondary-light').trim(),
      brassText: root.getPropertyValue('--brass-text').trim(),
      dangerOnInk: root.getPropertyValue('--danger-on-ink').trim(),
      dangerOnLight: root.getPropertyValue('--danger-on-light').trim(),
      decorativeBrass: root.getPropertyValue('--brass').trim(),
      archiveBackground: getComputedStyle(body).backgroundColor,
      archiveSecondary: getComputedStyle(archive.querySelector('#archive-range')).color,
      archiveBrass: getComputedStyle(archive.querySelector('.podium-medal')).color,
      negativeMovement: rgbToHex(sample('live-trend trend-down')),
      positiveMovement: rgbToHex(sample('live-trend trend-up'))
    };
  });

  const report = contrastPairs.map(([foreground, background, documented, minimum], index) => {
    const actual = contrastRatio(foreground, background);
    return {
      pair: index + 1,
      foreground,
      background,
      actual: Number(actual.toFixed(2)),
      documented,
      minimum,
      pass: actual >= minimum && Math.abs(actual - documented) < 0.015
    };
  });
  await testInfo.attach('chronicle-v4-31-pair-contrast-review.json', {
    body: JSON.stringify({ pairs: report, rendered }, null, 2),
    contentType: 'application/json'
  });

  expect(report).toHaveLength(31);
  expect(report.filter((pair) => !pair.pass)).toEqual([]);
  expect(rendered.secondaryLight).toBe('#62665F');
  expect(rendered.brassText).toBe('#735A28');
  expect(rendered.dangerOnInk).toBe('#FBBF24');
  expect(rendered.dangerOnLight).toBe('#9A3412');
  expect(rendered.decorativeBrass).toBe('#B49A6A');
  expect(rendered.archiveBackground).toBe('rgb(243, 240, 232)');
  expect(rendered.archiveSecondary).toBe('rgb(98, 102, 95)');
  expect(rendered.archiveBrass).toBe('rgb(115, 90, 40)');
  expect(rendered.negativeMovement).toBe('#FBBF24');
  expect(rendered.positiveMovement).toBe('#66D19E');
});
