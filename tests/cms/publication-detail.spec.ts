import { expect, test } from '../helpers/cms-browser';

test('publication detail routes render localized data, SEO and safe news targets', async ({ page, request }) => {
  // Only preinstalled, published fixtures are used here. This scenario
  // must pass even if the collection editor test fails or is not selected.
  const main = page.locator('main');
  for (const [prefix, lang] of [['', 'en'], ['/ru', 'ru']] as const) {
    for (const kind of ['articles', 'news']) {
      const slug = lang === 'ru' ? 'cms-created' : kind === 'articles' ? 'cms-older' : 'cms-detail';
      const title = lang === 'ru' ? 'CMS Russian ' + (kind === 'articles' ? 'article' : 'news')
        : kind === 'articles' ? 'CMS older article' : 'CMS reference news';
      const path = prefix + '/' + kind + '/' + slug + '/';
      const response = await page.goto(path, { waitUntil: 'domcontentloaded', timeout: 30000 });
      expect(response?.status()).toBe(200);
      await expect(page.locator('html')).toHaveAttribute('lang', lang);
      await expect(main.getByRole('heading', { level: 1 })).toHaveText(title);
      await expect(main.locator('time[datetime]').first()).toBeVisible();
      await expect(page.locator('meta[property="og:type"]')).toHaveAttribute('content', 'article');
      const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
      expect(new URL(canonical!).pathname).toBe(path);
      await expect(main.locator('a[href="' + prefix + '/publications/"]')).toBeVisible();
      if (kind === 'articles' && lang === 'ru') {
        await expect(main.getByRole('list', { name: 'Теги' })).toContainText('Тест');
        await expect(main).toContainText('Инженерия');
      }
      if (kind === 'news') {
        const target = main.locator('[data-news-target]');
        await expect(target).toHaveAttribute('href', lang === 'en' ? 'https://example.invalid/cms-reference-news' : '/ru/articles/cms-created/');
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
  await page.locator('#cms-news').getByRole('link', { name: 'CMS reference news' }).click();
  await expect(page).toHaveURL(/\/news\/cms-detail\/$/);
  await expect(main.getByRole('heading', { level: 1 })).toHaveText('CMS reference news');
});
