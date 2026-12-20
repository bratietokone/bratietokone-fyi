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
  const columns = page.locator('input[name="blocks.5.columns"]');
  async function openFeatures() {
    await enterEditor(page, '/admin/index.html#/collections/edit/pagesEn/cms-collection-sources', title);
    await page.locator('[data-test="list-blocks"] [aria-roledescription="sortable"]')
      .getByText('Content — Features', { exact: true }).last().click();
    await expect(preset).toBeVisible();
  }
  async function openSource() {
    await page.getByRole('button', { name: 'Data source', exact: true })
      .and(page.locator('button:not([tabindex="-1"])')).click();
    await expect(sourceType).toBeVisible();
  }
  await openFeatures();
  await expect(preset).toHaveValue('cards');
  await preset.selectOption('compact');
  await openSource();
  await expect(sourceType).toHaveValue('blogCategories');
  await sourceType.selectOption('blogTags');
  await saveDocument(page);
  await expect.poll(async () => readFile(source, 'utf8')).toMatch(/type: blogTags/);
  await expect.poll(async () => (await request.get('/cms-collection-sources/')).text()).toContain('/blog/tag/test/');
  await page.goto('/cms-collection-sources/');
  await expect(section.getByRole('link', { name: 'Open topic: Test' })).toHaveAttribute('href', '/blog/tag/test/');
  await expect(section.getByRole('link')).toHaveCount(1);
  await openFeatures();
  await expect(preset).toHaveValue('compact');
  await openSource();
  await expect(sourceType).toHaveValue('blogTags');

  await openFeatures();
  await preset.selectOption('grid');
  await columns.fill('4');
  await saveDocument(page);
  const markdown = await readFile(source, 'utf8');
  const topicBlock = markdown.slice(markdown.lastIndexOf('id: cms-home-topics'));
  expect(topicBlock).toMatch(/preset:\s+grid\b/);
  expect(topicBlock).toMatch(/columns:\s+4\b/);
  expect(topicBlock).toMatch(/type:\s+blogTags\b/);
  await openFeatures();
  await expect(preset).toHaveValue('grid');
  await expect(columns).toHaveValue('4');
  await openSource();
  await expect(sourceType).toHaveValue('blogTags');

  await expect.poll(async () => (await request.get('/cms-collection-sources/')).text())
    .toContain('lg:grid-cols-4');
  await page.goto('/cms-collection-sources/');
  const grid = section.locator('.grid').filter({ has: page.getByRole('heading', { name: 'Test', level: 3, exact: true }) });
  await expect(grid).toHaveCount(1);
  await expect(grid.getByRole('link', { name: 'Open topic: Test' })).toHaveAttribute('href', '/blog/tag/test/');
  await expect(grid.getByRole('link')).toHaveCount(1);
  const trackCount = () => grid.evaluate(element => getComputedStyle(element).gridTemplateColumns.split(' ').length);
  await expect.poll(trackCount).toBe(4);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(trackCount).toBe(1);
  await expect(grid.getByRole('link', { name: 'Open topic: Test' })).toBeVisible();
  expect(await readFile(russianSource)).toEqual(originalRussian);
});
