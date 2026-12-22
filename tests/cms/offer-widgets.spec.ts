import { readFile } from 'node:fs/promises';
import { expect, test, enterEditor, saveDocument } from '../helpers/cms-browser';
import type { APIRequestContext, Page } from '@playwright/test';
import { moveBefore } from '../helpers/cms-sortable';

const route = '/cms-offer-widgets/';
const editor = '/admin/index.html#/collections/edit/pagesEn/cms-offer-widgets';
const file = 'src/content/pages/en/cms-offer-widgets.md';

async function openBlock(page: Page, name: string, category = 'Proof', index?: number) {
  await enterEditor(page, editor, page.locator('input[name="title"]'));
  const blocks = page.locator('[data-test="list-blocks"] [aria-roledescription="sortable"]');
  await (index === undefined ? blocks : blocks.nth(index))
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

test('Pricing keeps a single-rate plan when the optional period is cleared', async ({ page, request }) => {
  const block = page.locator('#cms-offer-pricing');
  const plan = page.locator('[data-test="list-blocks.0.plans"]').getByText('CMS Starter', { exact: true });
  const price = page.locator('input[name="blocks.0.plans.0.price"]');
  const period = page.locator('input[name="blocks.0.plans.0.period"]');
  const badge = page.locator('input[name="blocks.0.plans.0.ribbonTitle"]');

  await openBlock(page, 'Pricing');
  await plan.click();
  await expect(price).toHaveValue('7');
  await price.fill('12');
  await expect(period).toHaveValue('/ month');
  await period.clear();
  await badge.fill('CMS updated badge');
  await saveDocument(page);
  expect(await savedBlock('pricing')).toMatch(/price: ['"]?12['"]?\s/);
  await openBlock(page, 'Pricing');
  await plan.click();
  await expect(price).toHaveValue('12');
  await expect(period).toHaveValue('');
  await expect(badge).toHaveValue('CMS updated badge');

  await visitSaved(page, request, 'CMS updated badge');
  await expect(block.getByRole('heading', { name: 'CMS Starter' })).toBeVisible();
  await expect(block.locator('.aw-price').first()).toHaveText(/^€\s*12$/);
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

test('Comparison rows add, reorder and remove without rewriting neighboring data', async ({ page, request }) => {
  const block = page.locator('#cms-offer-comparison');
  const field = 'blocks.1.comparisonRows';
  const rows = page.locator('[data-test="list-' + field + '"] [aria-roledescription="sortable"]');
  const original = 'CMS availability';
  const added = 'CMS response time';
  const addedValue = 'CMS within two days';
  const initialFile = await readFile(file);
  await page.goto(route);
  const retained = block.getByRole('row', { name: new RegExp(original) }).getByRole('cell');
  const retainedText = await retained.nth(2).innerText();
  expect(retainedText).toMatch(/^CMS limited(?: with approval)?$/);
  const names = async (expected: string[]) => {
    await expect.poll(async () => {
      const response = await request.get(route);
      if (!response.ok()) return [];
      const html = await response.text();
      const section = html.slice(html.indexOf('id="cms-offer-comparison"'));
      return [...section.slice(0, section.indexOf('</section>')).matchAll(/<th[^>]*scope="row"[^>]*>\s*([^<]+)</g)]
        .map(match => match[1].trim());
    }).toEqual(expected);
  };

  await openBlock(page, 'Comparison');
  await page.locator('[data-test="add-item-' + field + '"]').click();
  const label = page.locator('input[name="' + field + '.1.label"]');
  if (!(await label.isVisible())) await rows.nth(1).getByText('Rows', { exact: true }).click();
  await label.fill(added);
  await page.locator('input[name="' + field + '.1.group"]').fill('CMS core features');
  await page.locator('[data-test="add-item-' + field + '.1.values"]').click();
  const text = page.locator('input[name="' + field + '.1.values.0.text"]');
  if (!(await text.isVisible())) {
    await page.locator('[data-test="list-' + field + '.1.values"]')
      .getByRole('button', { name: 'Values', exact: true }).click();
  }
  await page.locator('select[name="' + field + '.1.values.0.type"]').selectOption('text');
  await text.fill(addedValue);
  await saveDocument(page);
  await names([original, added]);

  await openBlock(page, 'Comparison');
  await moveBefore(page, rows.filter({ hasText: added }), rows.filter({ hasText: original }));
  await saveDocument(page);
  await names([added, original]);
  await page.goto(route);
  const addedCells = block.getByRole('row', { name: new RegExp(added) }).getByRole('cell');
  await expect(addedCells.nth(0)).toHaveText(addedValue);
  await expect(addedCells.nth(1).locator('[aria-label="Not included"]')).toHaveCount(1);
  await expect(addedCells.nth(2).locator('[aria-label="Not included"]')).toHaveCount(1);
  await expect(retained.nth(0).locator('[aria-label="Included"]')).toHaveCount(1);
  await expect(retained.nth(1).locator('[aria-label="Not included"]')).toHaveCount(1);
  await expect(retained.nth(2)).toHaveText(retainedText);

  await openBlock(page, 'Comparison');
  await expect(rows.nth(0)).toContainText(added);
  await rows.nth(0).locator('[data-test="delete-item-' + field + '.0"]').click();
  await saveDocument(page);
  expect(await readFile(file)).toEqual(initialFile);
  await names([original]);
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
  await openBlock(page, 'FAQ', 'Proof', 2);
  await index.fill('1');
  await schema.check();
  await question.click();
  await answer.fill('CMS revised second answer.');
  await saveDocument(page);
  expect(await savedBlock('faq')).toMatch(/schema: true\b/);
  await openBlock(page, 'FAQ', 'Proof', 2);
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

test('Contact saves field type, prompt and textarea without configuring a submission endpoint', async ({ page, request }) => {
  const block = page.locator('#cms-offer-contact');
  const reply = page.locator('[data-test="list-blocks.5.inputs"]').getByText('CMS reply address', { exact: true });
  const type = page.locator('select[name="blocks.5.inputs.0.type"]');
  const placeholder = page.locator('input[name="blocks.5.inputs.0.placeholder"]');
  const button = page.locator('input[name="blocks.5.button"]');
  const nextButton = 'CMS updated contact button';

  await openBlock(page, 'Contact form', 'Conversion');
  await button.fill(nextButton);
  await reply.click();
  await expect(type).toHaveValue('text');
  await type.selectOption('email');
  await placeholder.fill('CMS updated contact address');
  await saveDocument(page);
  expect(await savedBlock('contact')).toMatch(/type: email\b/);
  await openBlock(page, 'Contact form', 'Conversion');
  await expect(button).toHaveValue(nextButton);
  await reply.click();
  await expect(type).toHaveValue('email');
  await expect(placeholder).toHaveValue('CMS updated contact address');

  await visitSaved(page, request, nextButton);
  await expect(block.locator('form')).not.toHaveAttribute('action');
  await expect(block.locator('form')).not.toHaveAttribute('method');
  const input = block.getByRole('textbox', { name: 'CMS reply address' });
  await expect(input).toHaveAttribute('type', 'email');
  await expect(input).toHaveAttribute('placeholder', 'CMS updated contact address');
  await expect(input).toHaveAttribute('autocomplete', 'email');
  await expect(block.getByRole('textbox', { name: 'CMS message' })).toHaveAttribute('rows', '4');
  await expect(block.getByRole('checkbox', { name: 'CMS sample consent' })).toBeVisible();
  await expect(block.getByRole('button', { name: nextButton })).toBeVisible();
});

test('Newsletter saves the card and form configuration and keeps native email validation', async ({ page, request }) => {
  const block = page.locator('#cms-offer-newsletter');
  const layout = page.locator('select[name="blocks.6.layout"]');
  const action = page.locator('input[name="blocks.6.actionUrl"]');
  const method = page.locator('select[name="blocks.6.method"]');
  const button = page.locator('input[name="blocks.6.button"]');
  const nextAction = '/cms-mail-preview/';
  const nextButton = 'CMS updated signup button';

  await page.goto(route);
  await expect(block.locator('form')).not.toHaveAttribute('action');
  await expect(block.locator('.lg\\:flex-row')).toBeVisible();
  await openBlock(page, 'Newsletter', 'Conversion');
  await expect(layout).toHaveValue('band');
  await layout.selectOption('card');
  await action.fill(nextAction);
  await method.selectOption('get');
  await button.fill(nextButton);
  await saveDocument(page);
  expect(await savedBlock('newsletter')).toMatch(/layout: card\b/);
  await openBlock(page, 'Newsletter', 'Conversion');
  await expect(layout).toHaveValue('card');
  await expect(action).toHaveValue(nextAction);
  await expect(method).toHaveValue('get');
  await expect(button).toHaveValue(nextButton);

  await visitSaved(page, request, nextButton);
  await expect(block.locator('.max-w-2xl')).toBeVisible();
  const form = block.locator('form');
  await expect(form).toHaveAttribute('action', nextAction);
  await expect(form).toHaveAttribute('method', 'get');
  await expect(form).toHaveAttribute('name', 'cms-signup');
  const input = block.getByRole('textbox', { name: 'Email' });
  await expect(input).toHaveAttribute('type', 'email');
  await expect(input).toHaveAttribute('required');
  await input.fill('not-an-email');
  await expect.poll(() => input.evaluate((field: HTMLInputElement) => field.validity.valid)).toBe(false);
  await input.fill('reader@example.invalid');
  await expect.poll(() => input.evaluate((field: HTMLInputElement) => field.validity.valid)).toBe(true);
  // No submit: neither the configured URL nor an external provider is contacted.
});

test('FAQ grid keeps long answers readable in both themes and an empty FAQ has no question markup', async ({ page, request }) => {
  const block = page.locator('#cms-offer-faq-grid');
  const empty = page.locator('#cms-offer-faq-empty');
  const accordion = page.locator('input[name="blocks.7.collapsible"]');
  const columns = page.locator('input[name="blocks.7.columns"]');
  const answer = page.locator('textarea[name="blocks.7.faqItems.0.description"]');
  const firstQuestion = page.locator('[data-test="list-blocks.7.faqItems"]')
    .getByText('CMS first layout question?', { exact: true });
  const longAnswer = 'CMS long answer for layout testing. A reader should be able to follow a detailed explanation with several sentences on a narrow phone. The final words must remain visible.';

  await openBlock(page, 'FAQ', 'Proof', 7);
  await expect(accordion).toBeChecked();
  await accordion.uncheck();
  await columns.fill('3');
  await firstQuestion.click();
  await answer.fill(longAnswer);
  await saveDocument(page);
  expect(await savedBlock('faq-grid')).toContain(longAnswer);
  await openBlock(page, 'FAQ', 'Proof', 7);
  await expect(accordion).not.toBeChecked();
  await expect(columns).toHaveValue('3');
  await firstQuestion.click();
  await expect(answer).toHaveValue(longAnswer);

  await page.setViewportSize({ width: 1366, height: 900 });
  await page.emulateMedia({ colorScheme: 'light' });
  await visitSaved(page, request, 'CMS long answer for layout testing.');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(block.locator('details')).toHaveCount(0);
  const grid = block.locator('.grid');
  await expect(grid).toHaveCSS('grid-template-columns', /^(?:[\d.]+px\s+){2}[\d.]+px$/);
  const answerText = block.getByText(longAnswer, { exact: true });
  await expect(answerText).toBeVisible();
  const light = await answerText.evaluate(element => getComputedStyle(element).color);

  await page.setViewportSize({ width: 320, height: 760 });
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(grid).toHaveCSS('grid-template-columns', /^[\d.]+px$/);
  await expect(answerText).not.toHaveCSS('color', light);
  await expect(answerText).toBeVisible();
  await expect.poll(() => grid.evaluate(element => element.scrollWidth - element.clientWidth)).toBe(0);
  await expect(empty.getByRole('heading', { name: 'CMS empty questions' })).toBeVisible();
  await expect(empty.locator('details, .grid, h3, script[type="application/ld+json"]')).toHaveCount(0);
});
