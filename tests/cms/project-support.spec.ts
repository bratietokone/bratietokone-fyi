import { readFile } from 'node:fs/promises';
import { expect, test, enterEditor, saveDocument } from '../helpers/cms-browser';

const editor = '/admin/index.html#/collections/edit/projectsEn/cms-mini';
const file = 'src/content/projects/en/cms-mini.md';
const overview = '/projects/cms-mini/';
const child = overview + 'documentation/install/';
const ordinary = '/cms-support-fixture/';
const russian = '/ru/projects/cms-russian-mini/docs/';
const shared = 'https://example.invalid/support-shared';
const footer = 'https://example.invalid/support-footer';

test('Project support inherits, selects registry profiles and disables locally through Tina', async ({ page, request }) => {
  test.setTimeout(180000);
  const title = page.locator('input[name="title"]');
  const mode = page.locator('select[name="support.mode"]');
  const rows = page.locator('[data-test="list-support.platforms"] [aria-roledescription="sortable"]');
  const add = page.locator('[data-test="add-item-support.platforms"]');
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  async function open() {
    await enterEditor(page, editor, title);
    await page.getByRole('button', { name: /^Project support(?:\s|$)/ })
      .and(page.locator('button:not([tabindex="-1"])')).click();
    await expect(mode).toBeVisible();
  }
  async function show(path: string, blocks: string[], footerLinks: string[]) {
    await expect.poll(async () => {
      const response = await request.get(path, { maxRedirects: 0 });
      if (!response.ok()) return null;
      const html = await response.text();
      return Object.fromEntries(['blocks', 'footer'].map(placement => {
        const markup = html.match(new RegExp('data-support-placement="' + placement + '"[^>]*>[\\s\\S]*?</ul>'))?.[0] ?? '';
        return [placement, Array.from(markup.matchAll(/<a\b[^>]*\shref="([^"]+)"/g), match => match[1])];
      }));
    }).toEqual({ blocks, footer: footerLinks });
    await page.goto(path, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('main')).toBeVisible();
    for (const [placement, urls] of Object.entries({ blocks, footer: footerLinks })) {
      const links = page.locator('[data-support-placement="' + placement + '"] a');
      await expect(links).toHaveCount(urls.length);
      for (const [index, url] of urls.entries()) {
        await expect(links.nth(index)).toHaveAttribute('href', url);
        await expect(links.nth(index)).toHaveAttribute('rel', 'noopener noreferrer');
      }
    }
  }
  const originalRegistry = await readFile('src/config/support/support.json');
  const originalRu = await readFile('src/content/projects/ru/cms-russian-mini.md');
  await show(overview, [shared], [footer]);
  await show(child, [shared], [footer]);

  await test.step('Select profiles by stable ID, including a project-only placement and a disabled profile', async () => {
    await open();
    await mode.selectOption('selected');
    for (const [index, id] of ['test-shared', 'test-footer', 'test-disabled'].entries()) {
      // Reopen the group after each nested object edit using the panel back
      // control; the whole selection is saved together.
      await add.click();
      const field = page.locator('input[name="support.platforms.' + index + '.id"]');
      if (!(await field.isVisible())) await rows.nth(index).getByText('Platform reference', { exact: true }).click();
      await field.fill(id);
      await saveDocument(page);
      await open();
      await expect(rows).toHaveCount(index + 1);
    }
    await expect.poll(async () => readFile(file, 'utf8')).toContain('mode: selected');
    await expect(mode).toHaveValue('selected');
    for (const path of [overview, child]) await show(path, [footer, shared], [footer]);
    await show(ordinary, [shared], [footer]);
    await show(russian, [], [shared]);
  });
  await test.step('Disable project support without changing global placements or saved selection', async () => {
    await open();
    await mode.selectOption('disabled');
    await saveDocument(page);
    await show(overview, [], [footer]);
    await show(child, [], [footer]);
    await show(ordinary, [shared], [footer]);
    await open();
    await expect(mode).toHaveValue('disabled');
    await expect(rows).toHaveCount(3);
  });
  await test.step('Restore inheritance and select again, retaining references', async () => {
    await mode.selectOption('inherit');
    await saveDocument(page);
    await show(child, [shared], [footer]);
    await open();
    await expect(mode).toHaveValue('inherit');
    await mode.selectOption('selected');
    await saveDocument(page);
    await show(overview, [footer, shared], [footer]);
    await show(child, [footer, shared], [footer]);
    await open();
    await expect(mode).toHaveValue('selected');
    await expect(rows).toHaveCount(3);
  });
  expect(await readFile('src/config/support/support.json')).toEqual(originalRegistry);
  expect(await readFile('src/content/projects/ru/cms-russian-mini.md')).toEqual(originalRu);
  expect(errors, 'Uncaught editor or page errors').toEqual([]);
});
