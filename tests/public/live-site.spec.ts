import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Page, APIRequestContext } from '@playwright/test';
import { expect, test } from '../helpers/public-browser';
import { getEnabledLocales, localeConfig } from '../../src/i18n/config';
import { localePath } from '../../src/i18n/paths';
import { site } from '../../src/config/site';

const root = new URL('../../dist/', import.meta.url);
const dist = decodeURIComponent(root.pathname);
const enabled = getEnabledLocales();
// Read the actual settings independently of Astro's JSON bundler. Node
// ESM cannot load the production theme module's bare JSON import.
// Match the documented default mode/backgrounds when fields are absent.
const theme = JSON.parse(readFileSync(new URL('../../src/config/theme/theme.json', import.meta.url), 'utf8')) as {
  mode?: string;
  light?: { background?: string };
  dark?: { background?: string };
};
const expectedBackground = (scheme: 'light' | 'dark') =>
  theme[scheme]?.background ?? (scheme === 'dark' ? '#08090a' : '#ffffff');

// Enumerate the actual deployable index pages, not a fixed list of content
// slugs. Keep private admin and generated asset directories out of scope.
function routes(directory: string, parts: string[] = []): string[] {
  const result: string[] = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (parts.length === 0 && ['admin', '_astro'].includes(entry.name)) continue;
      result.push(...routes(join(directory, entry.name), [...parts, entry.name]));
    } else if (entry.isFile() && entry.name === 'index.html') {
      result.push(parts.length ? '/' + parts.map(encodeURIComponent).join('/') + '/' : '/');
    }
  }
  return result;
}
const published = routes(dist).sort();
for (const locale of enabled) {
  for (const path of ['/', '/services/', '/projects/', '/publications/']) {
    if (!published.includes(localePath(locale, path))) {
      throw new Error('Missing required built route: ' + localePath(locale, path));
    }
  }
}
function expectedLocale(path: string) {
  return enabled.find((locale) => localeConfig.locales[locale].prefix &&
    path.startsWith('/' + localeConfig.locales[locale].prefix + '/')) ?? localeConfig.defaultLocale;
}

async function checkLayout(page: Page, path: string, width: number) {
  await page.setViewportSize({ width, height: 900 });
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await expect.poll(() => page.evaluate(() =>
    Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) -
      document.documentElement.clientWidth), { message: path + ' overflows at ' + width + ' px' }).toBeLessThanOrEqual(1);
  // Hidden chrome is an intentional setting, not a missing-page error.
  const footer = page.locator('body > footer');
  if (await footer.count()) {
    const overflowing = await footer.evaluate((element) => {
      const width = document.documentElement.clientWidth;
      return Array.from(element.querySelectorAll('a, p, span, li, div')).filter((child) => {
        const rect = child.getBoundingClientRect();
        return rect.width > 0 && (rect.left < -1 || rect.right > width + 1);
      }).map((child) => child.tagName + ':' + (child.getAttribute('class') ?? ''));
    });
    expect(overflowing, path + ' footer overflow at ' + width + ' px').toEqual([]);
  }
}

async function checkLinks(page: Page, request: APIRequestContext, origin: string, seen: Set<string>) {
  const hrefs = await page.locator('a[href]:visible').evaluateAll((anchors) =>
    anchors.map((anchor) => anchor.getAttribute('href') ?? ''));
  for (const href of hrefs) {
    if (!href || href.startsWith('#')) continue;
    const url = new URL(href, page.url());
    if (url.origin !== origin && url.origin !== new URL(site.url).origin) continue;
    const target = url.pathname + url.search;
    if (seen.has(target)) continue;
    seen.add(target);
    const response = await request.get(origin + target, { maxRedirects: 0 });
    expect(response.status(), page.url() + ' links to ' + target).toBe(200);
  }
}

for (const path of published) {
  test('live route, links and responsive layout: ' + path, async ({ page, request, baseURL }, testInfo) => {
    const origin = new URL(baseURL!).origin;
    await page.emulateMedia({ colorScheme: 'light' });
    const response = await page.goto(path, { waitUntil: 'load' });
    expect(response?.status()).toBe(200);
    await expect(page.locator('main')).toBeVisible();
    await expect(page).toHaveTitle(/\S/);
    await expect(page.locator('html')).toHaveAttribute('lang', expectedLocale(path));
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /\S/);
    const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
    expect(canonical).toBeTruthy();
    // SEO permits an explicit canonical override, including an external URL.
    expect(['http:', 'https:']).toContain(new URL(canonical!).protocol);
    const expectedTheme = theme.mode === 'dark' ? 'dark' : 'light';
    await expect(page.locator('html')).toHaveAttribute('data-theme', expectedTheme);
    await expect(page.locator('html')).toHaveCSS('color-scheme', expectedTheme);
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', expectedBackground(expectedTheme));
    const seen = new Set<string>();
    const widths = testInfo.project.metadata.extendedViewports
      ? [1920, 1440, 768, 390, 340]
      : [1440, 768, 390, 340];
    for (const width of widths) {
      await checkLayout(page, path, width);
      await checkLinks(page, request, origin, seen);
    }
    const menu = page.locator('header[data-style] button[data-menu-toggle]');
    if (await menu.isVisible()) {
      await menu.click();
      await expect(menu).toHaveAttribute('aria-expanded', 'true');
      await expect(page.locator('header[data-style] nav[data-menu]')).toBeVisible();
      await checkLayout(page, path, 340);
      await checkLinks(page, request, origin, seen);
      await menu.click();
      await expect(menu).toHaveAttribute('aria-expanded', 'false');
    }
  });
}

test('live assets, admin exclusion and disabled locale roots', async ({ request }) => {
  for (const path of ['/favicon.ico', '/favicon-16x16.png', '/favicon-32x32.png',
    '/apple-touch-icon.png', '/sitemap-index.xml', '/licenses/README.txt']) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status(), path).toBe(200);
    expect((await response.body()).length, path).toBeGreaterThan(0);
  }
  const excluded = ['/admin/', '/admin/index.html'];
  for (const locale of Object.keys(localeConfig.locales) as (keyof typeof localeConfig.locales)[]) {
    if (!enabled.includes(locale) && localeConfig.locales[locale].prefix) excluded.push(localePath(locale, '/'));
  }
  for (const path of excluded) {
    expect((await request.get(path, { maxRedirects: 0 })).status(), path).toBe(404);
  }
});

test('sitemap, home canonical and blog feed use the same public origin', async ({ request, page }) => {
  const index = await request.get('/sitemap-index.xml');
  expect(index.ok()).toBeTruthy();
  const sitemapLocation = (await index.text()).match(/<loc>([^<]+)<\/loc>/)?.[1];
  expect(sitemapLocation).toBeTruthy();
  const siteOrigin = new URL(sitemapLocation!).origin;
  const sitemap = await request.get(new URL(sitemapLocation!).pathname);
  expect(sitemap.ok()).toBeTruthy();
  expect(await sitemap.text()).toContain('<loc>' + siteOrigin + '/</loc>');

  await page.goto('/');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', siteOrigin + '/');
  const rss = await request.get('/blog/rss.xml');
  expect(rss.ok()).toBeTruthy();
  const xml = await rss.text();
  expect(xml).toContain('<link>' + siteOrigin + '/blog/</link>');
  expect(xml).toContain('href="' + siteOrigin + '/blog/rss.xml" rel="self"');
});

test('English header opens Blog and the legacy Publications page keeps its own URL', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const header = page.locator('header#header');
  const blog = header.getByRole('link', { name: 'Blog', exact: true });
  await expect(blog).toHaveAttribute('href', '/blog/');
  await expect(header.locator('a[href="/publications/"]')).toHaveCount(0);
  await blog.click();
  await expect(page).toHaveURL(/\/blog\/$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Blog' })).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await header.getByRole('button', { name: 'Menu' }).click();
  await expect(blog).toBeVisible();
  await blog.click();
  await expect(page).toHaveURL(/\/blog\/$/);

  const response = await page.goto('/publications/');
  expect(response?.status()).toBe(200);
  expect(response?.request().redirectedFrom()).toBeNull();
  await expect(page).toHaveURL(/\/publications\/$/);
  await expect(page.getByRole('heading', { name: 'Publications', exact: true }).first()).toBeVisible();
});
