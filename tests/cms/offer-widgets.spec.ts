import { readFile } from 'node:fs/promises';
import { expect, test, enterEditor, saveDocument } from '../helpers/cms-browser';
import type { APIRequestContext, Page } from '@playwright/test';

const route = '/cms-offer-widgets/';
const editor = '/admin/index.html#/collections/edit/pagesEn/cms-offer-widgets';
const file = 'src/content/pages/en/cms-offer-widgets.md';

async function openBlock(page: Page, name: string, category = 'Proof') {
  await enterEditor(page, editor, page.locator('input[name="title"]'));
  await page.locator('[data-test="list-blocks"] [aria-roledescription="sortable"]')
    .getByText(category + ' — ' + name, { exact: true }).click();
}

async function savedBlock(id: string) {
  return (await readFile(file, 'utf8')).split(/^  - /m).find(block => block.includes('id: cms-offer-' + id));
}

async function visitSaved(page: Page, request: APIRequestContext, text: string) {
  await expect.poll(async () => {
    const response = await request.get(route, { maxRedirects: 0 });
    return response.ok() && (await response.text()).includes(text);
  }).toBe(true);
  expect((await page.goto(route, { waitUntil: 'domcontentloaded' }))?.ok()).toBe(true);
}

test('Pricing round-trips a single-rate plan without adding a billing toggle', async ({ page, request }) => {
  const block = page.locator('#cms-offer-pricing');
  const plan = page.locator('[data-test="list-blocks.0.plans"]').getByText('CMS Starter', { exact: true });
  const price = page.locator('input[name="blocks.0.plans.0.price"]');
  const badge = page.locator('input[name="blocks.0.plans.0.ribbonTitle"]');

  await openBlock(page, 'Pricing');
  await plan.click();
  await expect(price).toHaveValue('7');
  await price.fill('12');
  await badge.fill('CMS updated badge');
  await saveDocument(page);
  expect(await savedBlock('pricing')).toMatch(/price: ['"]?12['"]?\s/);
  await openBlock(page, 'Pricing');
  await plan.click();
  await expect(price).toHaveValue('12');
  await expect(badge).toHaveValue('CMS updated badge');

  await visitSaved(page, request, 'CMS updated badge');
  await expect(block.locator('.aw-price').first()).toHaveText(/€\s*12\s*\/ month/);
  await expect(block.locator('.aw-price').nth(1)).toHaveText(/€\s*0\s*\/ month/);
  await expect(block.getByText('CMS plan feature details.')).toBeVisible();
  await expect(block.getByRole('link', { name: 'CMS read about Starter' })).toHaveAttribute('href', '/about/');
  await expect(block.getByRole('group', { name: 'Billing period' })).toHaveCount(0);
});

test('Comparison switches to Versus and keeps yes, no and edited text in their columns', async ({ page, request }) => {
  const block = page.locator('#cms-offer-comparison');
  const mode = page.locator('select[name="blocks.1.mode"]');
  const row = page.locator('[data-test="list-blocks.1.comparisonRows"]').getByText('CMS availability', { exact: true });
  const value = page.locator('[data-test="list-blocks.1.comparisonRows.0.values"]')
    .locator('[aria-roledescription="sortable"]').nth(2);
  const description = page.locator('input[name="blocks.1.comparisonRows.0.values.2.text"]');

  await page.goto(route);
  await expect(block.getByText('Recommended')).toHaveCount(0);
  await openBlock(page, 'Comparison');
  await mode.selectOption('versus');
  await row.click();
  await value.click();
  await description.fill('CMS limited with approval');
  await saveDocument(page);
  expect(await savedBlock('comparison')).toMatch(/mode: versus\b/);
  await openBlock(page, 'Comparison');
  await expect(mode).toHaveValue('versus');
  await row.click();
  await value.click();
  await expect(description).toHaveValue('CMS limited with approval');

  await visitSaved(page, request, 'CMS limited with approval');
  await expect(block.getByRole('columnheader', { name: 'CMS Starter Recommended' })).toBeVisible();
  await expect(block.locator('th[scope="colgroup"]')).toHaveText('CMS core features');
  const cells = block.getByRole('row', { name: /CMS availability/ }).getByRole('cell');
  await expect(cells.nth(0).locator('[aria-label="Included"]')).toHaveCount(1);
  await expect(cells.nth(1).locator('[aria-label="Not included"]')).toHaveCount(1);
  await expect(cells.nth(2)).toHaveText('CMS limited with approval');
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(block.getByRole('rowheader')).toHaveCSS('position', 'sticky');
  await expect(block.locator('.overflow-x-auto')).toHaveCSS('overflow-x', 'auto');
});

test('FAQ keyboard accordion uses the saved open index and emits matching structured data', async ({ page, request }) => {
  const block = page.locator('#cms-offer-faq');
  const index = page.locator('input[name="blocks.2.defaultOpen"]');
  const schema = page.locator('input[name="blocks.2.schema"]');
  const question = page.locator('[data-test="list-blocks.2.faqItems"]').getByText('CMS second question?', { exact: true });
  const answer = page.locator('textarea[name="blocks.2.faqItems.1.description"]');

  await page.goto(route);
  await expect(block.locator('details[open]')).toHaveCount(0);
  await expect(block.locator('script[type="application/ld+json"]')).toHaveCount(0);
  await openBlock(page, 'FAQ');
  await index.fill('1');
  await schema.check();
  await question.click();
  await answer.fill('CMS revised second answer.');
  await saveDocument(page);
  expect(await savedBlock('faq')).toMatch(/schema: true\b/);
  await openBlock(page, 'FAQ');
  await expect(index).toHaveValue('1');
  await expect(schema).toBeChecked();
  await question.click();
  await expect(answer).toHaveValue('CMS revised second answer.');

  await visitSaved(page, request, 'CMS revised second answer.');
  const details = block.locator('details');
  await expect(details.nth(0)).not.toHaveAttribute('open');
  await expect(details.nth(1)).toHaveAttribute('open');
  await expect(block.getByText('CMS revised second answer.', { exact: true })).toBeVisible();
  await details.nth(0).locator('summary').press('Enter');
  await expect(details.nth(0)).toHaveAttribute('open');
  await expect(details.nth(1)).not.toHaveAttribute('open');
  const structured = JSON.parse((await block.locator('script[type="application/ld+json"]').textContent()) ?? '');
  expect(structured['@type']).toBe('FAQPage');
  expect(structured.mainEntity.map((item: { name: string; acceptedAnswer: { text: string } }) =>
    [item.name, item.acceptedAnswer.text])).toEqual([
    ['CMS first question?', 'CMS first answer.'],
    ['CMS second question?', 'CMS revised second answer.'],
  ]);
});

test('CTA switches card to banner and saves ordered links and their targets', async ({ page, request }) => {
  const block = page.locator('#cms-offer-cta');
  const layout = page.locator('select[name="blocks.3.layout"]');
  const action = page.locator('[data-test="list-blocks.3.actions"]').getByText('CMS read the blog', { exact: true });
  const href = page.locator('input[name="blocks.3.actions.0.href"]');
  const target = page.locator('select[name="blocks.3.actions.0.target"]');
  const destination = '/publications/';

  await page.goto(route);
  await expect(block.locator('.shadow-xl')).toBeVisible();
  await openBlock(page, 'Call to action', 'Conversion');
  await expect(layout).toHaveValue('card');
  await layout.selectOption('banner');
  await action.click();
  await href.fill(destination);
  await target.selectOption('_blank');
  await saveDocument(page);
  expect(await savedBlock('cta')).toMatch(/layout: banner\b/);
  await openBlock(page, 'Call to action', 'Conversion');
  await expect(layout).toHaveValue('banner');
  await action.click();
  await expect(href).toHaveValue(destination);
  await expect(target).toHaveValue('_blank');

  // Wait for this specific section to change, not a link elsewhere on this page.
  await expect.poll(async () => {
    const response = await request.get(route, { maxRedirects: 0 });
    return response.ok() && (await response.text()).includes('rounded-2xl bg-primary px-6 py-12');
  }).toBe(true);
  await page.goto(route);
  await expect(block.locator('.rounded-2xl.bg-primary')).toBeVisible();
  const links = block.getByRole('link');
  await expect(links).toHaveText(['CMS read the blog', 'CMS see projects']);
  await expect(links.first()).toHaveAttribute('href', destination);
  await expect(links.first()).toHaveAttribute('target', '_blank');
  await expect(links.first()).toHaveAttribute('rel', 'noopener noreferrer');
  await expect(links.nth(1)).toHaveAttribute('href', '/projects/');
});

test('Sticky CTA saves its mobile-only scroll threshold and reacts at the saved boundary', async ({ page, request }) => {
  const block = page.locator('aw-sticky-cta#cms-offer-sticky');
  const threshold = page.locator('input[name="blocks.4.showAfter"]');
  const mobile = page.locator('input[name="blocks.4.mobileOnly"]');
  const label = page.locator('input[name="blocks.4.label"]');

  await openBlock(page, 'Sticky mobile CTA', 'Conversion');
  await expect(threshold).toHaveValue('400');
  await expect(mobile).toBeChecked();
  await threshold.fill('160');
  await label.fill('CMS updated sticky label');
  await saveDocument(page);
  expect(await savedBlock('sticky')).toMatch(/showAfter: 160\b/);
  await openBlock(page, 'Sticky mobile CTA', 'Conversion');
  await expect(threshold).toHaveValue('160');
  await expect(mobile).toBeChecked();
  await expect(label).toHaveValue('CMS updated sticky label');

  await page.setViewportSize({ width: 390, height: 844 });
  await visitSaved(page, request, 'CMS updated sticky label');
  await expect(block).not.toHaveAttribute('hidden');
  await expect(block).toHaveAttribute('data-show-after', '160');
  await expect(block).toHaveClass(/\btranslate-y-full\b/);
  await page.evaluate(() => window.scrollTo({ top: 159, behavior: 'instant' }));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(159);
  await expect(block).toHaveClass(/\btranslate-y-full\b/);
  await page.evaluate(() => window.scrollTo({ top: 160, behavior: 'instant' }));
  await expect(block).not.toHaveClass(/\btranslate-y-full\b/);
  await expect(block.getByRole('link', { name: 'CMS sticky action' })).toBeInViewport();
  await expect(block.getByRole('link', { name: 'CMS sticky action' })).toHaveAttribute('href', '/projects/');
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await expect(block).toHaveClass(/\btranslate-y-full\b/);
  await page.evaluate(() => window.scrollTo({ top: 220, behavior: 'instant' }));
  await expect(block).not.toHaveClass(/\btranslate-y-full\b/);
  await page.setViewportSize({ width: 1366, height: 900 });
  await expect(block).toHaveCSS('display', 'none');
});
