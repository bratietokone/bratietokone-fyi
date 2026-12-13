import { readFile } from 'node:fs/promises';
import { expect, test, enterEditor, saveDocument } from '../helpers/cms-browser';

const editRoute = '/admin/index.html#/collections/edit/pagesEn/cms-icon-picker';
const publicRoute = '/cms-icon-picker/';
const file = 'src/content/pages/en/cms-icon-picker.md';
const description = 'CMS icon picker synthetic callout';
const initialIcon = 'tabler:server';
const flatIcon = 'flat-color-icons:about';
const manualIcon = 'tabler:cpu';

test('Icon Picker paginates, searches, selects, accepts manual entry and clears saved icons', async ({ page }) => {
  test.setTimeout(180000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const field = page.locator('input[name="blocks.0.icon"]');
  const dialog = page.getByRole('dialog', { name: 'Choose an icon' });
  const search = dialog.getByRole('searchbox', { name: 'Search icons' });
  const nav = dialog.getByRole('navigation', { name: 'Icon result pages' });
  const pageNumber = nav.getByRole('spinbutton', { name: 'Page number' });
  const tablerTiles = dialog.getByRole('button', { name: /^tabler:/ });
  const flatTiles = dialog.getByRole('button', { name: /^flat-color-icons:/ });
  const status = dialog.getByText(/^Showing /);
  const first = nav.getByRole('button', { name: 'First page' });
  const previous = nav.getByRole('button', { name: 'Previous page' });
  const next = nav.getByRole('button', { name: 'Next page' });
  const last = nav.getByRole('button', { name: 'Last page' });

  async function openNote() {
    await enterEditor(page, editRoute, page.locator('input[name="title"]'));
    const label = 'Content — Note / callout';
    await page.locator('[data-test="list-blocks"] [aria-roledescription="sortable"]')
      .getByText(label, { exact: true }).click();
    await expect(field).toBeVisible();
  }

  async function openPicker() {
    await page.getByRole('button', { name: 'Choose icon', exact: true }).click();
    await expect(dialog).toBeVisible();
    await expect(search).toBeFocused();
  }

  async function showCallout() {
    await page.goto(publicRoute);
    const section = page.locator('section').filter({ hasText: description });
    await expect(section).toBeVisible();
    return section;
  }

  async function expectSavedIcon(icon: string, previousIcon: string) {
    await expect.poll(async () => {
      const markdown = await readFile(file, 'utf8');
      return markdown.includes(description) && !markdown.includes(previousIcon) &&
        (!icon || markdown.includes(icon));
    }).toBe(true);
    await openNote();
    await expect(field).toHaveValue(icon);
    const section = await showCallout();
    await expect(section.locator('svg[data-icon="' + previousIcon + '"]')).toHaveCount(0);
    if (icon) await expect(section.locator('svg[data-icon="' + icon + '"]')).toHaveCount(1);
    await openNote();
    await expect(field).toHaveValue(icon);
  }

  await openNote();
  await expect(field).toHaveValue(initialIcon);

  await test.step('Navigate Tabler catalog and verify page boundaries', async () => {
    await openPicker();
    await expect(tablerTiles).toHaveCount(96);
    await expect(dialog.getByRole('button', { name: initialIcon, exact: true }))
      .toHaveAttribute('aria-pressed', 'true');
    await expect(first).toBeDisabled();
    await expect(previous).toBeDisabled();
    await expect(pageNumber).toHaveValue('1');
    await expect(status).toHaveText(/^Showing 1–96 of \d+ icons$/);
    const firstNames = await tablerTiles.evaluateAll((tiles) => tiles.map((tile) => tile.getAttribute('aria-label')));

    await next.click();
    await expect(pageNumber).toHaveValue('2');
    await expect(status).toHaveText(/^Showing 97–192 of \d+ icons$/);
    await expect(tablerTiles).toHaveCount(96);
    const secondNames = await tablerTiles.evaluateAll((tiles) => tiles.map((tile) => tile.getAttribute('aria-label')));
    expect(new Set(secondNames).size).toBe(96);
    expect(secondNames.filter((name) => firstNames.includes(name))).toEqual([]);
    await previous.click();
    await expect(pageNumber).toHaveValue('1');
    await expect(status).toHaveText(/^Showing 1–96 of \d+ icons$/);
    expect(await tablerTiles.evaluateAll((tiles) => tiles.map((tile) => tile.getAttribute('aria-label'))))
      .toEqual(firstNames);

    await pageNumber.fill('3');
    await pageNumber.press('Enter');
    await expect(pageNumber).toHaveValue('3');
    await expect(status).toHaveText(/^Showing 193–288 of \d+ icons$/);

    const max = Number(await pageNumber.getAttribute('max'));
    const total = Number((await status.innerText()).match(/of (\d+) icons$/)?.[1]);
    expect(max).toBe(Math.ceil(total / 96));
    expect(max).toBeGreaterThan(3);
    await last.click();
    await expect(pageNumber).toHaveValue(String(max));
    await expect(next).toBeDisabled();
    await expect(last).toBeDisabled();
    await expect(status).toHaveText('Showing ' + ((max - 1) * 96 + 1) + '–' + total + ' of ' + total + ' icons');
    await expect(tablerTiles).toHaveCount(total - (max - 1) * 96);

    await first.click();
    await expect(pageNumber).toHaveValue('1');
    await pageNumber.fill(String(max + 10));
    await pageNumber.press('Enter');
    await expect(pageNumber).toHaveValue(String(max));
    await expect(next).toBeDisabled();
    await pageNumber.fill('0');
    await pageNumber.press('Enter');
    await expect(pageNumber).toHaveValue('1');
    await expect(previous).toBeDisabled();
  });

  await test.step('Reset paging on search and library change; dismiss without changing the icon', async () => {
    await next.click();
    await expect(pageNumber).toHaveValue('2');
    await search.fill('server');
    await expect(status).toHaveText(/^Showing 1–\d+ of \d+ icons$/);
    await expect(tablerTiles.first()).toBeVisible();
    const matches = await tablerTiles.evaluateAll((tiles) => tiles.map((tile) => tile.getAttribute('aria-label')));
    expect(matches.every((name) => name?.includes('server'))).toBe(true);
    await dialog.getByRole('button', { name: 'Flat Color', exact: true }).click();
    await expect(search).toHaveValue('');
    await expect(flatTiles.first()).toBeVisible();
    await expect(status).toHaveText(/^Showing 1–\d+ of \d+ icons$/);
    await expect(tablerTiles).toHaveCount(0);
    await search.press('Escape');
    await expect(dialog).not.toBeVisible();
    await expect(field).toHaveValue(initialIcon);
  });

  await test.step('Select a Flat Color icon, save and reopen', async () => {
    await openPicker();
    await dialog.getByRole('button', { name: 'Flat Color', exact: true }).click();
    await search.fill('about');
    await dialog.getByRole('button', { name: flatIcon, exact: true }).click();
    await expect(dialog).not.toBeVisible();
    await expect(field).toHaveValue(flatIcon);
    await saveDocument(page);
    await expectSavedIcon(flatIcon, initialIcon);
  });

  await test.step('Replace by manual entry, save and verify the rendered SVG', async () => {
    await field.fill(manualIcon);
    await expect(field).toHaveValue(manualIcon);
    await saveDocument(page);
    await expectSavedIcon(manualIcon, flatIcon);
  });

  await test.step('Clear the explicit icon, save and reopen', async () => {
    await page.getByRole('button', { name: 'Clear icon', exact: true }).click();
    await expect(field).toHaveValue('');
    await expect(page.getByRole('button', { name: 'Clear icon', exact: true })).toHaveCount(0);
    await saveDocument(page);
    await expectSavedIcon('', manualIcon);
    const markdown = await readFile(file, 'utf8');
    expect(markdown).not.toContain(initialIcon);
    expect(markdown).not.toContain(flatIcon);
    expect(markdown).not.toMatch(/^\s*icon:\s*['"]?[\w-]+:[\w-]+/m);
  });

  expect(errors, 'Uncaught editor or page errors').toEqual([]);
});
