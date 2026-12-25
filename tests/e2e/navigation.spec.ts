import type { Locator, Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { expect, publishedRoutes, test } from '../helpers/public-browser';

// Playwright runs under Node ESM rather than Astro's JSON bundler.
const settings = JSON.parse(readFileSync(new URL('../../src/content/settings/en.json', import.meta.url), 'utf8')) as typeof import('../../src/content/settings/en.json');

const headerItems = settings.navigation.filter((item) => item.showInHeader);
const footerItems = settings.navigation.filter((item) => item.showInFooter);
const internalItems = headerItems.filter((item) => !item.external && !item.newTab && item.path !== '/');

async function expectNavigation(container: Locator, items: typeof headerItems) {
  for (const item of items) {
    const link = container.getByRole('link', { name: item.label, exact: true });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute('href', item.path);
  }
}

async function expectPath(page: Page, path: string) {
  await expect(page).toHaveURL((url) => url.pathname === path);
  await expect(page.locator('main')).toBeVisible();
}

test('desktop header follows configured navigation and returns home', async ({ page }) => {
  expect(internalItems.length).toBeGreaterThan(0);
  await page.goto('/');
  const header = page.getByRole('banner');
  const navigation = header.getByRole('navigation', { name: 'Navigation' });
  await expect(navigation).toBeVisible();
  await expect(navigation.getByRole('link')).toHaveCount(headerItems.length);
  await expectNavigation(navigation, headerItems);
  await expect(header.getByRole('button', { name: 'Menu' })).toBeHidden();

  for (const item of internalItems) {
    const link = navigation.getByRole('link', { name: item.label, exact: true });
    await link.click();
    await expectPath(page, item.path);
    await expect(link).toHaveClass(/(?:^|\s)text-link(?:\s|$)/);
    await expect(link).toHaveAttribute('aria-current', 'page');
    await expect(navigation.locator('[aria-current="page"]')).toHaveCount(1);
  }

  await header.locator('a[href="/"]').click();
  await expectPath(page, '/');
});

test('footer links navigate to their configured destinations', async ({ page }) => {
  const internal = footerItems.filter((item) => !item.external && !item.newTab && item.path !== '/');
  expect(internal.length).toBeGreaterThan(0);
  await page.goto('/');
  const footer = page.getByRole('contentinfo');
  await expectNavigation(footer, footerItems);

  for (const item of internal) {
    await footer.getByRole('link', { name: item.label, exact: true }).click();
    await expectPath(page, item.path);
  }
  await footer.locator('a[href="/"]').click();
  await expectPath(page, '/');
});

test('mobile menu opens, closes and supports keyboard activation and navigation', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const header = page.getByRole('banner');
  const menu = header.getByRole('button', { name: 'Menu' });
  const navigation = header.locator('nav[data-menu]');
  await expect(navigation).toHaveCount(1);
  await expect(menu).toBeVisible();
  await expect(menu).toHaveAttribute('aria-expanded', 'false');
  await expect(navigation).toBeHidden();

  await menu.click();
  await expect(menu).toHaveAttribute('aria-expanded', 'true');
  await expect(navigation).toBeVisible();
  await expectNavigation(navigation, headerItems);
  await menu.click();
  await expect(menu).toHaveAttribute('aria-expanded', 'false');
  await expect(navigation).toBeHidden();

  await menu.focus();
  await menu.press('Enter');
  await expect(menu).toHaveAttribute('aria-expanded', 'true');
  await expect(navigation).toBeVisible();
  await menu.press('Space');
  await expect(menu).toHaveAttribute('aria-expanded', 'false');
  await expect(navigation).toBeHidden();

  await menu.click();
  expect(internalItems.length).toBeGreaterThan(0);
  const target = internalItems[0]!;
  await navigation.getByRole('link', { name: target.label, exact: true }).click();
  await expectPath(page, target.path);
  await expect(menu).toHaveAttribute('aria-expanded', 'false');
  await expect(navigation).toBeHidden();
});

for (const path of publishedRoutes) {
  test('visible internal link destinations respond: ' + path, async ({ page, request, baseURL }) => {
    await page.goto(path);
    const origin = new URL(baseURL!).origin;
    const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
    const siteOrigin = new URL(canonical!).origin;
    const hrefs = await page.locator('a[href]:visible').evaluateAll((anchors) =>
      anchors.map((anchor) => anchor.getAttribute('href') ?? ''),
    );
    const targets = new Set<string>();
    for (const href of hrefs) {
      // Fragment-only controls and non-HTTP actions are not page destinations.
      if (!href || href.startsWith('#')) continue;
      const url = new URL(href, page.url());
      if (url.origin !== origin && url.origin !== siteOrigin) continue;
      targets.add(url.pathname + url.search);
    }
    expect(targets.size, 'Expected visible internal links').toBeGreaterThan(0);
    for (const target of targets) {
      // Resolve only the audited same-site path on the local server.
      const response = await request.get(origin + target, { maxRedirects: 0 });
      expect(response.status(), path + ' links to ' + target).toBe(200);
    }
  });
}
