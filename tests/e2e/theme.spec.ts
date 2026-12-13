import type { Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { expect, test } from '../helpers/public-browser';

// Playwright runs under Node ESM rather than Astro's JSON bundler.
const themeConfig = JSON.parse(readFileSync(new URL('../../src/config/theme/theme.json', import.meta.url), 'utf8')) as typeof import('../../src/config/theme/theme.json');

type Scheme = 'light' | 'dark';

async function expectTheme(page: Page, scheme: Scheme) {
  const root = page.locator('html');
  await expect(root).toHaveAttribute('data-theme', scheme);
  await expect(root).toHaveCSS('color-scheme', scheme);
  if (scheme === 'dark') await expect(root).toHaveClass(/(?:^|\s)dark(?:\s|$)/);
  else await expect(root).not.toHaveClass(/(?:^|\s)dark(?:\s|$)/);
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', themeConfig[scheme].background);
}

async function toggleTheme(page: Page) {
  // The pinned upstream toggle is a custom element; wait for its listener.
  await page.evaluate(() => customElements.whenDefined('aw-theme-toggle').then(() => undefined));
  const toggle = page.getByRole('banner').getByRole('button', {
    name: 'Toggle light and dark theme',
  });
  await expect(toggle).toHaveCount(1);
  await toggle.click();
}

test('system theme follows OS changes before a visitor override', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  await expectTheme(page, 'dark');
  expect(await page.evaluate(() => localStorage.getItem('theme'))).toBeNull();

  await page.emulateMedia({ colorScheme: 'light' });
  await expectTheme(page, 'light');
  await page.emulateMedia({ colorScheme: 'dark' });
  await expectTheme(page, 'dark');
  expect(await page.evaluate(() => localStorage.getItem('theme'))).toBeNull();
});

for (const [label, viewport] of [
  ['desktop', { width: 1440, height: 900 }],
  ['mobile', { width: 390, height: 844 }],
] as const) {
  test(label + ' theme toggle persists across reload, navigation and OS changes', async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/');
    await expectTheme(page, 'light');

    await toggleTheme(page);
    await expectTheme(page, 'dark');
    expect(await page.evaluate(() => localStorage.getItem('theme'))).toBe('dark');
    await page.reload();
    await expectTheme(page, 'dark');
    await page.goto('/about/');
    await expectTheme(page, 'dark');

    await toggleTheme(page);
    await expectTheme(page, 'light');
    expect(await page.evaluate(() => localStorage.getItem('theme'))).toBe('light');
    await page.emulateMedia({ colorScheme: 'dark' });
    await expectTheme(page, 'light');
    await page.reload();
    await expectTheme(page, 'light');

    await page.evaluate(() => localStorage.removeItem('theme'));
    await page.reload();
    await expectTheme(page, 'dark');
  });
}

test('header and footer display the correct logo variant and configured size', async ({ page }) => {
  await page.goto('/');
  await expectTheme(page, 'light');

  // Baseline settings: light image with inverted dark fallback,
  // large header logo (48 px) and explicit 32 px footer logo.
  const scopes = [
    { container: page.getByRole('banner'), height: '48px' },
    { container: page.getByRole('contentinfo'), height: '32px' },
  ];
  for (const scheme of ['light', 'dark'] as const) {
    await expectTheme(page, scheme);
    for (const { container, height } of scopes) {
      const current = container.locator('.site-theme-logo__' + scheme);
      const other = container.locator('.site-theme-logo__' + (scheme === 'light' ? 'dark' : 'light'));
      await expect(current).toBeVisible();
      await expect(other).toHaveCount(1);
      await expect(other).toBeHidden();
      await expect(current).toHaveAttribute('src', '/images/bratietokone_logo.png');
      await expect(current).toHaveCSS('height', height);
      await expect(current).toHaveCSS('filter', scheme === 'dark' ? 'invert(1)' : 'none');
      await expect.poll(() => current.evaluate((image) =>
        (image as HTMLImageElement).complete && (image as HTMLImageElement).naturalWidth > 0,
      )).toBe(true);
    }
    if (scheme === 'light') await toggleTheme(page);
  }
});
