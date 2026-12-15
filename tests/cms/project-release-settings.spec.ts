import { readFile } from 'node:fs/promises';
import { expect, test, enterEditor, saveDocument } from '../helpers/cms-browser';

const enEditor = '/admin/index.html#/collections/edit/projectsEn/cms-mini';
const ruEditor = '/admin/index.html#/collections/edit/projectsRu/cms-russian-mini';
const file = 'src/content/projects/en/cms-mini.md';
const ruFile = 'src/content/projects/ru/cms-russian-mini.md';
const flags = ['syncEnabled', 'includePrereleases', 'showVersion', 'showHistory', 'showNotes', 'showDownloads'] as const;

test('GitHub Releases project settings persist through Tina without changing the other locale', async ({ page, request }) => {
  test.setTimeout(180000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  const title = page.locator('input[name="title"]');
  const repository = page.locator('input[name="releaseSettings.repository"]');
  const flag = (name: typeof flags[number]) => page.locator('input[name="releaseSettings.' + name + '"]');
  const rows = page.locator('[data-test="list-releaseSettings.assetFilters"] [aria-roledescription="sortable"]');
  const add = page.locator('[data-test="add-item-releaseSettings.assetFilters"]');
  const originalRu = await readFile(ruFile);
  const originalSnapshot = await readFile('src/config/releases/example/cms-tool.json');
  const overview = '/projects/cms-mini/';
  const nested = overview + 'documentation/install/';
  async function rendered(path: string) {
    const response = await request.get(path, { maxRedirects: 0 });
    return response.ok() ? response.text() : '';
  }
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
    expect(await rendered(overview)).not.toContain('data-release-widget=');
    await repository.fill('Example/CMS-Tool');
    for (const name of flags) await flag(name).check();
    await saveDocument(page);
    await expect.poll(() => readFile(file, 'utf8')).toContain('repository: Example/CMS-Tool');
    await open();
    await expect(repository).toHaveValue('Example/CMS-Tool');
    await expectFlags(flags);
    await expect.poll(() => rendered(overview)).toContain('data-release-widget="releaseHistory"');
    await expect.poll(() => rendered(nested)).toContain('data-release-tag="v0-old"');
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
    await expect.poll(async () => {
      const html = await rendered(nested);
      return html.includes('cms-tool.rpm') && html.includes('cms-tool-linux.tar.gz') && !html.includes('cms-tool.zip');
    }).toBe(true);
  });

  await test.step('Synchronization and display options are independent', async () => {
    await flag('syncEnabled').uncheck();
    await flag('showHistory').uncheck();
    await saveDocument(page);
    await open();
    await expectFlags(flags.filter(name => name !== 'syncEnabled' && name !== 'showHistory'));
    await expect.poll(async () => {
      const html = await rendered(overview);
      return html.includes('data-release-widget="releaseLatest"') && !html.includes('data-release-widget="releaseHistory"');
    }).toBe(true);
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
  await test.step('Add a release block through Page Builder and verify actual browser rendering', async () => {
    await enterEditor(page, enEditor, title);
    const blocks = page.locator('[data-test="list-blocks"] [aria-roledescription="sortable"]');
    await expect(blocks).toHaveCount(6);
    await page.locator('[data-test="add-item-blocks"]').click();
    const picker = page.getByRole('dialog').filter({ has: page.getByPlaceholder('Filter...') });
    await expect(picker).toBeVisible();
    await picker.getByPlaceholder('Filter...').fill('Latest release');
    await picker.getByRole('button', { name: 'Publishing — Latest release', exact: true }).click();
    await expect(blocks).toHaveCount(7);
    await blocks.nth(6).getByText('Publishing — Latest release', { exact: true }).click();
    await page.locator('input[name="blocks.6.title"]').fill('CMS added release version');
    await page.locator('input[name="blocks.6.enabled"]').check();
    await saveDocument(page);
    await expect.poll(() => rendered(overview)).toContain('CMS added release version');
    await page.goto(overview, { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: 'CMS added release version' })).toBeVisible();
    await expect(page.locator('[data-release-widget="releaseLatest"]')).toHaveCount(2);
    await expect(page.locator('[data-release-notes]').first()).toContainText('<script>release-probe</script>');
    await expect(page.locator('[data-release-notes] script')).toHaveCount(0);
    await expect(page.locator('[data-release-widget="releaseDownloads"] a[href$="/cms-tool.zip"]')).toHaveCount(0);
    await page.goto('/ru/projects/cms-russian-mini/docs/', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: 'Последняя версия' })).toBeVisible();
    await expect(page.locator('[data-release-widget="releaseLatest"] [data-release-tag]')).toHaveCount(1);
    await expect(page.locator('[data-release-tag="v1-stable"]')).toBeVisible();
    await expect(page.locator('[data-release-widget="releaseDownloads"]')).toHaveCount(0);
  });
  expect(await readFile('src/config/releases/example/cms-tool.json')).toEqual(originalSnapshot);
  expect(errors, 'Uncaught editor errors').toEqual([]);
});
