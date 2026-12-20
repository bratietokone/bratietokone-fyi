import { readFile } from 'node:fs/promises';
import { expect, test, enterEditor, saveDocument } from '../helpers/cms-browser';
import { moveBefore } from '../helpers/cms-sortable';

const editRoute = '/admin/index.html#/collections/edit/pagesEn/cms-widget-settings';
const publicRoute = '/cms-widget-settings/';
const file = 'src/content/pages/en/cms-widget-settings.md';

async function openBlock(page: import('@playwright/test').Page, label: string) {
  await enterEditor(page, editRoute, page.locator('input[name="title"]'));
  const name = 'Content — ' + label;
  await page.locator('[data-test="list-blocks"] [aria-roledescription="sortable"]')
    .getByText(name, { exact: true }).click();
}

function savedBlock(id: string) {
  return readFile(file, 'utf8').then(saved => saved.split(/^  - /m).find(block => block.includes('id: ' + id)));
}

test('Steps switches presets and retains the edited order of nested items', async ({ page, request }) => {
  test.setTimeout(120000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const steps = page.locator('#cms-widget-steps');
  const illustration = steps.getByRole('img', { name: 'CMS steps illustration' });
  const preset = page.locator('select[name="blocks.4.preset"]');
  const items = page.locator('[data-test="list-blocks.4.stepItems"] [aria-roledescription="sortable"]');
  const renamed = 'CMS step prepare saved';

  await page.goto(publicRoute);
  await expect(illustration).toBeVisible();
  await openBlock(page, 'Steps');
  await expect(preset).toHaveValue('vertical');
  await items.first().getByText('CMS step prepare', { exact: true }).click();
  await page.locator('input[name="blocks.4.stepItems.0.title"]').fill(renamed);
  await saveDocument(page);
  await openBlock(page, 'Steps');
  await expect(items.first().getByText(renamed, { exact: true })).toBeVisible();

  await moveBefore(page, items.nth(1), items.first());
  await expect(items.first().getByText('CMS step review', { exact: true })).toBeVisible();
  await preset.selectOption('horizontal');
  await saveDocument(page);
  const saved = await savedBlock('cms-widget-steps');
  expect(saved).toMatch(/preset: horizontal\b/);
  expect(saved).toMatch(/CMS step review[\s\S]*CMS step prepare saved/);
  expect(saved).toContain('imageAlt: CMS steps illustration');

  await openBlock(page, 'Steps');
  await expect(preset).toHaveValue('horizontal');
  await expect(items.first().getByText('CMS step review', { exact: true })).toBeVisible();
  await expect(items.nth(1).getByText(renamed, { exact: true })).toBeVisible();
  await expect.poll(async () => {
    const response = await request.get(publicRoute);
    return response.ok() && (await response.text()).includes('CMS step prepare saved');
  }, { timeout: 30000 }).toBe(true);
  await page.goto(publicRoute);
  const rendered = steps.getByRole('listitem');
  await expect(rendered.getByRole('heading')).toHaveText(['CMS step review', renamed]);
  await expect(rendered.first().getByText('1', { exact: true })).toBeVisible();
  await expect(rendered.nth(1).getByText('2', { exact: true })).toBeVisible();
  await expect(illustration).toHaveCount(0);
});

test('Timeline saves an added dated ghost entry and alternating layout', async ({ page, request }) => {
  test.setTimeout(120000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1366, height: 900 });
  const timeline = page.locator('#cms-widget-timeline');
  const list = timeline.getByRole('list');
  const layout = page.locator('select[name="blocks.5.layout"]');
  const rows = page.locator('[data-test="list-blocks.5.timelineItems"] [aria-roledescription="sortable"]');
  const addedTitle = 'CMS timeline future';

  await page.goto(publicRoute);
  await expect(timeline.getByText('Spring 2024')).toBeVisible();
  await expect(timeline.getByRole('listitem')).toHaveCount(1);
  expect(await list.evaluate(node => getComputedStyle(node).display)).not.toBe('grid');
  await openBlock(page, 'Timeline');
  await expect(layout).toHaveValue('vertical');
  await layout.selectOption('alternate');
  await page.locator('[data-test="add-item-blocks.5.timelineItems"]').click();
  await expect(rows).toHaveCount(2);
  const title = page.locator('input[name="blocks.5.timelineItems.1.title"]');
  if (!(await title.isVisible())) await rows.nth(1).getByText('Entries', { exact: true }).click();
  await title.fill(addedTitle);
  await page.locator('input[name="blocks.5.timelineItems.1.date"]').fill('Winter 2024');
  await page.locator('input[name="blocks.5.timelineItems.1.ghost"]').check();
  await saveDocument(page);
  const saved = await savedBlock('cms-widget-timeline');
  expect(saved).toMatch(/layout: alternate\b/);
  expect(saved).toMatch(/date: Winter 2024[\s\S]*title: CMS timeline future|title: CMS timeline future[\s\S]*date: Winter 2024/);
  expect(saved).toMatch(/ghost: true\b/);

  await openBlock(page, 'Timeline');
  await expect(layout).toHaveValue('alternate');
  await rows.nth(1).getByText(addedTitle, { exact: true }).click();
  await expect(title).toHaveValue(addedTitle);
  await expect(page.locator('input[name="blocks.5.timelineItems.1.date"]')).toHaveValue('Winter 2024');
  await expect(page.locator('input[name="blocks.5.timelineItems.1.ghost"]')).toBeChecked();
  await expect.poll(async () => {
    const response = await request.get(publicRoute);
    return response.ok() && (await response.text()).includes(addedTitle);
  }, { timeout: 30000 }).toBe(true);
  await page.goto(publicRoute);
  await expect(timeline.getByRole('listitem').getByRole('heading')).toHaveText(['CMS timeline start', addedTitle]);
  await expect(timeline.locator('time')).toHaveText(['Spring 2024', 'Winter 2024']);
  const columns = () => list.evaluate(node => getComputedStyle(node).gridTemplateColumns.split(' ').length);
  expect(await columns()).toBe(2);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await list.evaluate(node => getComputedStyle(node).display)).not.toBe('grid');
});
