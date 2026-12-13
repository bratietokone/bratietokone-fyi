import type { Page } from '@playwright/test';
import { expect, publishedRoutes, test } from '../helpers/public-browser';

async function expectNoHorizontalOverflow(page: Page) {
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  try {
    await expect.poll(() => page.evaluate(() => {
      const width = document.documentElement.clientWidth;
      return Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - width;
    }), { message: 'Document must fit the viewport (one pixel rounding tolerance)' }).toBeLessThanOrEqual(1);
  } catch (error) {
    // Report layout offenders, not page content, to make CI failures actionable.
    const diagnostics = await page.evaluate(() => {
      const width = document.documentElement.clientWidth;
      return Array.from(document.querySelectorAll('body *')).flatMap((element) => {
        const rect = element.getBoundingClientRect();
        return rect.width && (rect.right > width + 1 || rect.left < -1)
          ? [{ tag: element.tagName, id: element.id, classes: element.getAttribute('class'),
               left: Math.round(rect.left), right: Math.round(rect.right), width: Math.round(rect.width) }]
          : [];
      }).slice(0, 15);
    });
    console.error('Horizontal overflow diagnostics:', JSON.stringify(diagnostics));
    throw error;
  }
}

async function expectMobileHeaderFits(page: Page) {
  const header = page.getByRole('banner');
  const logo = header.locator('.site-theme-logo img:visible');
  const theme = header.getByRole('button', { name: 'Toggle light and dark theme' });
  const menu = header.getByRole('button', { name: 'Menu' });
  for (const control of [logo, theme, menu]) await expect(control).toBeVisible();

  const width = await page.evaluate(() => document.documentElement.clientWidth);
  const boxes = await Promise.all([logo, theme, menu].map((control) => control.boundingBox()));
  for (const box of boxes) {
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(width + 1);
    expect(box!.width).toBeGreaterThan(0);
  }
  expect(boxes[0]!.x + boxes[0]!.width).toBeLessThanOrEqual(boxes[1]!.x + 1);
  expect(boxes[1]!.x + boxes[1]!.width).toBeLessThanOrEqual(boxes[2]!.x + 1);
  for (const box of boxes.slice(1)) {
    expect(box!.width).toBeGreaterThanOrEqual(40);
    expect(box!.height).toBeGreaterThanOrEqual(40);
  }
}

// The current CSS declares 340 px as the minimum supported page width.
for (const width of [340, 390, 768, 1440]) {
  for (const path of publishedRoutes) {
    test('layout fits ' + width + ' px: ' + path, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path, { waitUntil: 'load' });
      await expect(page.locator('main')).toBeVisible();
      await expectNoHorizontalOverflow(page);
      const footer = page.getByRole('contentinfo');
      await expect(footer).toBeVisible();
      const bounds = await footer.evaluate((element) => {
        const viewport = document.documentElement.clientWidth;
        const overflowing = Array.from(element.querySelectorAll('a, p, span, li, div')).filter((child) => {
          const box = child.getBoundingClientRect();
          return box.width > 0 && (box.left < -1 || box.right > viewport + 1);
        });
        return overflowing.map((child) => child.tagName + ':' + (child.getAttribute('class') ?? ''));
      });
      expect(bounds, 'Footer elements must remain within the viewport').toEqual([]);
    });
  }
}

test('expanded mobile navigation still fits the minimum supported width', async ({ page }) => {
  await page.setViewportSize({ width: 340, height: 844 });
  await page.goto('/');
  await expectMobileHeaderFits(page);
  await page.getByRole('button', { name: 'Menu' }).click();
  await expect(page.getByRole('navigation', { name: 'Navigation' })).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await expectMobileHeaderFits(page);
});
