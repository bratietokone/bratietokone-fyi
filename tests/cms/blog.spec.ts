import { expect, test } from '../helpers/cms-browser';

test('blog links to existing localized details in date order without showing hidden items', async ({ page }) => {
  await page.goto('/blog/');
  await expect(page.getByRole('heading', { name: 'Blog', exact: true })).toBeVisible();
  const feed = page.locator('[data-blog-entries]');
  const titles = await feed.getByRole('link').allTextContents();
  expect(titles).toContain('CMS older article');
  expect(titles).toContain('CMS reference news');
  expect(titles.indexOf('CMS older article')).toBeLessThan(titles.indexOf('CMS reference news'));
  await expect(feed).not.toContainText(/archived|undated draft|excluded draft|CMS Russian/);
  const recent = feed.getByRole('link', { name: 'CMS reference news' });
  await expect(recent).toHaveAttribute('href', '/news/cms-detail/');
  await recent.click();
  await expect(page.getByRole('heading', { name: 'CMS reference news', level: 1 })).toBeVisible();

  await page.goto('/ru/blog/');
  await expect(page.getByRole('heading', { name: 'Блог', exact: true })).toBeVisible();
  await expect(feed.getByRole('link', { name: 'CMS Russian article' })).toHaveAttribute('href', '/ru/articles/cms-created/');
  await expect(feed).not.toContainText('CMS reference news');
  expect((await page.goto('/publications/'))?.ok()).toBe(true);
});

test('blog type and video filters combine and reset in place', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/blog/');
  const feed = page.locator('[data-blog-entries]');
  const olderArticle = feed.getByRole('link', { name: 'CMS older article' });
  const referenceNews = feed.getByRole('link', { name: 'CMS reference news' });
  const inlineArticle = feed.getByRole('link', { name: 'CMS blog inline article' });
  const type = page.getByLabel('Publication type');
  const video = page.getByRole('checkbox', { name: 'With video only' });
  await expect(type).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await expect(olderArticle).toBeVisible();
  await expect(referenceNews).toBeVisible();
  await video.check();
  await expect(olderArticle).toBeHidden();
  await expect(inlineArticle).toBeVisible();
  await expect(referenceNews).toBeVisible(); // this fixture has a primary video
  await type.selectOption('news');
  await expect(inlineArticle).toBeHidden();
  await expect(referenceNews).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(olderArticle).toBeVisible();
  await expect(referenceNews).toBeVisible();
  await expect(page).toHaveURL(/\/blog\/$/);

  await page.goto('/ru/blog/');
  await expect(feed.getByRole('link', { name: 'CMS Russian news' })).toBeVisible();
  await page.getByRole('checkbox', { name: 'Только с видео' }).check();
  await expect(feed).toBeHidden();
  await expect(page.getByRole('status')).toHaveText('Нет публикаций с такими фильтрами.');
});

test.describe('blog without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('the complete static list is still available', async ({ page }) => {
    await page.goto('/blog/');
    await expect(page.getByLabel('Publication type')).toBeHidden();
    await expect(page.locator('[data-blog-entries]').getByRole('link', { name: 'CMS older article' })).toBeVisible();
    await expect(page.locator('[data-blog-entries]').getByRole('link', { name: 'CMS reference news' })).toBeVisible();
  });
});
