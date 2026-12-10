import { expect, test } from '@playwright/test';

test('Crystal Matchday reduces motion and retains static rendering', async ({ page }, info) => {
  const width = info.project.use.viewport.width;
  test.skip(![390, 1440].includes(width), 'Review at 390px and 1440px.');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('.crystal-still img')).toBeVisible();
  await expect(page.locator('.crystal-webgl')).toBeHidden();
  const img = page.locator('.crystal-still img');
  await img.evaluate(async element => element.decode());
  expect(await img.evaluate(element => element.naturalWidth)).toBeGreaterThan(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await expect(page.getByRole('link', { name: /Explore the league/ })).toHaveAttribute('href', '#live-widget-section');
});

test('Progressive WebGL scene does not break page rendering', async ({ page }, info) => {
  const width = info.project.use.viewport.width;
  test.skip(![390, 1440].includes(width), 'Review at 390px and 1440px.');
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  await expect(page.locator('[data-crystal-stage]')).toBeVisible();
  await expect(page.locator('.crystal-still img')).toHaveAttribute('alt', '');
  await page.waitForTimeout(400);
  const state = await page.locator('[data-crystal-stage]').getAttribute('class');
  expect(state).toMatch(/crystal-rendered|crystal-static|crystal-stage/);
  expect(errors).toEqual([]);
  await expect(page.locator('#live-widget-content')).toBeVisible();
});
