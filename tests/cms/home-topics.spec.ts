import { readFile } from 'node:fs/promises';
import { expect, test, enterEditor, saveDocument } from '../helpers/cms-browser';

test('Page Builder offers linked localized blog topics and saves source and preset changes', async ({ page, request }) => {
  const section = page.locator('#cms-home-topics');
  await page.goto('/ru/cms-collection-sources/');
  await expect(section.getByRole('link', { name: /Инженерия/ })).toHaveAttribute('href', '/ru/blog/category/engineering/');
  await expect(section).not.toContainText('Engineering');
  await page.goto('/cms-collection-sources/');
  await expect(section.getByRole('link', { name: /Engineering/ })).toHaveAttribute('href', '/blog/category/engineering/');
  await expect(section).not.toContainText('CMS hidden topic');

  const source = 'src/content/pages/en/cms-collection-sources.md';
  const russianSource = 'src/content/pages/ru/cms-collection-sources.md';
  const originalRussian = await readFile(russianSource);
  const title = page.locator('input[name="title"]');
  const sourceType = page.locator('select[name="blocks.5.source.type"]');
  const preset = page.locator('select[name="blocks.5.preset"]');
  async function openSource(changePreset = false) {
    await enterEditor(page, '/admin/index.html#/collections/edit/pagesEn/cms-collection-sources', title);
    await page.locator('[data-test="list-blocks"] [aria-roledescription="sortable"]')
      .getByText('Content — Features', { exact: true }).last().click();
    await expect(preset).toBeVisible();
    if (changePreset) {
      await expect(preset).toHaveValue('cards');
      await preset.selectOption('compact');
    } else {
      await expect(preset).toHaveValue('compact');
    }
    await page.getByRole('button', { name: 'Data source', exact: true })
      .and(page.locator('button:not([tabindex="-1"])')).click();
    await expect(sourceType).toBeVisible();
  }
  await openSource(true);
  await expect(sourceType).toHaveValue('blogCategories');
  await sourceType.selectOption('blogTags');
  await saveDocument(page);
  await expect.poll(async () => readFile(source, 'utf8')).toMatch(/type: blogTags/);
  await expect.poll(async () => (await request.get('/cms-collection-sources/')).text()).toContain('/blog/tag/test/');
  await page.goto('/cms-collection-sources/');
  await expect(section.getByRole('link', { name: 'Open topic: Test' })).toHaveAttribute('href', '/blog/tag/test/');
  await expect(section.getByRole('link')).toHaveCount(1);
  await openSource();
  await expect(sourceType).toHaveValue('blogTags');
  expect(await readFile(russianSource)).toEqual(originalRussian);
});
