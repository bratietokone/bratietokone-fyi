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
