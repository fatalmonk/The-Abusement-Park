import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('Crystal Matchday has a responsive text-only hero, navigation and footer', async ({ page, baseURL }, info) => {
  const width = info.project.use.viewport.width;
  test.skip(![320, 390, 768, 1440].includes(width), 'Motion acceptance targets mobile, tablet and desktop.');
  const failedLocal = [];
  page.on('response', response => {
    if (response.status() >= 400 && new URL(response.url()).origin === new URL(baseURL).origin) {
      failedLocal.push(response.url());
    }
  });
  await page.goto('/');
  const hero = page.locator('.crystal-hero');
  await expect(hero).toBeVisible();
  await expect(hero.getByRole('heading', { name: /every point\s+is personal/i })).toBeVisible();
  await expect(hero.getByText('Every point. Every rivalry. Every season.')).toBeVisible();

  const points = hero.getByRole('group', { name: 'Matchday points' });
  await expect(points).toBeVisible();
  await expect(points.getByText('Season points')).toBeVisible();
  await expect(points.getByText('Season leader')).toBeVisible();
  const heroSize = await hero.boundingBox();
  expect(heroSize.height).toBeGreaterThan(0);
  await expect(page.locator('.motion-chapter')).toHaveCount(5);
  await expect(hero.locator('picture, img, canvas, video, [data-crystal-stage]')).toHaveCount(0);
  expect(failedLocal).toEqual([]);
  await expect(hero.getByRole('navigation', { name: 'Explore the league' }).getByRole('link')).toHaveCount(2);

  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  const actions = hero.locator('.crystal-actions a');
  await expect(actions).toHaveCount(3);
  await page.evaluate(() => document.fonts.ready);
  for (const action of await actions.all()) {
    const box = await action.boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(heroSize.x);
    expect(box.x + box.width).toBeLessThanOrEqual(heroSize.x + heroSize.width);
  }
  const copy = await hero.locator('.crystal-hero-copy').boundingBox();
  const readout = await points.boundingBox();
  if (width < 768) {
    expect(copy.y + copy.height).toBeLessThanOrEqual(readout.y);
    await expect(page.locator('.crystal-bottom-nav')).toBeVisible();
    await expect(page.locator('.crystal-bottom-nav').getByRole('link', { name: 'Home' })).toBeVisible();
    await expect(page.locator('.crystal-header-archive')).toBeVisible();
    await expect(page.locator('.crystal-desktop-nav')).toBeHidden();
  } else {
    expect(copy.x).toBeLessThan(readout.x);
    await expect(page.locator('.crystal-desktop-nav')).toBeVisible();
    await expect(page.locator('.crystal-desktop-nav').getByRole('link', { name: 'Archive' })).toBeVisible();
    await expect(page.locator('.crystal-bottom-nav')).toBeHidden();
  }
  await page.screenshot({ path: 'test-results/crystal-acceptance-' + width + '.png', animations: 'disabled' });

  const footer = page.locator('.crystal-footer');
  await footer.scrollIntoViewIfNeeded();
  await expect(footer).toBeVisible();
  const masthead = page.locator('.crystal-header');
  await expect(masthead).toHaveCSS('position', width >= 768 ? 'fixed' : 'relative');
  if (width >= 768) {
    expect(await masthead.evaluate(el => Math.round(el.getBoundingClientRect().top))).toBe(0);
  } else {
    await expect.poll(() => masthead.evaluate(el => el.getBoundingClientRect().bottom)).toBeLessThanOrEqual(0);
  }
  await expect(footer.getByRole('navigation', { name: 'Footer navigation' })).toBeVisible();
  await expect(footer.getByText(/Data sourced from Fantasy Premier League/)).toBeVisible();
  await expect(footer.getByText(/Independent fan project/)).toBeVisible();
  await expect(footer.getByText(String(new Date().getFullYear()))).toBeVisible();
  await expect(footer.getByRole('link', { name: /Back to top/i })).toHaveAttribute('href', '#motion-home');
  await expect(page.locator('#archive-view')).toHaveCount(0);

  const auditBuilder = new AxeBuilder({ page })
    .include('.crystal-header').include('.crystal-hero').include('.crystal-footer');
  if (width < 768) auditBuilder.include('.crystal-bottom-nav');
  const audit = await auditBuilder.withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  expect(audit.violations).toEqual([]);
});

test('the hero receives standings published immediately at app startup', async ({ page }) => {
  // Simulate the earliest possible delivery, with no second manager update.
  await page.route('**/scripts/app.js', route => route.fulfill({
    contentType: 'application/javascript',
    body: `window.dispatchEvent(new CustomEvent('crystal:standings', {
      detail: { currentEvent: 7, rows: [{ entry: 101, rank: 1, playerName: 'Test leader', season: 1234 }] }
    }));`
  }));
  await page.goto('/');
  await expect(page.locator('[data-crystal-hero-points]')).toHaveText('1,234');
  await expect(page.locator('[data-motion-leader]')).toHaveText('Test leader');
});

test('Legacy Archive URLs recover to Matchday Compare after async FPL hydration', async ({ page }, info) => {
  const width = info.project.use.viewport.width;
  test.skip(![320, 390, 768, 1440].includes(width), 'Motion acceptance targets mobile, tablet and desktop.');
  await page.goto('/?view=archive#live-compare');
  await expect(page).toHaveURL(/view=matchday#live-compare$/);
  await expect(page.locator('#live-compare')).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(100);
  await expect.poll(async () => page.locator('#live-compare').evaluate(
    el => Math.round(el.getBoundingClientRect().top)
  )).toBeLessThan(140);
  await expect(page.locator('#archive-view')).toHaveCount(0);
});

test('Mobile shortcuts open their intended live sections', async ({ page }, info) => {
  test.skip(info.project.use.viewport.width !== 390, 'Mobile shortcut layout targets 390px.');
  await page.goto('/');
  const shortcuts = page.getByRole('navigation', { name: 'Explore the league' });
  await shortcuts.getByRole('link', { name: /Insights/ }).click();
  await expect(page).toHaveURL(/#live-ownership$/);
  await expect(page.locator('#live-ownership')).toBeVisible();
});
