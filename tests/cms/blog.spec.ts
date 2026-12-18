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

test.describe('blog topics without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('topic feeds stay in their locale and exclude hidden publications', async ({ page, request }) => {
    await page.goto('/blog/');
    const topics = page.getByRole('navigation', { name: 'Browse blog topics' });
    await expect(topics.getByRole('link', { name: 'Engineering' })).toHaveAttribute('href', '/blog/category/engineering/');
    await expect(topics.getByRole('link', { name: 'CMS hidden topic' })).toHaveCount(0);
    expect((await request.get('/blog/category/cms-hidden-topic/')).status()).toBe(404);

    await topics.getByRole('link', { name: 'Engineering' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Engineering' })).toBeVisible();
    await expect(topics.getByRole('link', { name: 'Engineering' })).toHaveAttribute('aria-current', 'page');
    const feed = page.locator('[data-blog-entries]');
    await expect(feed.getByRole('link', { name: 'CMS older article' })).toBeVisible();
    await expect(feed).not.toContainText(/CMS reference news|CMS taxonomy|archived|draft|CMS Russian/);
    await topics.getByRole('link', { name: 'Test', exact: true }).click();
    await expect(page).toHaveURL(/\/blog\/tag\/test\/$/);
    await expect(feed.getByRole('link', { name: 'CMS older article' })).toBeVisible();
    await topics.getByRole('link', { name: 'All publications' }).click();
    await expect(feed.getByRole('link', { name: 'CMS reference news' })).toBeVisible();

    await page.goto('/ru/blog/tag/test/');
    await expect(page.getByRole('heading', { level: 1, name: 'Тест' })).toBeVisible();
    await expect(feed.getByRole('link', { name: 'CMS Russian article' })).toHaveAttribute('href', '/ru/articles/cms-created/');
    await expect(feed).not.toContainText('CMS older article');
    const ruTopics = page.getByRole('navigation', { name: 'Темы блога' });
    await expect(ruTopics.getByRole('link', { name: 'Инженерия' })).toHaveAttribute('href', '/ru/blog/category/engineering/');
    await expect(ruTopics.getByRole('link', { name: 'Все публикации' })).toHaveAttribute('href', '/ru/blog/');
  });
});

test.describe('blog series without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('series keep editorial order and link between the blog and publications', async ({ page, request }) => {
    await page.goto('/blog/');
    const enSeries = page.getByRole('navigation', { name: 'Series', exact: true });
    await expect(enSeries.getByRole('link', { name: 'CMS hidden series' })).toHaveCount(0);
    expect((await request.get('/blog/series/cms-hidden-series/')).status()).toBe(404);
    await enSeries.getByRole('link', { name: 'CMS secondary series' }).click();
    await expect(page.getByRole('heading', { name: 'CMS secondary series', level: 1 })).toBeVisible();
    const members = page.locator('[data-series-publications]').getByRole('link');
    await expect(members).toHaveText(['CMS older article', 'CMS reference news']);
    await members.first().click();
    await page.getByRole('navigation', { name: 'Series: CMS secondary series' })
      .getByRole('link', { name: 'CMS secondary series' }).click();
    await expect(page).toHaveURL(/\/blog\/series\/cms-secondary\/$/);

    await page.goto('/ru/blog/');
    const ruSeries = page.getByRole('navigation', { name: 'Серии', exact: true });
    await expect(ruSeries.getByRole('link', { name: 'CMS secondary series' })).toHaveCount(0);
    await ruSeries.getByRole('link', { name: 'Русская серия' }).click();
    await expect(page).toHaveURL(/\/ru\/blog\/series\/cms-secondary\/$/);
    await expect(members).toHaveText(['CMS Russian news', 'CMS Russian article']);
    await expect(page.getByRole('link', { name: 'Все публикации' })).toHaveAttribute('href', '/ru/blog/');
  });
});
