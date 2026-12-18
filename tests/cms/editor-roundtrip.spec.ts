import type { Request, Route } from '@playwright/test';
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

function isFixtureSave(request: Request) {
  const url = new URL(request.url());
  if (!['localhost', '127.0.0.1'].includes(url.hostname) || url.port !== '4401' ||
    url.pathname !== '/graphql' || request.method() !== 'POST') return false;
  const body = request.postDataJSON();
  return /\bmutation\b[\s\S]*\bupdateDocument\b/.test(body?.query ?? '') &&
    body?.variables?.collection === 'pagesEn' && body?.variables?.relativePath === 'cms-test-page.md';
}

test('retry an interrupted save and reopen the saved synthetic page', async ({ page, request }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const title = page.locator('input[name="title"]');
  const description = page.locator('textarea[name="description"]');
  const save = page.getByRole('button', { name: 'Save', exact: true });
  await enterEditor(page, editRoute, title);
  await expect(title).toHaveValue(initialTitle);
  await expect(description).toHaveValue('Synthetic document for isolated CMS tests.');
  await expect(save).toBeDisabled();

  await test.step('Interrupt only the fixture mutation before it reaches Tina', async () => {
    const original = await readFile(file);
    expect(original.toString()).toContain(initialTitle);
    const interruptedTitle = 'CMS title from the interrupted save';
    await title.fill(interruptedTitle);
    await expect(save).toBeEnabled();

    const graphQL = (url: URL) => url.pathname === '/graphql';
    const interrupt = (route: Route) => isFixtureSave(route.request()) ? route.abort('failed') : route.fallback();
    await page.route(graphQL, interrupt);
    try {
      const [failure] = await Promise.all([
        page.waitForEvent('requestfailed', { predicate: isFixtureSave, timeout: 15000 }),
        save.click(),
      ]);
      expect(failure.failure()?.errorText).toBe('net::ERR_FAILED');
      const failureDialog = page.getByRole('heading', { name: 'Save Failed', exact: true });
      await expect(failureDialog).toBeVisible();
      await expect(page.getByText('Tina caught an error while updating the page:', { exact: true })).toBeVisible();
      await page.locator('#modal-root').getByRole('button', { name: 'Close', exact: true }).click();
      await expect(failureDialog).toBeHidden();
      await expect(page.getByText('Document updated!', { exact: true })).toBeHidden();
      await expect(title).toHaveValue(interruptedTitle);
      expect(await readFile(file)).toEqual(original);
      const preview = await request.get('/cms-test-page/', { maxRedirects: 0 });
      expect(preview.status()).toBe(200);
      const html = await preview.text();
      expect(html).toContain(initialTitle);
      expect(html).not.toContain(interruptedTitle);
    } finally {
      await page.unroute(graphQL, interrupt);
    }
  });

  // Tina currently disables an unchanged resubmission after a submit error.
  // The pending input survives, and a field edit re-enables Save.
  await title.fill(savedTitle);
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
