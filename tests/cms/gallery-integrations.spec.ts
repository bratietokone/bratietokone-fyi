import { readFile } from 'node:fs/promises';
import { expect, test, enterEditor, saveDocument } from '../helpers/cms-browser';
import type { APIRequestContext, Locator, Page } from '@playwright/test';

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

const countColumns = (grid: Locator) =>
  grid.evaluate(node => getComputedStyle(node).gridTemplateColumns.split(' ').length);

test('Gallery opens and navigates an image viewer, then saves a plain responsive grid', async ({ page, request }) => {
  test.setTimeout(120000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1366, height: 900 });
  const gallery = page.locator('#cms-widget-gallery');
  const grid = gallery.getByRole('list');
  const rows = page.locator('[data-test="list-blocks.8.galleryImages"] [aria-roledescription="sortable"]');
  const columns = page.locator('input[name="blocks.8.columns"]');
  const lightbox = page.locator('input[name="blocks.8.lightbox"]');
  const caption = page.locator('input[name="blocks.8.galleryImages.1.caption"]');
  const alt = page.locator('input[name="blocks.8.galleryImages.1.alt"]');
  const nextCaption = 'CMS gallery second frame saved';
  const nextAlt = 'CMS gallery logo saved';

  await page.goto(publicRoute);
  expect(await countColumns(grid)).toBe(3);
  await page.waitForFunction(() => !!customElements.get('aw-gallery'));
  const opener = gallery.getByRole('button', { name: 'Open image: CMS gallery infrastructure' });
  await opener.focus();
  await opener.press('Enter');
  const viewer = gallery.getByRole('dialog', { name: 'Image viewer' });
  await expect(viewer).toBeVisible();
  await expect(viewer.getByRole('img', { name: 'CMS gallery infrastructure' })).toBeVisible();
  await expect(viewer).toContainText('CMS gallery first frame');
  await page.keyboard.press('ArrowRight');
  const nextImage = viewer.getByRole('img', { name: 'CMS gallery logo' });
  await expect(nextImage).toBeVisible();
  await expect.poll(() => nextImage.evaluate(node => (node as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  await expect(viewer).toContainText('CMS gallery second frame');
  await page.keyboard.press('Escape');
  await expect(viewer).toBeHidden();

  await openBlock(page, 'Gallery');
  await expect(lightbox).toBeChecked();
  await lightbox.uncheck();
  await columns.fill('4');
  await rows.nth(1).getByText('CMS gallery second frame', { exact: true }).click();
  await caption.fill(nextCaption);
  await alt.fill(nextAlt);
  await saveDocument(page);
  const saved = await savedBlock('cms-widget-gallery');
  expect(saved).toMatch(/columns: 4\b/);
  expect(saved).toMatch(/lightbox: false\b/);
  expect(saved).toContain('alt: ' + nextAlt);
  await openBlock(page, 'Gallery');
  await expect(lightbox).not.toBeChecked();
  await expect(columns).toHaveValue('4');
  await rows.nth(1).getByText(nextCaption, { exact: true }).click();
  await expect(alt).toHaveValue(nextAlt);

  await showSaved(page, request, nextCaption);
  expect(await countColumns(grid)).toBe(4);
  await expect(gallery.locator('dialog')).toHaveCount(0);
  await expect(gallery.locator('button:disabled')).toHaveCount(2);
  await expect(gallery.getByRole('img', { name: nextAlt })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await countColumns(grid)).toBe(1);
});

test('Integrations persists a linked logo and preserves the unlinked icon card', async ({ page, request }) => {
  test.setTimeout(120000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1366, height: 900 });
  const integrations = page.locator('#cms-widget-integrations');
  const grid = integrations.getByRole('list');
  const rows = page.locator('[data-test="list-blocks.9.integrationItems"] [aria-roledescription="sortable"]');
  const columns = page.locator('input[name="blocks.9.columns"]');
  const href = page.locator('input[name="blocks.9.integrationItems.1.href"]');
  const alt = page.locator('input[name="blocks.9.integrationItems.1.imageAlt"]');
  const description = page.locator('textarea[name="blocks.9.integrationItems.1.description"]');
  const nextAlt = 'CMS integration logo saved';
  const nextDescription = 'CMS integration description saved';

  await page.goto(publicRoute);
  expect(await countColumns(grid)).toBe(3);
  await expect(integrations.getByRole('link')).toHaveCount(0);
  await openBlock(page, 'Integrations');
  await columns.fill('5');
  await rows.nth(1).getByText('CMS integration with image', { exact: true }).click();
  await href.fill('/about/');
  await alt.fill(nextAlt);
  await description.fill(nextDescription);
  await saveDocument(page);
  const saved = await savedBlock('cms-widget-integrations');
  expect(saved).toMatch(/columns: 5\b/);
  expect(saved).toContain('href: /about/');
  expect(saved).toContain('imageAlt: ' + nextAlt);
  await openBlock(page, 'Integrations');
  await expect(columns).toHaveValue('5');
  await rows.nth(1).getByText('CMS integration with image', { exact: true }).click();
  await expect(href).toHaveValue('/about/');
  await expect(alt).toHaveValue(nextAlt);
  await expect(description).toHaveValue(nextDescription);

  await showSaved(page, request, nextDescription);
  expect(await countColumns(grid)).toBe(5);
  const link = integrations.getByRole('link', { name: /CMS integration with image/ });
  await expect(link).toHaveAttribute('href', '/about/');
  await expect(link).toHaveAttribute('target', '_blank');
  await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  await expect(link.getByRole('img', { name: nextAlt })).toBeVisible();
  const iconCard = integrations.getByRole('listitem').filter({ hasText: 'CMS integration with icon' });
  await expect(iconCard.locator('svg[data-icon="tabler:server"]')).toHaveCount(1);
  await expect(iconCard.getByRole('link')).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await countColumns(grid)).toBe(2);
});
