import { readFile } from 'node:fs/promises';
import { expect, test, enterEditor, saveDocument } from '../helpers/cms-browser';

const path = '/articles/cms-older/';
const route = '/admin/index.html#/collections/edit/articlesEn/cms-older';
const source = 'src/content/articles/en/cms-older.md';

test('Article outline, Markdown code and supplemental Page Builder blocks work through Tina', async ({ page, context, request }) => {
  test.setTimeout(180000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  const originalRu = await readFile('src/content/articles/ru/cms-created.md');
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const title = page.locator('input[name="title"]');
  const toc = page.locator('input[name="showToc"]');
  const open = () => enterEditor(page, route, title);
  const rendered = async () => {
    const response = await request.get(path, { maxRedirects: 0 });
    return response.ok() ? response.text() : '';
  };
  async function show() {
    const response = await page.goto(path, { waitUntil: 'domcontentloaded' });
    expect(response?.ok()).toBe(true);
    await expect(page.locator('[data-publication-prose]')).toBeVisible();
  }
  await show();
  await expect(page.locator('[data-article-toc]')).toHaveCount(0);
  await expect(page.locator('[data-publication-prose] table')).toBeVisible();
  const code = page.locator('[data-publication-prose] pre.astro-code code');
  await expect(code).toContainText("const value = '<example>';");
  const originalCode = await code.textContent();
  expect(originalCode).toBeTruthy();
  await page.getByRole('button', { name: 'Copy code', exact: true }).click();
  await expect(page.locator('[data-publication-prose] [role="status"]')).toHaveText('Copied');
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(originalCode);

  await open();
  await expect(toc).not.toBeChecked();
  await toc.check();
  await saveDocument(page);
  await expect.poll(rendered).toContain('data-article-toc');
  await open();
  await expect(toc).toBeChecked();
  await show();
  const outline = page.getByRole('navigation', { name: 'Table of contents' });
  await expect(outline.getByRole('link')).toHaveText(['CMS article body', 'CMS nested heading', 'CMS second section']);
  await outline.getByRole('link', { name: 'CMS nested heading' }).click();
  await expect(page).toHaveURL(/#cms-nested-heading$/);
  await expect(page.locator('h3#cms-nested-heading')).toBeVisible();
  await open();
  await toc.uncheck();
  await saveDocument(page);
  await expect.poll(async () => {
    const html = await rendered();
    return html.includes('CMS article body') && !html.includes('data-article-toc');
  }).toBe(true);
  await open();
  await expect(toc).not.toBeChecked();
  await toc.check();
  await page.locator('[data-test="add-item-blocks"]').click();
  const picker = page.getByRole('dialog').filter({ has: page.getByPlaceholder('Filter...') });
  await expect(picker).toBeVisible();
  await picker.getByPlaceholder('Filter...').fill('Note / callout');
  await picker.getByRole('button', { name: 'Content — Note / callout', exact: true }).click();
  const blocks = page.locator('[data-test="list-blocks"] [aria-roledescription="sortable"]');
  await expect(blocks).toHaveCount(1);
  await blocks.first().getByText('Content — Note / callout', { exact: true }).click();
  await page.locator('input[name="blocks.0.title"]').fill('CMS added article note');
  await page.locator('textarea[name="blocks.0.noteDescription"]').fill('CMS saved supplemental article content');
  await page.locator('input[name="blocks.0.enabled"]').check();
  await saveDocument(page);
  await expect.poll(rendered).toContain('CMS saved supplemental article content');
  await open();
  await expect(toc).toBeChecked();
  await expect(blocks).toHaveCount(1);
  await blocks.first().getByText('Content — Note / callout', { exact: true }).click();
  await expect(page.locator('input[name="blocks.0.title"]')).toHaveValue('CMS added article note');
  await expect(page.locator('textarea[name="blocks.0.noteDescription"]')).toHaveValue('CMS saved supplemental article content');
  await expect(page.locator('input[name="blocks.0.enabled"]')).toBeChecked();
  await show();
  await expect(outline).toBeVisible();
  // AstroWind Note can render the title and description in a single text
  // container. Assert the visible section, not an exact standalone text node.
  const articleNote = page.locator('main section').filter({ hasText: 'CMS saved supplemental article content' });
  await expect(articleNote).toHaveCount(1);
  await expect(articleNote).toBeVisible();
  await expect(articleNote).toContainText('CMS added article note');
  await expect(articleNote).toContainText('CMS saved supplemental article content');
  await expect(code).toHaveText(originalCode!);
  expect(await code.textContent()).toBe(originalCode);
  expect(await readFile(source, 'utf8')).toContain('showToc: true');
  expect(await readFile('src/content/articles/ru/cms-created.md')).toEqual(originalRu);
  await page.goto('/news/cms-detail/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('[data-publication-prose]')).toContainText('CMS news Markdown body.');
  const newsNote = page.locator('main section').filter({ hasText: 'CMS news supplemental content' });
  await expect(newsNote).toHaveCount(1);
  await expect(newsNote).toBeVisible();
  await expect(newsNote).toContainText('CMS news note');
  await expect(newsNote).toContainText('CMS news supplemental content');
  await expect(page.locator('[data-article-toc]')).toHaveCount(0);
  expect(errors, 'Uncaught editor or page errors').toEqual([]);
});
