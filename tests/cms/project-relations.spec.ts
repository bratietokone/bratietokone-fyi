import { readFile } from 'node:fs/promises';
import { expect, test, enterEditor, saveDocument } from '../helpers/cms-browser';

const newsFile = 'src/content/news/en/cms-detail.md';
const projectRef = 'src/content/projects/en/cms-mini.md';
const projectPath = '/projects/cms-mini/';
const newsPath = '/news/cms-detail/';

test('Tina saves a locale-local project link and the site derives both directions', async ({ page, request }) => {
  const title = page.locator('input[name="title"]');
  const route = '/admin/index.html#/collections/edit/newsEn/cms-detail';
  const list = page.locator('[data-test="list-relatedProjects"]');
  const add = page.locator('[data-test="add-item-relatedProjects"]');
  const unchangedProject = await readFile(projectRef);
  await enterEditor(page, route, title);
  await add.click();
  const choice = page.locator('button[role="combobox"]:visible').filter({ hasText: 'Choose an option...' });
  await list.getByText('Project', { exact: true }).click({ timeout: 15000 });
  await choice.click();
  await expect(page.getByPlaceholder('Search reference...')).toBeVisible();
  await expect(page.getByRole('option').filter({ hasText: 'Русский мини-сайт' })).toHaveCount(0);
  const option = page.getByRole('option').filter({ hasText: 'CMS mini-site (cms-mini)' });
  await expect(option).toBeVisible({ timeout: 15000 });
  await option.click();
  await saveDocument(page);
  await expect.poll(() => readFile(newsFile, 'utf8')).toContain(projectRef);
  await enterEditor(page, route, title);
  await expect(list.getByText('cms-mini', { exact: true })).toBeVisible();

  await expect.poll(async () => (await (await request.get(newsPath)).text()).includes('data-related="projects"')).toBe(true);
  await page.goto(newsPath);
  const projectLink = page.locator('[data-related="projects"]').getByRole('link', { name: 'CMS mini-site' });
  await expect(projectLink).toHaveAttribute('href', projectPath);
  await projectLink.click();
  const related = page.locator('[data-related="publications"]');
  await expect(related.getByRole('link', { name: 'CMS reference news' })).toHaveAttribute('href', newsPath);
  await expect(related).not.toContainText('CMS archived en news');
  expect(await readFile(projectRef)).toEqual(unchangedProject);
});
