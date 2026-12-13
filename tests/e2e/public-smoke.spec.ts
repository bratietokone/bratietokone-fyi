import { expect, publishedRoutes, test } from '../helpers/public-browser';

for (const path of publishedRoutes) {
  test('published page responds and renders: ' + path, async ({ page }) => {
    const response = await page.goto(path, { waitUntil: 'load' });
    expect(response?.status()).toBe(200);
    await expect(page.locator('main')).toBeVisible();
    await expect(page).toHaveTitle(/\S/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /\S/);
    const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
    expect(canonical).toBeTruthy();
    expect(new URL(canonical!).pathname).toBe(path);
  });
}

test('published output includes icons, sitemap and notices, but no admin', async ({ request }) => {
  for (const path of [
    '/favicon.ico',
    '/favicon-16x16.png',
    '/favicon-32x32.png',
    '/apple-touch-icon.png',
    '/sitemap-index.xml',
    '/licenses/README.txt',
  ]) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status(), path).toBe(200);
    expect((await response.body()).length, path).toBeGreaterThan(0);
  }
  for (const path of ['/admin/', '/admin/index.html', '/ru/']) {
    expect((await request.get(path, { maxRedirects: 0 })).status(), path).toBe(404);
  }
});
