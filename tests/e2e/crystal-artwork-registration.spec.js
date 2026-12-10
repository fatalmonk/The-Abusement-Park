import { expect, test } from '@playwright/test';

// Root-cause regression: image cropping and independently positioned overlays
// previously drifted apart when the viewport changed.
test('AP heritage mark and AFC trophy engraving stay registered on resize', async ({ page }) => {
  const sizes = [320, 390, 768, 1024, 1280, 1440, 1920, 390, 1440];
  const registrations = { mobile: [], desktop: [] };
  for (const width of sizes) {
    await page.setViewportSize({ width, height: width < 768 ? 844 : 900 });
    if (width === sizes[0]) await page.goto('/');
    // Let resize media queries, container units, and layout settle before geometry reads.
    await page.evaluate(() => new Promise(resolve => window.requestAnimationFrame(() => window.requestAnimationFrame(resolve))));
    await expect(page.locator('.crystal-wordmark .heritage-crest')).toHaveText('AP');
    await expect(page.locator('.crystal-footer-lockup > span')).toHaveText('AP');
    const artwork = page.locator('.crystal-artwork-content');
    const image = artwork.locator('.crystal-still img');
    const emblem = artwork.locator('.crystal-ball-emblem');
    const engraving = artwork.locator('.crystal-plinth-engraving');
    await expect(artwork).toBeVisible();
    await expect(image).toBeVisible();
    // Picture source selection is asynchronous when media queries change.
    await expect.poll(() => image.evaluate(element => element.complete && element.naturalWidth > 0)).toBe(true);
    await expect(emblem).toBeVisible();
    await expect(engraving).toBeVisible();
    await expect(engraving).toHaveText('AFC 2026/27');
    await expect(engraving.locator('span')).toHaveCount(1);
    await expect(engraving.locator('strong')).toHaveCount(0);
    await expect(engraving.locator('span')).toBeVisible();
    const engravedStyle = await engraving.locator('span').evaluate(el => {
      const style = window.getComputedStyle(el);
      const box = el.getBoundingClientRect();
      return { height: box.height, fontSize: parseFloat(style.fontSize), textShadow: style.textShadow, whiteSpace: style.whiteSpace };
    });
    expect(engravedStyle.height).toBeLessThan(engravedStyle.fontSize * 1.7);
    expect(engravedStyle.whiteSpace).toBe('nowrap');
    expect(engravedStyle.textShadow).not.toBe('none');
    const geometry = await page.evaluate(() => {
      const rect = s => document.querySelector(s)?.getBoundingClientRect();
      const art = rect('.crystal-artwork-content');
      const emblem = rect('.crystal-artwork-content .crystal-ball-emblem');
      const engraving = rect('.crystal-artwork-content .crystal-plinth-engraving');
      const image = document.querySelector('.crystal-artwork-content .crystal-still img');
      const nav = rect('.crystal-feature-nav');
      const brandHeading = document.querySelector('.crystal-brand-copy h1');
      const title = rect('.crystal-hero-copy h2');
      const badge = rect('.crystal-chip-left');
      const bars = rect('.crystal-floating-bars');
      const badgeVisible = badge && badge.width > 0 && badge.height > 0;
      const collision = badgeVisible && title.left < badge.right && title.right > badge.left && title.top < badge.bottom && title.bottom > badge.top;
      return {
        pageWidth: document.documentElement.scrollWidth, viewport: window.innerWidth,
        brandFontPx: parseFloat(window.getComputedStyle(brandHeading).fontSize),
        artAspect: art.width / art.height, imgAspect: image.naturalWidth / image.naturalHeight,
        emblemX: (emblem.x + emblem.width / 2 - art.x) / art.width,
        emblemY: (emblem.y + emblem.height / 2 - art.y) / art.height,
        engravingX: (engraving.x + engraving.width / 2 - art.x) / art.width,
        collision: Boolean(collision),
        overlayCollision: Boolean(badgeVisible && bars && bars.width > 0 && badge.left < bars.right && badge.right > bars.left && badge.top < bars.bottom && badge.bottom > bars.top),
        navWidth: nav.width,
        lionLoaded: document.querySelector('.crystal-ball-emblem').naturalWidth > 0,
      };
    });
    expect(geometry.pageWidth).toBeLessThanOrEqual(geometry.viewport);
    expect(geometry.navWidth).toBeGreaterThan(220);
    expect(geometry.brandFontPx).toBeLessThanOrEqual(width < 768 ? 14 : 18);
    expect(geometry.lionLoaded).toBe(true);
    expect(Math.abs(geometry.artAspect - geometry.imgAspect)).toBeLessThan(0.025);
    expect(geometry.emblemX).toBeGreaterThan(0.2);
    expect(geometry.emblemX).toBeLessThan(0.85);
    expect(geometry.emblemY).toBeGreaterThan(0.1);
    expect(geometry.emblemY).toBeLessThan(0.9);
    expect(geometry.collision).toBe(false);
    expect(geometry.overlayCollision).toBe(false);
    registrations[width < 768 ? 'mobile' : 'desktop'].push(geometry);
  }
  for (const group of Object.values(registrations)) {
    const first = group[0];
    for (const value of group.slice(1)) {
      expect(Math.abs(value.emblemX - first.emblemX)).toBeLessThan(0.012);
      expect(Math.abs(value.emblemY - first.emblemY)).toBeLessThan(0.012);
      expect(Math.abs(value.engravingX - first.engravingX)).toBeLessThan(0.012);
    }
  }
});
