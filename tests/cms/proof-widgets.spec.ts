import { readFile } from 'node:fs/promises';
import { expect, test, enterEditor, saveDocument } from '../helpers/cms-browser';
import type { APIRequestContext, Page } from '@playwright/test';

const publicRoute = '/cms-widget-settings/';
const editRoute = '/admin/index.html#/collections/edit/pagesEn/cms-widget-settings';
const file = 'src/content/pages/en/cms-widget-settings.md';

async function openBlock(page: Page, label: string) {
  await enterEditor(page, editRoute, page.locator('input[name="title"]'));
  await page.locator('[data-test="list-blocks"] [aria-roledescription="sortable"]')
    .getByText('Proof — ' + label, { exact: true }).click();
}

async function savedBlock(id: string) {
  const saved = await readFile(file, 'utf8');
  return saved.split(/^  - /m).find(block => block.includes('id: ' + id));
}

async function showSaved(page: Page, request: APIRequestContext, text: string) {
  await expect.poll(async () => {
    const response = await request.get(publicRoute, { maxRedirects: 0 });
    return response.ok() && (await response.text()).includes(text);
  }, { timeout: 30000 }).toBe(true);
  expect((await page.goto(publicRoute, { waitUntil: 'domcontentloaded' }))?.ok()).toBe(true);
}

test('Stats saves a formatted amount and enables count-up markup without motion in reduced-motion mode', async ({ page, request }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const stats = page.locator('#cms-widget-stats');
  const countUp = page.locator('input[name="blocks.10.countUp"]');
  const amount = page.locator('input[name="blocks.10.statItems.0.amount"]');
  const item = page.locator('[data-test="list-blocks.10.statItems"]').getByText('CMS proof metric', { exact: true });

  await page.goto(publicRoute);
  await expect(stats.getByText('40%', { exact: true })).toBeVisible();
  await expect(stats.locator('[data-aw-amount]')).toHaveCount(0);
  await openBlock(page, 'Stats');
  await expect(countUp).not.toBeChecked();
  await countUp.check();
  await item.click();
  await amount.fill('42.5%');
  await saveDocument(page);
  const saved = await savedBlock('cms-widget-stats');
  expect(saved).toMatch(/countUp: true\b/);
  expect(saved).toContain('42.5%');
  await openBlock(page, 'Stats');
  await expect(countUp).toBeChecked();
  await item.click();
  await expect(amount).toHaveValue('42.5%');
  await showSaved(page, request, 'data-aw-amount="42.5%"');
  await stats.scrollIntoViewIfNeeded();
  await page.waitForFunction(() => !!customElements.get('aw-stats'));
  await expect(stats.locator('aw-stats[data-count-up] [data-aw-amount="42.5%"]')).toHaveText('42.5%');
  await expect(stats.getByText('CMS proof metric', { exact: true })).toBeVisible();
});

test('Brands saves a marquee with one keyboard-accessible linked logo and a reduced-motion fallback', async ({ page, request }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const brands = page.locator('#cms-widget-brands');
  const variant = page.locator('select[name="blocks.11.variant"]');
  const gray = page.locator('input[name="blocks.11.grayscale"]');
  const boxed = page.locator('input[name="blocks.11.boxed"]');
  const href = page.locator('input[name="blocks.11.brandImages.0.href"]');
  const alt = page.locator('input[name="blocks.11.brandImages.0.alt"]');
  const row = page.locator('[data-test="list-blocks.11.brandImages"]');
  const newAlt = 'CMS saved brand mark';

  await page.goto(publicRoute);
  await expect(brands.getByRole('img', { name: 'CMS brand mark' })).toBeVisible();
  await expect(brands.locator('.aw-marquee')).toHaveCount(0);
  await openBlock(page, 'Brands / logo cloud');
  await expect(variant).toHaveValue('grid');
  await variant.selectOption('marquee');
  await gray.check();
  await boxed.check();
  await row.getByText('CMS brand mark', { exact: true }).click();
  await href.fill('/about/');
  await alt.fill(newAlt);
  await saveDocument(page);
  const saved = await savedBlock('cms-widget-brands');
  expect(saved).toMatch(/variant: marquee\b/);
  expect(saved).toContain('href: /about/');
  await openBlock(page, 'Brands / logo cloud');
  await expect(variant).toHaveValue('marquee');
  await expect(gray).toBeChecked();
  await expect(boxed).toBeChecked();
  await row.getByText(newAlt, { exact: true }).click();
  await expect(href).toHaveValue('/about/');
  await expect(alt).toHaveValue(newAlt);
  await showSaved(page, request, newAlt);
  const tracks = brands.locator('.aw-marquee-track');
  await expect(tracks).toHaveCount(2);
  const link = brands.getByRole('link', { name: newAlt });
  await expect(link).toHaveAttribute('href', '/about/');
  await expect(link).toHaveClass(/rounded-md/);
  await expect(link.getByRole('img')).toHaveClass(/\bgrayscale\b/);
  const duplicated = tracks.filter({ has: page.locator('a[tabindex="-1"]') });
  await expect(duplicated).toHaveAttribute('aria-hidden', 'true');
  await expect(duplicated).toBeHidden();
  await expect(tracks.first()).toHaveCSS('animation-name', 'none');
});

test('Quote saves attribution and both rating endpoints render accessible labels', async ({ page, request }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const section = page.locator('#cms-widget-quote');
  const quote = page.locator('textarea[name="blocks.12.quote"]');
  const name = page.locator('input[name="blocks.12.name"]');
  const job = page.locator('input[name="blocks.12.job"]');
  const rating = page.locator('input[name="blocks.12.rating"]');
  const nextQuote = 'CMS saved proof quote.';

  await page.goto(publicRoute);
  await expect(section.getByRole('img', { name: '1 out of 5 stars' })).toBeVisible();
  await openBlock(page, 'Quote');
  await expect(rating).toHaveValue('1');
  await rating.fill('5');
  await quote.fill(nextQuote);
  await name.fill('CMS saved author');
  await job.fill('CMS saved role');
  await saveDocument(page);
  const saved = await savedBlock('cms-widget-quote');
  expect(saved).toMatch(/rating: 5\b/);
  expect(saved).toContain(nextQuote);
  await openBlock(page, 'Quote');
  await expect(rating).toHaveValue('5');
  await expect(quote).toHaveValue(nextQuote);
  await expect(name).toHaveValue('CMS saved author');
  await expect(job).toHaveValue('CMS saved role');
  await showSaved(page, request, nextQuote);
  await expect(section.locator('blockquote')).toHaveText(nextQuote);
  await expect(section.locator('figcaption')).toContainText('CMS saved author');
  await expect(section.locator('figcaption')).toContainText('CMS saved role');
  await expect(section.getByRole('img', { name: '5 out of 5 stars' })).toBeVisible();
});
