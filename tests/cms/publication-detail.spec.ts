import { expect, test } from '../helpers/cms-browser';

test('publication detail routes render localized data, SEO and safe news targets', async ({ page, request }) => {
  // The collection-sources scenario publishes the English records before
  // this scenario; fixed Russian and older article fixtures already exist.
  const main = page.locator('main');
  for (const [prefix, lang] of [['', 'en'], ['/ru', 'ru']] as const) {
    for (const kind of ['articles', 'news']) {
      const path = prefix + '/' + kind + '/cms-created/';
      const response = await page.goto(path);
      expect(response?.status()).toBe(200);
      await expect(page.locator('html')).toHaveAttribute('lang', lang);
      await expect(main.getByRole('heading', { level: 1 })).toHaveText('CMS ' + (lang === 'en' ? 'published ' : 'Russian ') + (kind === 'articles' ? 'article' : 'news'));
      await expect(main.locator('time[datetime]').first()).toBeVisible();
      await expect(page.locator('meta[property="og:type"]')).toHaveAttribute('content', 'article');
      const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
      expect(new URL(canonical!).pathname).toBe(path);
      await expect(main.locator('a[href="' + prefix + '/publications/"]')).toBeVisible();
      if (kind === 'articles' && lang === 'ru') {
        await expect(main.getByRole('list', { name: 'Теги' })).toContainText('Test');
      }
      if (kind === 'news') {
        const target = main.locator('[data-news-target]');
        await expect(target).toHaveAttribute('href', lang === 'en' ? 'https://example.invalid/cms-news' : '/ru/articles/cms-created/');
        if (lang === 'ru') {
          await target.click();
          await expect(page).toHaveURL(/\/ru\/articles\/cms-created\/$/);
          await expect(main.getByRole('heading', { level: 1 })).toHaveText('CMS Russian article');
        }
      }
      expect((await request.get(prefix + '/' + kind + '/cms-excluded-draft/', { maxRedirects: 0 })).status()).toBe(404);
      expect((await request.get(prefix + '/' + kind + '/not-present/', { maxRedirects: 0 })).status()).toBe(404);
    }
  }
  await page.goto('/articles/cms-older/');
  await expect(page).toHaveTitle(/CMS older article SEO/);
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', 'Synthetic article SEO description');
  await expect(main.getByRole('heading', { name: 'CMS article body' })).toBeVisible();
  await expect(main.locator('strong')).toHaveText('formatted');
  await expect(main).toContainText('CMS test author');
  await expect(main).toContainText('Engineering');
  await expect(main.getByRole('list', { name: 'Tags' })).toContainText('Test');

  await page.goto('/cms-collection-sources/');
  await page.locator('#cms-recent').getByRole('link', { name: 'CMS published article' }).click();
  await expect(page).toHaveURL(/\/articles\/cms-created\/$/);
  await expect(main.getByRole('heading', { level: 1 })).toHaveText('CMS published article');
});
