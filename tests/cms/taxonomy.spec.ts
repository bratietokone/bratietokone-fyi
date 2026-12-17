import { readFile } from 'node:fs/promises';
import { expect, test, enterEditor, saveDocument, waitForCreatedDocumentList } from '../helpers/cms-browser';
import type { Locator } from '@playwright/test';

const admin = '/admin/index.html#/collections/';
const categorySlug = 'cms-taxonomy-category';
const tagSlug = 'cms-taxonomy-tag';
const categoryRef = 'src/content/categories/en/' + categorySlug + '.md';
const tagRef = 'src/content/tags/en/' + tagSlug + '.md';
const russianSource = 'src/content/articles/ru/cms-created.md';
const publicationSource = (kind: string) => 'src/content/' + kind + '/en/cms-taxonomy.md';

test('localized taxonomy terms create, attach, rename and persist through Tina', async ({ page, request }) => {
  test.setTimeout(240000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  const title = page.locator('input[name="title"]');
  const key = page.locator('input[name="translationKey"]');
  const filename = page.locator('input[name="filename"]');
  const add = page.locator('[data-test="add-item-tags"]');
  const rows = page.locator('[data-test="list-tags"] [aria-roledescription="sortable"]');
  const refButtons = page.locator('button[role="combobox"]:visible');
  const emptyRef = refButtons.filter({ hasText: 'Choose an option...' });
  const originalRussian = await readFile(russianSource);
  const originalRuTag = await readFile('src/content/tags/ru/test.md');
  const originalRuCategory = await readFile('src/content/categories/ru/engineering.md');

  async function createTerm(collection: 'categoriesEn' | 'tagsEn', slug: string, label: string) {
    await enterEditor(page, admin + 'new/' + collection, title);
    await title.fill(label);
    await key.fill(slug);
    await page.locator('textarea[name="description"]').fill('Synthetic taxonomy term');
    if (!(await filename.isEnabled())) await filename.locator('..').click();
    await filename.fill(slug);
    await saveDocument(page);
    await waitForCreatedDocumentList(page, collection);
  }

  async function selectReference(button: Locator, label: string) {
    await expect(button).toBeVisible();
    await button.click();
    const search = page.getByPlaceholder('Search reference...');
    await expect(search).toBeVisible();
    const option = page.getByRole('option').filter({ hasText: label });
    await expect(option).toHaveCount(1);
    // Reference choices must be restricted to the current language.
    await expect(page.getByRole('option').filter({ hasText: 'Инженерия' })).toHaveCount(0);
    await expect(page.getByRole('option').filter({ hasText: 'Тест' })).toHaveCount(0);
    await option.click();
  }

  async function addTag(count: number, label: string) {
    await add.click();
    await expect(rows).toHaveCount(count);
    if (!(await emptyRef.isVisible())) await rows.nth(count - 1).getByText('Tag', { exact: true }).click();
    await selectReference(emptyRef, label);
  }

  async function openPublication(kind: 'articles' | 'news') {
    await enterEditor(page, admin + 'edit/' + kind + 'En/cms-taxonomy', title);
    await expect(add).toBeVisible();
  }

  async function show(kind: 'articles' | 'news', category: string, tags: string[]) {
    const path = '/' + kind + '/cms-taxonomy/';
    await expect.poll(async () => {
      const response = await request.get(path, { maxRedirects: 0 });
      if (!response.ok()) return false;
      const html = await response.text();
      return html.includes(category) && tags.every(tag => html.includes(tag));
    }).toBe(true);
    const response = await page.goto(path, { waitUntil: 'domcontentloaded' });
    expect(response?.ok()).toBe(true);
    const main = page.locator('main');
    await expect(main.getByText(category, { exact: true })).toBeVisible();
    await expect(main.getByRole('list', { name: 'Tags' }).locator('li')).toHaveText(tags);
    await expect(main).not.toContainText('src/content/');
  }

  await createTerm('categoriesEn', categorySlug, 'CMS new category');
  await createTerm('tagsEn', tagSlug, 'CMS new tag');
  await expect.poll(() => readFile(categoryRef, 'utf8')).toContain('CMS new category');
  await expect.poll(() => readFile(tagRef, 'utf8')).toContain('CMS new tag');

  await openPublication('articles');
  await expect(refButtons.filter({ hasText: 'engineering' })).toBeVisible();
  await selectReference(refButtons.filter({ hasText: 'engineering' }), 'CMS new category');
  await expect(rows).toHaveCount(1);
  await addTag(2, 'CMS new tag');
  await saveDocument(page);
  await expect.poll(() => readFile(publicationSource('articles'), 'utf8')).toContain(tagRef);
  await show('articles', 'CMS new category', ['Test', 'CMS new tag']);

  await openPublication('news');
  await selectReference(emptyRef, 'CMS new category');
  await addTag(1, 'CMS new tag');
  await saveDocument(page);
  await openPublication('news');
  await expect(refButtons.filter({ hasText: categorySlug })).toBeVisible();
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText(tagSlug);
  await addTag(2, 'Test');
  await saveDocument(page);
  await show('news', 'CMS new category', ['CMS new tag', 'Test']);
  await openPublication('news');
  await rows.nth(1).locator('[data-test="delete-item-tags.1"]').click();
  await expect(rows).toHaveCount(1);
  await saveDocument(page);
  await show('news', 'CMS new category', ['CMS new tag']);

  const articleBefore = await readFile(publicationSource('articles'));
  const newsBefore = await readFile(publicationSource('news'));
  for (const [collection, slug, label, file] of [
    ['categoriesEn', categorySlug, 'CMS renamed category', categoryRef],
    ['tagsEn', tagSlug, 'CMS renamed tag', tagRef],
  ] as const) {
    await enterEditor(page, admin + 'edit/' + collection + '/' + slug, title);
    await expect(key).toHaveValue(slug);
    await title.fill(label);
    await saveDocument(page);
    await expect.poll(() => readFile(file, 'utf8')).toContain(label);
  }

  await show('articles', 'CMS renamed category', ['Test', 'CMS renamed tag']);
  await show('news', 'CMS renamed category', ['CMS renamed tag']);
  expect(await readFile(publicationSource('articles'))).toEqual(articleBefore);
  expect(await readFile(publicationSource('news'))).toEqual(newsBefore);
  expect(await readFile(russianSource)).toEqual(originalRussian);
  expect(await readFile('src/content/tags/ru/test.md')).toEqual(originalRuTag);
  expect(await readFile('src/content/categories/ru/engineering.md')).toEqual(originalRuCategory);

  await page.goto('/ru/articles/cms-created/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('main').getByText('Инженерия', { exact: true })).toBeVisible();
  await expect(page.locator('main').getByRole('list', { name: 'Теги' })).toContainText('Тест');
  await expect(page.locator('main')).not.toContainText('CMS renamed');
  expect(errors, 'Uncaught editor or page errors').toEqual([]);
});
