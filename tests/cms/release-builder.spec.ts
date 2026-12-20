import { readFile } from 'node:fs/promises';
import { expect, test, enterEditor, saveDocument } from '../helpers/cms-browser';
import { moveBefore } from '../helpers/cms-sortable';

const slug = 'cms-release-builder';
const file = 'src/content/projects/en/' + slug + '.md';
const route = '/projects/' + slug + '/';
const downloads = { label: 'Release downloads', type: 'releaseDownloads', title: 'CMS added downloads' };
const changelog = { label: 'Release changelog', type: 'releaseChangelog', title: 'CMS added changelog' };
const history = { label: 'Release history', type: 'releaseHistory', title: 'CMS added history' };

test('Tina Page Builder persists release blocks and their order, visibility and removal', async ({ page, request }) => {
  test.setTimeout(180000);
  const blocks = page.locator('[data-test="list-blocks"] [aria-roledescription="sortable"]');
  const label = (widget: typeof downloads) => 'Publishing — ' + widget.label;
  const row = (widget: typeof downloads) => blocks.filter({ has: page.getByText(label(widget), { exact: true }) });
  const title = (index: number) => page.locator('input[name="blocks.' + index + '.title"]');
  const enabled = (index: number) => page.locator('input[name="blocks.' + index + '.enabled"]');
  const rendered = page.locator('[data-release-widget]');
  const widgetOnPage = (widget: typeof downloads) => rendered.and(page.locator('[data-release-widget="' + widget.type + '"]'));
  const originalSnapshot = await readFile('src/config/releases/example/cms-tool.json');

  async function openEditor() {
    await enterEditor(page, '/admin/index.html#/collections/edit/projectsEn/' + slug, page.locator('input[name="title"]'));
    await expect(blocks.first()).toBeVisible();
  }

  async function openBlock(widget: typeof downloads, index: number) {
    await expect(blocks.nth(index).getByText(label(widget), { exact: true })).toBeVisible();
    await row(widget).getByText(label(widget), { exact: true }).click();
    await expect(title(index)).toBeVisible();
  }

  async function expectRendered(widgets: Array<typeof downloads>) {
    // Wait for Astro's file index independently of browser reloads or prefetches.
    await expect.poll(async () => {
      const response = await request.get(route, { maxRedirects: 0 });
      if (!response.ok()) return null;
      const html = await response.text();
      return Array.from(html.matchAll(/data-release-widget="([^"]+)"/g), match => match[1]);
    }, { timeout: 30000 }).toEqual(widgets.map(widget => widget.type));
    expect((await page.goto(route, { waitUntil: 'domcontentloaded' }))?.ok()).toBe(true);
    await expect(rendered).toHaveCount(widgets.length);
    for (const [index, widget] of widgets.entries()) {
      await expect(rendered.nth(index)).toHaveAttribute('data-release-widget', widget.type);
    }
    for (const widget of widgets) {
      await expect(widgetOnPage(widget).getByRole('heading', { name: widget.title, exact: true })).toBeVisible();
    }
  }

  await expectRendered([]);
  await openEditor();
  await expect(blocks).toHaveCount(1);

  await test.step('Add three release templates and edit their titles', async () => {
    for (const [offset, widget] of [downloads, changelog, history].entries()) {
      const index = offset + 1;
      await page.locator('[data-test="add-item-blocks"]').click();
      const picker = page.getByRole('dialog').filter({ has: page.getByPlaceholder('Filter...') });
      await picker.getByPlaceholder('Filter...').fill(widget.label);
      await picker.getByRole('button', { name: label(widget), exact: true }).click();
      await openBlock(widget, index);
      await title(index).fill(widget.title);
      await enabled(index).check();
      await saveDocument(page);
      await openEditor();
      await openBlock(widget, index);
      await expect(title(index)).toHaveValue(widget.title);
      await expect(enabled(index)).toBeChecked();
      await openEditor();
    }
  });

  await test.step('Reorder blocks and verify rendered snapshot content', async () => {
    await moveBefore(page, row(changelog), row(downloads));
    await expect(blocks.nth(1).getByText(label(changelog), { exact: true })).toBeVisible();
    await saveDocument(page);
    await expectRendered([changelog, downloads, history]);
    await expect(widgetOnPage(changelog).locator('[data-release-notes]')).toContainText('Fixture notes v1-stable');
    await expect(widgetOnPage(downloads).getByRole('link', { name: 'cms-tool.rpm' })).toHaveAttribute('href', /\/v1-stable\/cms-tool\.rpm$/);
    await expect(widgetOnPage(downloads).getByRole('link', { name: 'cms-tool.zip' })).toHaveCount(0);
    await expect(widgetOnPage(history).locator('[data-release-tag="v0-old"]')).toBeVisible();
  });

  const withHistory = await readFile(file);
  await test.step('Disable and re-enable history without changing its position or saved fields', async () => {
    await openEditor();
    await openBlock(history, 3);
    await enabled(3).uncheck();
    await saveDocument(page);
    expect(await readFile(file, 'utf8')).toContain(history.title);
    await expectRendered([changelog, downloads]);
    await openEditor();
    await openBlock(history, 3);
    await expect(title(3)).toHaveValue(history.title);
    await expect(enabled(3)).not.toBeChecked();
    await enabled(3).check();
    await saveDocument(page);
    expect(await readFile(file)).toEqual(withHistory);
    await expectRendered([changelog, downloads, history]);
  });

  await test.step('Remove history without changing the saved sibling blocks or release snapshot', async () => {
    await openEditor();
    await expect(blocks).toHaveCount(4);
    await row(history).locator('[data-test="delete-item-blocks.3"]').click();
    await saveDocument(page);
    const saved = await readFile(file, 'utf8');
    expect(saved).toMatch(/CMS added changelog[\s\S]*CMS added downloads/);
    expect(saved).not.toMatch(/releaseHistory|CMS added history/);
    await openEditor();
    await expect(blocks).toHaveCount(3);
    await expect(row(history)).toHaveCount(0);
    await expectRendered([changelog, downloads]);
    expect(await readFile('src/config/releases/example/cms-tool.json')).toEqual(originalSnapshot);
  });
});
