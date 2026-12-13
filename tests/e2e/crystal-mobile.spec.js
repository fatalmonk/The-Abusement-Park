import { expect, test } from '@playwright/test';

for (const mode of ['reduce', 'no-preference']) {
  test('Text points respect motion preference: ' + mode, async ({ page }, info) => {
    test.skip(![390, 1440].includes(info.project.use.viewport.width), 'Review at 390px and 1440px.');
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.emulateMedia({ reducedMotion: mode });
    await page.route('**/api/standings', route => route.fulfill({ json: {
      standings: { results: [{ entry: 101, rank: 1, last_rank: 1, total: 1284, player_name: 'Alex Test', entry_name: 'Alpha FC' }] },
      new_entries: { results: [] }, meta: { currentEvent: 16, freshness: 'fresh' }
    } }));
    await page.route('**/api/war-room/manager/**', route => route.fulfill({ json: {
      entry: 101, event: 16, metrics: { season: 1284, picksKnown: true, squad: [] }
    } }));
    await page.goto('/');
    const points = page.locator('[data-crystal-hero-points]');
    await expect(points).toBeVisible();
    await expect(points).toHaveText('1,284');
    await expect(page.locator('.crystal-points [data-crystal-gw]')).toHaveText('GW 16');
    expect(await points.evaluate(node => window.getComputedStyle(node).animationName))
      .toBe(mode === 'reduce' ? 'none' : 'crystal-points-reveal');
    await expect(page.getByRole('link', { name: /Explore the league/ })).toHaveAttribute('href', '#live-widget-section');
    await expect(page.locator('#live-widget-content')).toBeVisible();
    expect(errors).toEqual([]);
  });
}
