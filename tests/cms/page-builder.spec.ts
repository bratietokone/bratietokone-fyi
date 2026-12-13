import { readFile } from 'node:fs/promises';
import type { Page, Locator } from '@playwright/test';
import { expect, test, enterEditor, saveDocument } from '../helpers/cms-browser';

const editRoute = '/admin/index.html#/collections/edit/pagesEn/cms-builder-page';
const file = 'src/content/pages/en/cms-builder-page.md';
const hero = 'Openers — Hero';
const content = 'Content — Content';
const note = 'Content — Note / callout';
const heroText = 'CMS builder original hero';
const removedText = 'CMS builder removable content';
const noteText = 'CMS builder added note';
const noteDescription = 'CMS builder saved callout description';
const chosenIcon = 'tabler:server';

function blocks(page: Page) {
  return page.locator('[data-test="list-blocks"] [aria-roledescription="sortable"]');
}

function block(page: Page, label: string) {
  return blocks(page).filter({ has: page.getByText(label, { exact: true }) });
}

async function openBlock(page: Page, label: string, index: number) {
  await block(page, label).getByText(label, { exact: true }).click();
  const title = page.locator('input[name="blocks.' + index + '.title"]');
  await expect(title).toBeVisible();
  return title;
}

async function openRoot(page: Page) {
  await enterEditor(page, editRoute, page.locator('input[name="title"]'));
  await expect(blocks(page).first()).toBeVisible();
}

// The pinned Tina version attaches its DnD listeners to the grab handle,
// with a 100 ms activation delay. Wait for actual drag activation.
// @dnd-kit/core 6.3.1 also keeps its document-level click suppression
// listener for 50 ms after detach(). A human cannot normally hit Save
// that quickly, but Playwright can. Allow that documented cooldown before
// the next interaction, not a generic application-readiness sleep.
async function moveBefore(page: Page, item: Locator, target: Locator) {
  const handle = item.locator('[class*="cursor-[grab]"]');
  await handle.scrollIntoViewIfNeeded();
  await target.scrollIntoViewIfNeeded();
  const from = await handle.boundingBox();
  const to = await target.boundingBox();
  expect(from).not.toBeNull();
  expect(to).not.toBeNull();
  await page.mouse.move(from!.x + from!.width / 2, from!.y + from!.height / 2);
  await page.mouse.down();
  try {
    await expect(item).toHaveAttribute('aria-pressed', 'true');
    await page.mouse.move(from!.x + from!.width / 2, to!.y + to!.height / 4, { steps: 15 });
  } finally {
    await page.mouse.up();
  }
  await expect(page.locator('[aria-roledescription="sortable"][aria-pressed="true"]')).toHaveCount(0);
  // Source: @dnd-kit/core@6.3.1, AbstractPointerSensor.detach().
  // Run the timer in the browser, after pointerup has been dispatched.
  await page.evaluate(() => new Promise<void>((resolve) => setTimeout(resolve, 75)));
}

async function expectOrder(page: Page, labels: string[]) {
  await expect(blocks(page)).toHaveCount(labels.length);
  for (let i = 0; i < labels.length; i++) {
    await expect(blocks(page).nth(i).getByText(labels[i], { exact: true })).toBeVisible();
  }
}

async function expectMarkdownOrder(titles: string[]) {
  await expect.poll(async () => {
    const markdown = await readFile(file, 'utf8');
    const indices = titles.map((title) => markdown.indexOf(title));
    return indices.every((index, i) => index >= 0 && (i === 0 || index > indices[i - 1]));
  }).toBe(true);
}

test('Page Builder adds, edits, reorders, disables and removes blocks with a saved icon', async ({ page, request }) => {
  test.setTimeout(180000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const rendered = async () => {
    const response = await request.get('/cms-builder-page/', { maxRedirects: 0 });
    return response.ok() ? response.text() : '';
  };

  await openRoot(page);
  await expectOrder(page, [hero, content]);

  await test.step('Add callout and edit fields', async () => {
    await page.locator('[data-test="add-item-blocks"]').click();
    await page.getByPlaceholder('Filter...').fill('Note / callout');
    await page.getByRole('button', { name: note, exact: true }).click();
    await expectOrder(page, [hero, content, note]);
    const title = await openBlock(page, note, 2);
    await title.fill(noteText);
    await page.locator('textarea[name="blocks.2.noteDescription"]').fill(noteDescription);
    const enabled = page.locator('input[name="blocks.2.enabled"]');
    await enabled.check();
    await expect(enabled).toBeChecked();
  });

  await test.step('Search icon libraries, choose icon and save', async () => {
    const field = page.locator('input[name="blocks.2.icon"]');
    await page.getByRole('button', { name: 'Choose icon', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Choose an icon' });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Flat Color', exact: true }).click();
    await dialog.getByRole('searchbox', { name: 'Search icons' }).fill('zzzz-no-such-icon-zzzz');
    await expect(dialog.getByText('No matching icons. Try another name.')).toBeVisible();
    await dialog.getByRole('button', { name: 'Tabler', exact: true }).click();
    await dialog.getByRole('searchbox', { name: 'Search icons' }).fill('server');
    await dialog.getByRole('button', { name: chosenIcon, exact: true }).click();
    await expect(dialog).not.toBeVisible();
    await expect(field).toHaveValue(chosenIcon);
    await saveDocument(page);
    await expectMarkdownOrder([heroText, removedText, noteText]);
    expect(await readFile(file, 'utf8')).toContain(chosenIcon);
    await expect.poll(rendered).toContain(noteDescription);
    await page.goto('/cms-builder-page/');
    const section = page.locator('section').filter({ hasText: noteDescription });
    await expect(section).toBeVisible();
    await expect(section.locator('svg[data-icon="tabler:server"]')).toHaveCount(1);
    await openRoot(page);
    await expectOrder(page, [hero, content, note]);
    await openBlock(page, note, 2);
    await expect(page.locator('input[name="blocks.2.icon"]')).toHaveValue(chosenIcon);
    await openRoot(page);
  });

  await test.step('Drag the new block above the original hero and save', async () => {
    await moveBefore(page, block(page, note), block(page, hero));
    await expectOrder(page, [note, hero, content]);
    await saveDocument(page);
    await expectMarkdownOrder([noteText, heroText, removedText]);
    await expect.poll(async () => {
      const html = await rendered();
      const a = html.indexOf(noteText);
      const b = html.indexOf(heroText);
      const c = html.indexOf(removedText);
      return a >= 0 && b > a && c > b;
    }).toBe(true);
    await openRoot(page);
    await expectOrder(page, [note, hero, content]);
  });

  await test.step('Disable content without deleting it', async () => {
    await openBlock(page, content, 2);
    const enabled = page.locator('input[name="blocks.2.enabled"]');
    await expect(enabled).toBeChecked();
    await enabled.uncheck();
    await saveDocument(page);
    await expectMarkdownOrder([noteText, heroText, removedText]);
    await expect.poll(async () => {
      const html = await rendered();
      return html.includes(noteText) && html.includes(heroText) && !html.includes(removedText);
    }, { timeout: 30000 }).toBe(true);
    await openRoot(page);
    await openBlock(page, content, 2);
    await expect(page.locator('input[name="blocks.2.enabled"]')).not.toBeChecked();
    await openRoot(page);
  });

  await test.step('Delete disabled block and confirm final document', async () => {
    await block(page, content).locator('[data-test="delete-item-blocks.2"]').click();
    await expectOrder(page, [note, hero]);
    await saveDocument(page);
    await expectMarkdownOrder([noteText, heroText]);
    expect(await readFile(file, 'utf8')).not.toContain(removedText);
    await openRoot(page);
    await expectOrder(page, [note, hero]);
    await openBlock(page, note, 0);
    await expect(page.locator('input[name="blocks.0.title"]')).toHaveValue(noteText);
    await expect(page.locator('input[name="blocks.0.icon"]')).toHaveValue(chosenIcon);
    await expect.poll(async () => {
      const html = await rendered();
      return html.includes(noteDescription) && html.includes(heroText) && !html.includes(removedText);
    }).toBe(true);
  });

  expect(errors, 'Uncaught editor or page errors').toEqual([]);
});
