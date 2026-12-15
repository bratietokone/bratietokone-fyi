import { readFile } from 'node:fs/promises';
import { expect, test, enterEditor, saveDocument } from '../helpers/cms-browser';

const route = '/admin/index.html#/collections/edit/articlesEn/cms-older';
const article = '/articles/cms-older/';
const source = 'src/content/articles/en/cms-older.md';
const ruSource = 'src/content/articles/ru/cms-created.md';
const example = '/downloads/cms-fixture/example.txt';
const config = '/downloads/cms-fixture/config.toml';

test('Tina attachment references save, download, edit and remove without deleting public files', async ({ page, request }) => {
  test.setTimeout(180000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  const originalRu = await readFile(ruSource);
  const originalExample = await readFile('public' + example);
  const originalConfig = await readFile('public' + config);
  const add = page.locator('[data-test="add-item-attachments"]');
  const rows = page.locator('[data-test="list-attachments"] [aria-roledescription="sortable"]');
  const input = (i: number, field: string) => page.locator('input[name="attachments.' + i + '.' + field + '"]');
  const description = (i: number) => page.locator('textarea[name="attachments.' + i + '.description"]');
  const open = () => enterEditor(page, route, add);
  const section = page.locator('[data-publication-attachments]');
  const links = section.locator('a[download]');
  async function show(paths: string[]) {
    await expect.poll(async () => {
      const response = await request.get(article, { maxRedirects: 0 });
      if (!response.ok()) return null;
      const html = await response.text();
      return Array.from(html.matchAll(/<a\b[^>]*\bhref="(\/downloads\/[^"]+)"[^>]*>/g), m => m[1]);
    }).toEqual(paths);
    const response = await page.goto(article, { waitUntil: 'domcontentloaded' });
    expect(response?.ok()).toBe(true);
    await expect(section).toHaveCount(paths.length ? 1 : 0);
    await expect(links).toHaveCount(paths.length);
    for (const [i, href] of paths.entries()) {
      await expect(links.nth(i)).toHaveAttribute('href', href);
      await expect(links.nth(i)).toHaveAttribute('download', href.split('/').at(-1)!);
      await expect(links.nth(i)).toBeVisible();
    }
  }
  async function addItem(index: number, path: string, label?: string) {
    await add.click();
    await expect(rows).toHaveCount(index + 1);
    if (!(await input(index, 'path').isVisible())) await rows.nth(index).getByText('Attachment', { exact: true }).click();
    await input(index, 'path').fill(path);
    if (label) await input(index, 'label').fill(label);
  }

  await show([]);
  await open();
  await addItem(0, example);
  await saveDocument(page);
  await open();
  await expect(rows).toHaveCount(1);
  await rows.first().getByText(example, { exact: true }).click();
  await expect(input(0, 'path')).toHaveValue(example);
  await open();
  await addItem(1, config, 'CMS saved configuration');
  await description(1).fill('CMS attachment description');
  await saveDocument(page);
  await show([example, config]);
  await expect(links.first()).toHaveText('example.txt');
  await expect(links.nth(1)).toHaveText('CMS saved configuration');
  await expect(section).toContainText('CMS attachment description');
  const [download] = await Promise.all([page.waitForEvent('download'), links.nth(1).click()]);
  expect(download.suggestedFilename()).toBe('config.toml');
  expect(await readFile((await download.path())!)).toEqual(originalConfig);
  await open();
  await expect(rows).toHaveCount(2);
  await rows.nth(1).getByText('CMS saved configuration', { exact: true }).click();
  await expect(input(1, 'path')).toHaveValue(config);
  await expect(description(1)).toHaveValue('CMS attachment description');
  await open();
  await rows.first().locator('[data-test="delete-item-attachments.0"]').click();
  await expect(rows).toHaveCount(1);
  await saveDocument(page);
  await show([config]);
  await open();
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('CMS saved configuration');
  expect(await readFile(source, 'utf8')).toContain(config);
  expect(await readFile(ruSource)).toEqual(originalRu);
  expect(await readFile('public' + example)).toEqual(originalExample);
  expect(await readFile('public' + config)).toEqual(originalConfig);
  const response = await request.get(example);
  expect(response.ok()).toBe(true);
  expect(await response.body()).toEqual(originalExample);
  await page.goto('/news/cms-detail/', { waitUntil: 'domcontentloaded' });
  await expect(section.getByRole('link', { name: 'CMS news attachment' })).toHaveAttribute('href', example);
  await page.goto('/ru/articles/cms-created/', { waitUntil: 'domcontentloaded' });
  await expect(section.getByRole('heading', { name: 'Прикреплённые файлы' })).toBeVisible();
  await expect(section.getByRole('link', { name: 'Пример файла' })).toHaveAttribute('href', example);
  expect(errors, 'Uncaught editor or page errors').toEqual([]);
});
