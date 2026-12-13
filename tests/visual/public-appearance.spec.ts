import type { Page } from '@playwright/test';
import { expect, publishedRoutes, test } from '../helpers/public-browser';
import { readFileSync } from 'node:fs';

// Use Node ESM filesystem loading, as in the existing theme regression test.
const scenarios = JSON.parse(readFileSync(new URL('./scenarios.json', import.meta.url), 'utf8')) as typeof import('./scenarios.json');

type Theme = 'light' | 'dark';

if (JSON.stringify(scenarios.routes.map(({ path }) => path)) !== JSON.stringify(publishedRoutes)) {
  throw new Error('Visual cases must cover every public route');
}

async function settle(page: Page) {
  // The full page contains offscreen lazy images. Request them before
  // comparing; keep all layout and visibility rules intact.
  await page.evaluate(async () => {
    for (const image of document.images) image.loading = 'eager';
    await document.fonts.ready;
    // The footer renders a server-side year. Normalize only that token,
    // leaving text, layout and every other pixel available for comparison.
    for (const span of document.querySelectorAll('body > footer span')) {
      for (const node of span.childNodes) {
        if (node.nodeType === Node.TEXT_NODE) {
          node.textContent = node.textContent?.replace(/©\s+\d{4}\b/g, '© 2026') ?? '';
        }
      }
    }
  });
  await expect.poll(() => page.evaluate(() =>
    Array.from(document.images)
      .filter((image) => image.getClientRects().length > 0 && getComputedStyle(image).visibility !== 'hidden')
      .filter((image) => !image.complete || image.naturalWidth === 0)
      .map((image) => image.getAttribute('src')),
  ), { message: 'Visible images must be loaded before screenshot' }).toEqual([]);
  await page.mouse.move(0, 0);
  await page.evaluate(() => window.scrollTo(0, 0));
}

async function open(page: Page, path: string, viewport: { width: number; height: number }, theme: Theme) {
  await page.setViewportSize({ width: viewport.width, height: viewport.height });
  await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
  const response = await page.goto(path, { waitUntil: 'load' });
  expect(response?.status()).toBe(200);
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
  await expect(page.getByRole('banner')).toBeVisible();
  await expect(page.locator('main')).toBeVisible();
  await expect(page.getByRole('contentinfo')).toBeVisible();
}

for (const viewport of scenarios.viewports) {
  for (const theme of scenarios.themes as Theme[]) {
    for (const route of scenarios.routes) {
      const name = [route.name, viewport.name, theme].join('-');
      test(name, async ({ page }) => {
        await open(page, route.path, viewport, theme);
        await settle(page);
        await expect(page).toHaveScreenshot(name + '.png', { fullPage: true });
      });
    }
  }
}

const mobile = scenarios.viewports.find((viewport) => viewport.name === 'mobile')!;
for (const theme of scenarios.themes as Theme[]) {
  const name = 'home-mobile-' + theme + '-menu-open';
  test(name, async ({ page }) => {
    await open(page, '/', mobile, theme);
    const menu = page.getByRole('button', { name: 'Menu' });
    await menu.click();
    await expect(menu).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByRole('navigation', { name: 'Navigation' })).toBeVisible();
    await settle(page);
    await expect(page).toHaveScreenshot(name + '.png', { fullPage: true });
  });
}
