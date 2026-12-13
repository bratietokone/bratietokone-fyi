import { expect, test } from '@playwright/test';

const publishedRoutes = ['/', '/projects/', '/publications/', '/services/', '/about/'];

test.beforeEach(async ({ context, baseURL }) => {
  if (!baseURL) throw new Error('A loopback test baseURL is required');
  const origin = new URL(baseURL).origin;
  // Browser tests must not load resources from the live site or third parties.
  await context.route('**/*', (route) =>
    new URL(route.request().url()).origin === origin
      ? route.continue()
      : route.abort(),
  );
});

for (const path of publishedRoutes) {
  test('published page responds and renders: ' + path, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));

    const response = await page.goto(path, { waitUntil: 'load' });
    expect(response?.status()).toBe(200);
    await expect(page.locator('main')).toBeVisible();
    await expect(page).toHaveTitle(/\S/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /\S/);
    const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
    expect(canonical).toBeTruthy();
    expect(new URL(canonical!).pathname).toBe(path);
    expect(errors).toEqual([]);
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
    const response = await request.get(path);
    expect(response.status(), path).toBe(200);
    expect((await response.body()).length, path).toBeGreaterThan(0);
  }
  for (const path of ['/admin/', '/admin/index.html', '/ru/']) {
    expect((await request.get(path)).status(), path).toBe(404);
  }
});
