import type { Page } from '@playwright/test';
import { expect, publishedRoutes, test } from '../helpers/public-browser';

async function expectNoHorizontalOverflow(page: Page) {
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await expect.poll(() => page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    return Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - width;
  }), { message: 'Document must fit the viewport (one pixel rounding tolerance)' }).toBeLessThanOrEqual(1);
}

// The current CSS declares 340 px as the minimum supported page width.
for (const width of [340, 390, 768, 1440]) {
  for (const path of publishedRoutes) {
    test('layout fits ' + width + ' px: ' + path, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path, { waitUntil: 'load' });
      await expect(page.locator('main')).toBeVisible();
      await expectNoHorizontalOverflow(page);
    });
  }
}

test('expanded mobile navigation still fits the minimum supported width', async ({ page }) => {
  await page.setViewportSize({ width: 340, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Menu' }).click();
  await expect(page.getByRole('navigation', { name: 'Navigation' })).toBeVisible();
  await expectNoHorizontalOverflow(page);
});
