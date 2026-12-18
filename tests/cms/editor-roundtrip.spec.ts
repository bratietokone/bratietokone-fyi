import { readFile } from 'node:fs/promises';
import { expect, test, enterEditor, saveDocument } from '../helpers/cms-browser';

const editRoute = '/admin/index.html#/collections/edit/pagesEn/cms-test-page';
const listRoute = '/admin/index.html#/collections/pagesEn/~';
const file = 'src/content/pages/en/cms-test-page.md';
const initialTitle = 'CMS fixture page';
const savedTitle = 'CMS browser saved title';
const savedDescription = 'CMS browser saved description';

test('local editor lists the synthetic English page', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const table = page.locator('table');
  await enterEditor(page, listRoute, table);
  const row = table.getByRole('row').filter({ hasText: /CMS fixture page|cms-test-page/ });
  await expect(row).toHaveCount(1);
  await expect(row).toBeVisible();
  expect(errors).toEqual([]);
});

test('edit and save the synthetic page through Tina and reopen it', async ({ page, request }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const title = page.locator('input[name="title"]');
  const description = page.locator('textarea[name="description"]');
  const save = page.getByRole('button', { name: 'Save', exact: true });
  await enterEditor(page, editRoute, title);
  await expect(title).toHaveValue(initialTitle);
  await expect(description).toHaveValue('Synthetic document for isolated CMS tests.');
  await expect(save).toBeDisabled();

  // Save title alone, then edit another field after a fresh editor load.
  // The untouched description and content must survive the first save.
  await title.fill(savedTitle);
  await expect(save).toBeEnabled();
  await saveDocument(page);
  await expect.poll(async () => readFile(file, 'utf8')).toMatch(/^title:\s*['"]?CMS browser saved title['"]?\s*$/m);

  await enterEditor(page, editRoute, title);
  await expect(title).toHaveValue(savedTitle);
  await expect(description).toHaveValue('Synthetic document for isolated CMS tests.');
  await expect(save).toBeDisabled();
  await description.fill(savedDescription);
  await expect(save).toBeEnabled();
  await saveDocument(page);

  await expect.poll(async () => readFile(file, 'utf8')).toContain(savedDescription);
  const markdown = await readFile(file, 'utf8');
  expect(markdown).toContain(savedTitle);
  expect(markdown).toMatch(/^translationKey:\s*['"]?cms-test-page['"]?\s*$/m);
  expect(markdown).toContain('CMS fixture baseline heading');
  expect(markdown).toContain('This fixture is never published.');

  await enterEditor(page, editRoute, title);
  await expect(title).toHaveValue(savedTitle);
  await expect(description).toHaveValue(savedDescription);
  await expect(save).toBeDisabled();

  // The actual Astro dev server must consume the saved file.
  await expect.poll(async () => {
    const pageResponse = await request.get('/cms-test-page/', { maxRedirects: 0 });
    return pageResponse.ok() ? await pageResponse.text() : '';
  }, { timeout: 30000 }).toContain(savedTitle);
  const html = await (await request.get('/cms-test-page/', { maxRedirects: 0 })).text();
  expect(html).toContain(savedDescription);
  expect(errors, 'Uncaught editor errors').toEqual([]);
});
