import { execFileSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { expect, test, enterEditor, saveDocument, waitForCreatedDocumentList } from '../helpers/cms-browser';
import { moveBefore } from '../helpers/cms-sortable';

const admin = '/admin/index.html#/collections/';
const file = 'src/content/series/en/cms-series.md';
const article = 'src/content/articles/en/cms-older.md';
const news = 'src/content/news/en/cms-detail.md';
const archived = 'src/content/articles/en/cms-archived.md';
const ru = 'src/content/series/ru/cms-secondary.md';

test('series creation, mixed references, manual order navigation and recovery persist', async ({ page, request }) => {
  test.setTimeout(240000);
  const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8' }).trim();
  expect(git('remote')).toBe('');
  expect(git('log', '-1', '--format=%s')).toBe('Isolated CMS test baseline');
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  const title = page.locator('input[name="title"]');
  const filename = page.locator('input[name="filename"]');
  const status = page.locator('select[name="status"]');
  const add = page.locator('[data-test="add-item-items"]');
  const rows = page.locator('[data-test="list-items"] [aria-roledescription="sortable"]');
  const emptyRef = page.locator('button[role="combobox"]:visible').filter({ hasText: 'Choose an option...' });
  const snapshots = await Promise.all([article, news, archived, ru].map(path => readFile(path)));
  const open = () => enterEditor(page, admin + 'edit/seriesEn/cms-series', title);
  const nav = page.locator('[data-publication-series="en/cms-series"]');

  async function addPublication(count: number, label: string) {
    await expect(add).toBeVisible({ timeout: 15000 });
    await add.click({ timeout: 15000 });
    await expect(rows).toHaveCount(count);
    if (!(await emptyRef.isVisible())) await rows.nth(count - 1).getByText('Publication', { exact: true }).click();
    await emptyRef.click();
    await expect(page.getByPlaceholder('Search reference...')).toBeVisible();
    await expect(page.getByRole('option').filter({ hasText: 'CMS Russian article' })).toHaveCount(0);
    const option = page.getByRole('option').filter({ hasText: label });
    await expect(option).toHaveCount(1);
    await option.click({ timeout: 15000 });
    // Selecting a reference leaves Tina inside the nested list-item form.
    // Return through its breadcrumb before adding the next publication.
    // Observed in the failure trace from CI 50122555397.
    const parent = page.getByRole('navigation', { name: 'breadcrumb' })
      .getByRole('button', { name: 'Create New', exact: true });
    await expect(parent).toBeVisible({ timeout: 15000 });
    await parent.click({ timeout: 15000 });
    await expect(title).toBeVisible();
    await expect(add).toBeVisible();
    await expect(rows).toHaveCount(count);
    await expect(filename).toHaveValue('cms-series');
  }

  async function show(path: string, label: string) {
    await expect.poll(async () => {
      const response = await request.get(path, { maxRedirects: 0 });
      return response.ok() && (await response.text()).includes(label);
    }).toBe(true);
    const response = await page.goto(path, { waitUntil: 'domcontentloaded' });
    expect(response?.ok()).toBe(true);
    await expect(nav.getByRole('heading', { name: label })).toBeVisible();
  }

  await enterEditor(page, admin + 'new/seriesEn', title);
  await title.fill('CMS reading series');
  await page.locator('input[name="translationKey"]').fill('cms-series');
  await page.locator('textarea[name="description"]').fill('Synthetic reading series.');
  await status.selectOption('ongoing');
  await expect(filename).toBeDisabled();
  await expect(filename).toHaveValue('cms-series');
  // CSS pointer blocking alone still leaves the field keyboard-focusable.
  await filename.evaluate((input: HTMLInputElement) => input.focus());
  await expect(filename).not.toBeFocused();
  await addPublication(1, 'CMS older article');
  await addPublication(2, 'CMS reference news');
  await addPublication(3, 'CMS archived en articles');
  await expect(filename).toHaveValue('cms-series');
  const [creation] = await Promise.all([
    page.waitForRequest(request => {
      if (request.method() !== 'POST' || new URL(request.url()).pathname !== '/graphql') return false;
      try { return /\bcreateDocument\b/.test(request.postDataJSON().query ?? ''); } catch { return false; }
    }, { timeout: 30000 }),
    saveDocument(page),
  ]);
  const variables = creation.postDataJSON().variables;
  expect(variables.collection).toBe('seriesEn');
  expect(variables.relativePath.replace(/^\//, '')).toBe('cms-series.md');
  expect(variables.params.seriesEn.items).toEqual([article, news, archived].map(publication => ({ publication })));
  await waitForCreatedDocumentList(page, 'seriesEn');
  // The write and list navigation can complete independently.
  await expect.poll(() => readFile(file, 'utf8').catch(error => {
    if (error.code === 'ENOENT') return '';
    throw error;
  })).toContain(archived);

  await show('/articles/cms-older/', 'CMS reading series');
  await expect(nav.locator('[data-series-position]')).toHaveText('1 / 2');
  await expect(nav.locator('[data-series-next]')).toHaveAttribute('href', '/news/cms-detail/');
  await expect(nav.locator('[data-series-previous]')).toHaveCount(0);
  await expect(page.locator('[data-publication-series]')).toHaveCount(2);

  await open();
  await expect(rows).toHaveCount(3);
  await moveBefore(page, rows.filter({ hasText: 'news/en/cms-detail.md' }), rows.filter({ hasText: 'articles/en/cms-older.md' }));
  await title.fill('CMS edited series');
  await status.selectOption('completed');
  await saveDocument(page);
  await expect.poll(async () => {
    const source = await readFile(file, 'utf8');
    return source.indexOf(news) >= 0 && source.indexOf(news) < source.indexOf(article) && source.includes('status: completed');
  }).toBe(true);
  await open();
  await expect(status).toHaveValue('completed');
  await expect(rows.first()).toContainText('news/en/cms-detail.md');

  await show('/articles/cms-older/', 'CMS edited series');
  await expect(nav).toContainText('Completed');
  await expect(nav.locator('[data-series-position]')).toHaveText('2 / 2');
  await expect(nav.locator('[data-series-previous]')).toHaveAttribute('href', '/news/cms-detail/');
  await expect(nav.locator('[data-series-next]')).toHaveCount(0);
  await nav.locator('[data-series-previous]').click();
  await expect(page).toHaveURL(/\/news\/cms-detail\/$/);
  await expect(nav.locator('[data-series-next]')).toHaveAttribute('href', '/articles/cms-older/');

  await page.goto('/articles/cms-archived/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('[data-publication-archived]')).toBeVisible();
  await expect(page.locator('[data-publication-series]')).toHaveCount(0);
  await page.goto('/ru/articles/cms-created/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('[data-publication-series="ru/cms-secondary"]')).toContainText('Русская серия');
  await expect(page.locator('[data-series-previous]')).toHaveAttribute('href', '/ru/news/cms-created/');
  await expect(nav).toHaveCount(0);
  await test.step('Cancel, delete and restore the newly created series', async () => {
    // This series has no Git baseline yet. Restore its exact pre-deletion
    // snapshot exclusively; refuse to overwrite a file that has reappeared.
    const original = await readFile(file);
    const seriesPath = '/blog/series/cms-series/';
    const fetch = (path: string) => request.get(path, { maxRedirects: 0 });
    const table = page.locator('table');
    const row = table.getByRole('row').filter({ hasText: 'cms-series' });
    const confirmation = page.getByText(/^Are you sure you want to delete cms-series(?:\.md)?\?/);
    await enterEditor(page, admin + 'seriesEn/~', table);
    expect((await fetch(seriesPath)).status()).toBe(200);
    const proposeDelete = async () => {
      await expect(row).toHaveCount(1);
      await row.locator('button[aria-haspopup="dialog"]').click();
      await page.locator('[data-test="deleteOverflowButton"]').click();
      await expect(confirmation).toBeVisible();
    };
    await proposeDelete();
    await page.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(confirmation).toBeHidden();
    expect(await readFile(file)).toEqual(original);

    await proposeDelete();
    await page.getByRole('button', { name: 'Delete', exact: true }).click();
    await expect(row).toHaveCount(0);
    await expect.poll(() => readFile(file).then(() => 'exists', error => error.code)).toBe('ENOENT');
    await expect.poll(async () => (await fetch(seriesPath)).status()).toBe(404);
    for (const route of ['/articles/cms-older/', '/news/cms-detail/']) {
      const response = await fetch(route);
      expect(response.status()).toBe(200);
      expect(await response.text()).not.toContain('data-publication-series="en/cms-series"');
    }
    expect(await Promise.all([article, news, archived, ru].map(path => readFile(path)))).toEqual(snapshots);

    await writeFile(file, original, { flag: 'wx' });
    expect(await readFile(file)).toEqual(original);
    await expect.poll(async () => (await fetch(seriesPath)).status()).toBe(200);
    await show('/articles/cms-older/', 'CMS edited series');
    await expect(nav.locator('[data-series-previous]')).toHaveAttribute('href', '/news/cms-detail/');
    await open();
    await expect(status).toHaveValue('completed');
    await expect(rows.first()).toContainText('news/en/cms-detail.md');
  });
  expect(await Promise.all([article, news, archived, ru].map(path => readFile(path)))).toEqual(snapshots);
  expect(errors, 'Uncaught editor or page errors').toEqual([]);
});
