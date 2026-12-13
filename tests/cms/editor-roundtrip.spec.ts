import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';

const editRoute = '/admin/index.html#/collections/edit/pagesEn/cms-test-page';
const listRoute = '/admin/index.html#/collections/pagesEn/~';
const file = 'src/content/pages/en/cms-test-page.md';
const initialTitle = 'CMS fixture page';
const savedTitle = 'CMS browser saved title';
const savedDescription = 'CMS browser saved description';
const allowedPorts = new Set(['4329', '4401']);

function localEndpoint(raw: string) {
  const url = new URL(raw);
  return ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) &&
    allowedPorts.has(url.port);
}

test.beforeEach(async ({ context }) => {
  await context.route('**/*', (route) => {
    const url = new URL(route.request().url());
    return localEndpoint(url.href) || ['data:', 'blob:'].includes(url.protocol)
      ? route.continue() : route.abort();
  });
  await context.routeWebSocket('**/*', (socket) => {
    if (localEndpoint(socket.url())) socket.connectToServer();
    else socket.close();
  });
});

async function enterEditor(page: Page, route: string, ready: ReturnType<Page['locator']>) {
  await page.goto(route, { waitUntil: 'domcontentloaded' });
  const enter = page.locator('button[data-test="enter-edit-mode"]');
  await expect(ready.or(enter).first()).toBeVisible({ timeout: 60000 });
  if (await enter.isVisible()) await enter.click();
  await expect(ready).toBeVisible({ timeout: 60000 });
}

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

  await title.fill(savedTitle);
  await description.fill(savedDescription);
  await expect(save).toBeEnabled();

  const mutation = page.waitForResponse((response) => {
    if (!localEndpoint(response.url()) || new URL(response.url()).pathname !== '/graphql' ||
        response.request().method() !== 'POST') return false;
    try {
      return /\bmutation\b/i.test(response.request().postDataJSON().query ?? '');
    } catch {
      return false;
    }
  }, { timeout: 30000 });
  await save.click();
  const response = await mutation;
  expect(response.ok(), 'GraphQL save HTTP status').toBe(true);
  const result = await response.json();
  expect(result.errors ?? [], 'GraphQL save errors').toEqual([]);
  expect(result.data).toBeTruthy();

  // Read the actual Markdown written by the editor; do not mock persistence.
  await expect.poll(async () => readFile(file, 'utf8')).toMatch(/^title:\s*['"]?CMS browser saved title['"]?\s*$/m);
  const markdown = await readFile(file, 'utf8');
  expect(markdown).toContain(savedDescription);
  expect(markdown).toContain('CMS fixture baseline heading');

  await page.goto(editRoute, { waitUntil: 'domcontentloaded' });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(title).toHaveValue(savedTitle);
  await expect(description).toHaveValue(savedDescription);

  // The actual Astro dev server must consume the saved file.
  await expect.poll(async () => {
    const pageResponse = await request.get('/cms-test-page/', { maxRedirects: 0 });
    return pageResponse.ok() ? await pageResponse.text() : '';
  }, { timeout: 30000 }).toContain(savedTitle);
  const html = await (await request.get('/cms-test-page/', { maxRedirects: 0 })).text();
  expect(html).toContain(savedDescription);
  expect(errors, 'Uncaught editor errors').toEqual([]);
});
