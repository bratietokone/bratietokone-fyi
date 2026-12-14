import { readFile } from 'node:fs/promises';
import { expect, test, enterEditor, saveDocument } from '../helpers/cms-browser';

const enEditor = '/admin/index.html#/collections/edit/projectsEn/cms-mini';
const ruEditor = '/admin/index.html#/collections/edit/projectsRu/cms-russian-mini';
const file = 'src/content/projects/en/cms-mini.md';
const ruFile = 'src/content/projects/ru/cms-russian-mini.md';
const flags = ['syncEnabled', 'includePrereleases', 'showVersion', 'showHistory', 'showNotes', 'showDownloads'] as const;

test('GitHub Releases project settings persist through Tina without changing the other locale', async ({ page }) => {
  test.setTimeout(180000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  const title = page.locator('input[name="title"]');
  const repository = page.locator('input[name="releaseSettings.repository"]');
  const flag = (name: typeof flags[number]) => page.locator('input[name="releaseSettings.' + name + '"]');
  const rows = page.locator('[data-test="list-releaseSettings.assetFilters"] [aria-roledescription="sortable"]');
  const add = page.locator('[data-test="add-item-releaseSettings.assetFilters"]');
  const originalRu = await readFile(ruFile);
  async function open(path = enEditor) {
    await enterEditor(page, path, title);
    await page.getByRole('button', { name: /^GitHub Releases(?:\s|$)/ })
      .and(page.locator('button:not([tabindex="-1"])')).click();
    await expect(repository).toBeVisible();
  }
  async function expectFlags(on: readonly string[]) {
    for (const name of flags) {
      if (on.includes(name)) await expect(flag(name)).toBeChecked();
      else await expect(flag(name)).not.toBeChecked();
    }
  }

  await test.step('Default settings are disabled and saving is explicit', async () => {
    await open();
    await expect(repository).toHaveValue('');
    await expectFlags([]);
    await repository.fill('Example/CMS-Tool');
    for (const name of flags) await flag(name).check();
    await saveDocument(page);
    await expect.poll(() => readFile(file, 'utf8')).toContain('repository: Example/CMS-Tool');
    await open();
    await expect(repository).toHaveValue('Example/CMS-Tool');
    await expectFlags(flags);
  });

  await test.step('Add literal filename filters and reopen saved values', async () => {
    for (const [index, suffix] of ['.rpm', '-linux.tar.gz'].entries()) {
      await add.click();
      const field = page.locator('input[name="releaseSettings.assetFilters.' + index + '.suffix"]');
      if (!(await field.isVisible())) await rows.nth(index).getByText('Asset suffix', { exact: true }).click();
      await field.fill(suffix);
      await saveDocument(page);
      await open();
      await expect(rows).toHaveCount(index + 1);
      await expect(rows.nth(index).getByText(suffix, { exact: true })).toBeVisible();
    }
    const saved = await readFile(file, 'utf8');
    // YAML may quote a scalar starting with a hyphen. Check the exact
    // value, accepting either valid serialization, not a byte-level format.
    expect(saved).toMatch(/^\s+- suffix: (?:\.rpm|'\.rpm'|"\.rpm")\s*$/m);
    expect(saved).toMatch(/^\s+- suffix: (?:-linux\.tar\.gz|'-linux\.tar\.gz'|"-linux\.tar\.gz")\s*$/m);
    for (const [index, suffix] of ['.rpm', '-linux.tar.gz'].entries()) {
      await rows.nth(index).getByText(suffix, { exact: true }).click();
      await expect(page.locator('input[name="releaseSettings.assetFilters.' + index + '.suffix"]')).toHaveValue(suffix);
      await open();
    }
    await expectFlags(flags);
  });

  await test.step('Synchronization and display options are independent', async () => {
    await flag('syncEnabled').uncheck();
    await flag('showHistory').uncheck();
    await saveDocument(page);
    await open();
    await expectFlags(flags.filter(name => name !== 'syncEnabled' && name !== 'showHistory'));
    await expect(repository).toHaveValue('Example/CMS-Tool');
    await expect(rows).toHaveCount(2);
    await flag('syncEnabled').check();
    await saveDocument(page);
    await open();
    await expectFlags(flags.filter(name => name !== 'showHistory'));
    await expect(rows).toHaveCount(2);
  });

  await test.step('Russian settings use the same repository identity but independent display choices', async () => {
    await open(ruEditor);
    await expect(repository).toHaveValue('example/cms-tool');
    await expectFlags(['showVersion']);
    expect(await readFile(ruFile)).toEqual(originalRu);
    await open();
    await expect(repository).toHaveValue('Example/CMS-Tool');
    await expectFlags(flags.filter(name => name !== 'showHistory'));
    await expect(rows).toHaveCount(2);
  });
  expect(errors, 'Uncaught editor errors').toEqual([]);
});
