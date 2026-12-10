import { expect } from '@playwright/test';

export async function checkModeAssets(page, url) {
  const origin = new URL(url).origin;
  const images = new Set();
  const failures = [];
  const isLocal = request => new URL(request.url()).origin === origin;
  const isAsset = request => ['image', 'font', 'script', 'stylesheet'].includes(request.resourceType());
  const onResponse = response => {
    const request = response.request();
    if (!isLocal(request) || !isAsset(request)) return;
    if (request.resourceType() === 'image') {
      images.add(new URL(response.url()).pathname);
      if (!response.headers()['content-type']?.startsWith('image/')) failures.push(`Not an image: ${response.url()}`);
    }
    if (response.status() !== 200 && response.status() !== 304) failures.push(`${response.status()}: ${response.url()}`);
  };
  const onFailed = request => {
    if (isLocal(request) && isAsset(request)) failures.push(`${request.failure()?.errorText}: ${request.url()}`);
  };
  page.on('response', onResponse);
  page.on('requestfailed', onFailed);
  try {
    const response = await page.goto(url);
    expect(response.status()).toBe(200);
    const decodeImages = async () => {
      const audit = await page.locator('img[src]:visible').evaluateAll(async elements => {
        elements.forEach(image => { image.loading = 'eager'; });
        return Promise.all(elements.map(async image => {
          await image.decode().catch(() => {});
          return { path: new URL(image.src).pathname, width: image.naturalWidth, rootRelative: image.getAttribute('src').startsWith('/') };
        }));
      });
      expect(audit.length).toBeGreaterThan(0);
      expect(audit.filter(({ width, rootRelative }) => !width || !rootRelative)).toEqual([]);
      return audit;
    };
    await expect(page.locator('#matchday-title')).toBeVisible();
    const matchday = await decodeImages();
    expect(matchday.map(({ path }) => path)).toEqual(expect.arrayContaining([
      '/images/chronicle-player-field.webp', '/images/chronicle-match-action.webp', '/images/2016.png', '/images/fpllogo.png',
    ]));

    await page.getByRole('button', { name: 'Archive' }).click();
    await expect(page.getByRole('heading', { name: 'Roll of Honour' })).toBeVisible();
    await expect(page.locator('.history-plate img')).toHaveCount(8);
    await expect(page.locator('.history-plate-missing')).toHaveCount(10);
    await decodeImages();
    await page.locator('.history-card').first().click();
    const facsimile = page.locator('#lightbox-img');
    await expect(facsimile).toBeVisible();
    expect(await facsimile.evaluate(image => image.naturalWidth)).toBeGreaterThan(0);
    await page.keyboard.press('Escape');
    await page.locator('.history-card').last().click();
    await expect(page.locator('#lightbox-error')).toBeVisible();
    expect(await facsimile.getAttribute('src')).toBeNull();
    await page.keyboard.press('Escape');

    const image = await page.locator('meta[property="og:image"]').getAttribute('content');
    const social = await page.request.get(new URL(new URL(image).pathname, origin).href);
    expect(social.status()).toBe(200);
    expect(social.headers()['content-type']).toMatch(/^image\//);
    expect(images).toContain('/images/chronicle-vintage-ball.webp');
    expect(failures).toEqual([]);
  } finally {
    page.off('response', onResponse);
    page.off('requestfailed', onFailed);
  }
}

export async function checkEditorialLayout(page) {
  await page.getByRole('button', { name: 'Matchday' }).click();
  await expect(page.locator('#matchday-title')).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const lead = await page.locator('.matchday-lead').evaluate(element => ({
    font: window.getComputedStyle(element.querySelector('h2')).fontFamily.split(',')[0],
    loaded: [...document.fonts].some(face => face.family === 'Newsreader' && face.status === 'loaded'),
    rule: window.getComputedStyle(element).borderInlineStartColor,
    ruleWidth: window.getComputedStyle(element).borderInlineStartWidth,
    aboveStandings: element.getBoundingClientRect().bottom < document.querySelector('#live-widget-content').getBoundingClientRect().top,
  }));
  expect(lead).toEqual({ font: 'Newsreader', loaded: true, rule: 'rgb(181, 43, 50)', ruleWidth: '4px', aboveStandings: true });
  await page.getByRole('button', { name: 'Archive' }).click();
  await expect(page.locator('#archive-view')).toBeVisible();
  const mobile = page.viewportSize().width <= 640;
  for (const grid of ['#podium', '#history', '#awards-shame']) {
    const geometry = await page.locator(grid).evaluate(element => {
      const cards = Array.from(element.children, card => card.getBoundingClientRect());
      return {
        rows: new Set(cards.map(card => card.top)).size,
        columns: window.getComputedStyle(element).gridTemplateColumns.split(' ').length,
        count: cards.length,
      };
    });
    if (mobile) {
      expect(geometry.columns, grid).toBe(1);
      expect(geometry.rows, grid).toBe(geometry.count);
    } else {
      expect(geometry.columns, grid).toBeGreaterThan(1);
    }
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(page.viewportSize().width);
}
