import { readFile } from 'node:fs/promises';
import { expect, test, enterEditor, saveDocument } from '../helpers/cms-browser';
import type { APIRequestContext, Page } from '@playwright/test';

const publicRoute = '/cms-widget-settings/';
const editRoute = '/admin/index.html#/collections/edit/pagesEn/cms-widget-settings';
const file = 'src/content/pages/en/cms-widget-settings.md';

async function openBlock(page: Page, label: string) {
  await enterEditor(page, editRoute, page.locator('input[name="title"]'));
  await page.locator('[data-test="list-blocks"] [aria-roledescription="sortable"]')
    .getByText('Content — ' + label, { exact: true }).click();
}

function savedBlock(id: string) {
  return readFile(file, 'utf8').then(saved => saved.split(/^  - /m).find(block => block.includes('id: ' + id)));
}

async function showSaved(page: Page, request: APIRequestContext, text: string) {
  await expect.poll(async () => {
    const response = await request.get(publicRoute, { maxRedirects: 0 });
    return response.ok() && (await response.text()).includes(text);
  }, { timeout: 30000 }).toBe(true);
  expect((await page.goto(publicRoute, { waitUntil: 'domcontentloaded' }))?.ok()).toBe(true);
}

test('Feature tabs retain edited fields and switch the visible panel with the keyboard', async ({ page, request }) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 1366, height: 900 });
  const section = page.locator('#cms-widget-tabs');
  const tablist = section.getByRole('tablist');
  const orientation = page.locator('select[name="blocks.6.orientation"]');
  const reversed = page.locator('input[name="blocks.6.isReversed"]');
  const rows = page.locator('[data-test="list-blocks.6.tabItems"] [aria-roledescription="sortable"]');
  const title = page.locator('input[name="blocks.6.tabItems.1.title"]');
  const alt = page.locator('input[name="blocks.6.tabItems.1.imageAlt"]');
  const renamed = 'CMS tab detail saved';

  await page.goto(publicRoute);
  await expect(tablist).toHaveAttribute('aria-orientation', 'vertical');
  const initialImage = section.getByRole('img', { name: 'CMS overview illustration' });
  await expect(initialImage).toBeVisible();
  expect((await initialImage.boundingBox())!.x).toBeLessThan((await tablist.boundingBox())!.x);
  await openBlock(page, 'Feature tabs');
  await expect(orientation).toHaveValue('vertical');
  await expect(reversed).toBeChecked();
  await orientation.selectOption('horizontal');
  await rows.nth(1).getByText('CMS tab detail', { exact: true }).click();
  await title.fill(renamed);
  await alt.fill('CMS saved detail illustration');
  await saveDocument(page);
  const saved = await savedBlock('cms-widget-tabs');
  expect(saved).toMatch(/orientation: horizontal\b/);
  expect(saved).toContain('imageAlt: CMS saved detail illustration');
  await openBlock(page, 'Feature tabs');
  await expect(orientation).toHaveValue('horizontal');
  await expect(reversed).toBeChecked();
  await rows.nth(1).getByText(renamed, { exact: true }).click();
  await expect(title).toHaveValue(renamed);
  await expect(alt).toHaveValue('CMS saved detail illustration');

  await showSaved(page, request, renamed);
  await expect(tablist).toHaveAttribute('aria-orientation', 'horizontal');
  const first = tablist.getByRole('tab', { name: 'CMS tab overview' });
  const second = tablist.getByRole('tab', { name: renamed });
  await expect(first).toHaveAttribute('aria-selected', 'true');
  await expect(second).toHaveAttribute('aria-controls', 'cms-widget-tabs-panel-1');
  await expect(section.locator('#cms-widget-tabs-panel-1')).toBeHidden();
  await page.waitForFunction(() => !!customElements.get('aw-tabs'));
  await first.focus();
  await first.press('ArrowRight');
  await expect(second).toBeFocused();
  await expect(second).toHaveAttribute('aria-selected', 'true');
  const panel = section.getByRole('tabpanel', { name: renamed });
  await expect(panel.getByRole('img', { name: 'CMS saved detail illustration' })).toBeVisible();
  await expect(panel).toContainText('Synthetic second tab.');
  await second.press('Home');
  await expect(first).toBeFocused();
  await expect(initialImage).toBeVisible();
});

test('Bento persists four columns, card spans and an added icon card', async ({ page, request }) => {
  test.setTimeout(120000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1366, height: 900 });
  const section = page.locator('#cms-widget-bento');
  const grid = section.locator('.grid');
  const columns = page.locator('input[name="blocks.7.columns"]');
  const span = page.locator('input[name="blocks.7.bentoItems.0.span"]');
  const rowSpan = page.locator('input[name="blocks.7.bentoItems.0.rowSpan"]');
  const url = page.locator('input[name="blocks.7.bentoItems.0.href"]');
  const rows = page.locator('[data-test="list-blocks.7.bentoItems"] [aria-roledescription="sortable"]');
  const count = () => grid.evaluate(node => getComputedStyle(node).gridTemplateColumns.split(' ').length);

  await page.goto(publicRoute);
  expect(await count()).toBe(3);
  await openBlock(page, 'Bento grid');
  await columns.fill('4');
  await rows.first().getByText('CMS Bento image card', { exact: true }).click();
  await span.fill('3');
  await rowSpan.fill('2');
  await url.fill('/about/');
  await saveDocument(page);

  await openBlock(page, 'Bento grid');
  await expect(columns).toHaveValue('4');
  await rows.first().getByText('CMS Bento image card', { exact: true }).click();
  await expect(span).toHaveValue('3');
  await expect(rowSpan).toHaveValue('2');
  await expect(url).toHaveValue('/about/');
  await openBlock(page, 'Bento grid');
  await page.locator('[data-test="add-item-blocks.7.bentoItems"]').click();
  await expect(rows).toHaveCount(2);
  const addedTitle = page.locator('input[name="blocks.7.bentoItems.1.title"]');
  if (!(await addedTitle.isVisible())) await rows.nth(1).getByText('Cards', { exact: true }).click();
  await addedTitle.fill('CMS Bento icon card');
  await page.getByRole('button', { name: 'Choose icon', exact: true }).click();
  const picker = page.getByRole('dialog', { name: 'Choose an icon' });
  await picker.getByRole('searchbox', { name: 'Search icons' }).fill('server');
  await picker.getByRole('button', { name: 'tabler:server', exact: true }).click();
  await saveDocument(page);
  const saved = await savedBlock('cms-widget-bento');
  expect(saved).toMatch(/columns: 4\b/);
  expect(saved).toMatch(/^\s+icon: (?:tabler:server|'tabler:server'|"tabler:server")\s*$/m);
  await openBlock(page, 'Bento grid');
  await rows.nth(1).getByText('CMS Bento icon card', { exact: true }).click();
  await expect(addedTitle).toHaveValue('CMS Bento icon card');
  await expect(page.locator('input[name="blocks.7.bentoItems.1.icon"]')).toHaveValue('tabler:server');

  await showSaved(page, request, 'CMS Bento icon card');
  expect(await count()).toBe(4);
  const card = section.getByRole('link', { name: /CMS Bento image card/ });
  await expect(card).toHaveAttribute('href', '/about/');
  await expect(card.getByRole('img', { name: 'CMS Bento illustration' })).toBeVisible();
  await expect(card).toHaveCSS('grid-column-end', 'span 3');
  await expect(card).toHaveCSS('grid-row-end', 'span 2');
  await expect(section.locator('svg[data-icon="tabler:server"]')).toHaveCount(1);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await count()).toBe(1);
  await expect(card).toHaveCSS('grid-column-end', 'auto');
});
