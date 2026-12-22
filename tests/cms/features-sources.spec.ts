import { readFile } from 'node:fs/promises';
import { expect, test, enterEditor, saveDocument } from '../helpers/cms-browser';

test('Features can switch to blog categories and back without losing manual cards', async ({ page, request }) => {
  const route = '/cms-features-sources/';
  const editor = '/admin/index.html#/collections/edit/pagesEn/cms-features-sources';
  const file = 'src/content/pages/en/cms-features-sources.md';
  const block = page.locator('#cms-features-source');
  const source = page.locator('select[name="blocks.0.source.type"]');
  const limit = page.locator('input[name="blocks.0.source.limit"]');
  const cardNames = ['CMS manual overview', 'CMS manual archive'];
  const expectedLinks = ['/about/', '/publications/'];

  async function openFeatures() {
    await enterEditor(page, editor, page.locator('input[name="title"]'));
    await page.locator('[data-test="list-blocks"] [aria-roledescription="sortable"]')
      .getByText('Content — Features', { exact: true }).click();
    await expect(page.locator('select[name="blocks.0.preset"]')).toHaveValue('cards');
  }

  async function openSource() {
    await page.getByRole('button', { name: 'Data source', exact: true })
      .and(page.locator('button:not([tabindex="-1"])')).click();
    await expect(source).toBeVisible();
  }

  async function visitWhenSaved(marker: string) {
    await expect.poll(async () => {
      const response = await request.get(route, { maxRedirects: 0 });
      return response.ok() && (await response.text()).includes(marker);
    }).toBe(true);
    expect((await page.goto(route, { waitUntil: 'domcontentloaded' }))?.ok()).toBe(true);
  }

  async function expectManualCards() {
    await expect(block.getByRole('heading', { level: 3 })).toHaveText(cardNames);
    await expect(block.getByRole('link')).toHaveCount(2);
    for (const [index, name] of cardNames.entries()) {
      await expect(block.getByRole('link', { name: new RegExp(name) })).toHaveAttribute('href', expectedLinks[index]);
    }
    await expect(block).toContainText('CMS manual first description');
    await expect(block).toContainText('CMS manual second description');
    await expect(block.getByRole('link', { name: /Engineering/ })).toHaveCount(0);
  }

  await page.goto(route);
  await expectManualCards();
  await openFeatures();
  await openSource();
  await expect(source).toHaveValue('manual');
  await source.selectOption('blogCategories');
  // Change a source setting too; it should be retained when returning to Manual.
  await limit.fill('2');
  await saveDocument(page);
  const automatic = await readFile(file, 'utf8');
  expect(automatic).toMatch(/type: blogCategories\b/);
  for (const name of cardNames) expect(automatic).toContain(name);
  await visitWhenSaved('/blog/category/engineering/');
  await expect(block.getByRole('link', { name: /Engineering/ })).toHaveAttribute('href', '/blog/category/engineering/');
  await expect(block).not.toContainText('CMS manual');

  await openFeatures();
  await openSource();
  await expect(source).toHaveValue('blogCategories');
  await expect(limit).toHaveValue('2');
  await source.selectOption('manual');
  await saveDocument(page);
  const manual = await readFile(file, 'utf8');
  expect(manual).toBe(automatic.replace('type: blogCategories', 'type: manual'));
  await openFeatures();
  await openSource();
  await expect(source).toHaveValue('manual');
  await expect(limit).toHaveValue('2');
  await visitWhenSaved('CMS manual overview');
  await expectManualCards();
});
