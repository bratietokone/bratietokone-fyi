import { readFile } from 'node:fs/promises';
import { expect, test, enterEditor, saveDocument } from '../helpers/cms-browser';
import type { APIRequestContext, Page } from '@playwright/test';

const route = '/cms-offer-widgets/';
const editor = '/admin/index.html#/collections/edit/pagesEn/cms-offer-widgets';
const file = 'src/content/pages/en/cms-offer-widgets.md';

async function openBlock(page: Page, name: string) {
  await enterEditor(page, editor, page.locator('input[name="title"]'));
  await page.locator('[data-test="list-blocks"] [aria-roledescription="sortable"]')
    .getByText('Proof — ' + name, { exact: true }).click();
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
