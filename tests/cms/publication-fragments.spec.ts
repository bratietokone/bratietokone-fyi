import { expect, test } from '../helpers/cms-browser';

test.use({ javaScriptEnabled: false });

test('authored fragment links reach the same heading from the article and from news', async ({ page }) => {
  const article = '/articles/cms-older/';
  const section = '#cms-nested-heading';

  async function checkTarget() {
    await expect(page).toHaveURL(url => url.pathname === article && url.hash === section);
    await expect(page.locator('main h3:target')).toHaveText('CMS nested heading');
    await expect(page.locator('main h3:target')).toBeInViewport();
  }

  expect((await page.goto(article))?.status()).toBe(200);
  const ownLink = page.getByRole('link', { name: 'CMS jump to this article section' });
  await expect(ownLink).toHaveAttribute('href', section);
  await ownLink.click();
  await checkTarget();

  expect((await page.goto('/news/cms-detail/'))?.status()).toBe(200);
  const otherLink = page.getByRole('link', { name: 'CMS jump from news to the article section' });
  await expect(otherLink).toHaveAttribute('href', article + section);
  await otherLink.click();
  await checkTarget();
});
