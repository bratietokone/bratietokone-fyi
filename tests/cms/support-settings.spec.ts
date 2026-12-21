import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { expect, test, enterEditor, saveDocument } from '../helpers/cms-browser';
import { moveBefore } from '../helpers/cms-sortable';

const route = '/admin/index.html#/collections/edit/supportSettings/support';
const file = 'src/config/support/support.json';
const enRoute = '/cms-support-fixture/';
const ruRoute = '/ru/cms-support-fixture/';
const footerName = 'Fixture footer platform';
const sharedName = 'Fixture shared platform';
const disabledName = 'Fixture disabled platform';
const addedName = 'CMS added support platform';
const addedUrl = 'https://example.invalid/support-added';
const sharedUrl = 'https://example.invalid/support-shared';
const footerUrl = 'https://example.invalid/support-footer';
const enDescription = 'CMS saved English support description';
const ruDescription = 'Сохранённое описание поддержки CMS';

test('Author support settings add, edit, reorder, disable and remove platforms across locales', async ({ page, request }) => {
  test.setTimeout(240000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  const rows = page.locator('[data-test="list-platforms"] [aria-roledescription="sortable"]');
  const add = page.locator('[data-test="add-item-platforms"]');
  const row = (name: string) => rows.filter({ has: page.getByText(name, { exact: true }) });
  const input = (index: number, field: string) => page.locator('input[name="platforms.' + index + '.' + field + '"]');
  const description = (index: number, locale: string) => page.locator('textarea[name="platforms.' + index + '.' + locale + '.description"]');
  const openRoot = () => enterEditor(page, route, add);
  const readRegistry = async () => JSON.parse(await readFile(file, 'utf8'));

  async function expectOrder(names: string[]) {
    await expect(rows).toHaveCount(names.length);
    for (const [index, name] of names.entries()) {
      await expect(rows.nth(index).getByText(name, { exact: true })).toBeVisible();
    }
  }
  async function openItem(name: string, index: number) {
    await row(name).getByText(name, { exact: true }).click();
    await expect(input(index, 'name')).toBeVisible();
  }
  async function openLocale(index: number, locale: 'en' | 'ru') {
    const field = description(index, locale);
    if (!(await field.isVisible())) {
      const group = page.getByRole('button', { name: locale === 'en' ? 'English presentation' : 'Russian presentation', exact: true })
        .and(page.locator('button:not([tabindex="-1"])'));
      await expect(group).toBeVisible();
      await group.click();
    }
    await expect(field).toBeVisible();
    return field;
  }
  async function expectSavedOrder(ids: string[]) {
    await expect.poll(async () => (await readRegistry()).platforms.map((item: { id: string }) => item.id)).toEqual(ids);
  }
  // Check real dev HTML after Tina saves, then check the actual browser DOM.
  // Never visit payment/profile URLs; the shared browser fixture blocks external traffic.
  async function expectRendered(path: string, footer: string[], supportPage: string[], blocks: string[]) {
    const expected = { footer, page: supportPage, blocks };
    await expect.poll(async () => {
      const response = await request.get(path, { maxRedirects: 0 });
      if (!response.ok()) return null;
      const html = await response.text();
      return Object.fromEntries(Object.keys(expected).map(placement => {
        const markup = html.match(new RegExp('data-support-placement="' + placement + '"[^>]*>[\\s\\S]*?</ul>'))?.[0] ?? '';
        return [placement, Array.from(markup.matchAll(/<a\b[^>]*\shref="([^"]+)"/g), match => match[1])];
      }));
    }).toEqual(expected);
    const response = await page.goto(path, { waitUntil: 'domcontentloaded' });
    expect(response?.ok(), 'Public page HTTP status').toBe(true);
    await expect(page.locator('main')).toBeVisible();
    for (const [placement, urls] of Object.entries(expected)) {
      const scope = page.locator('[data-support-placement="' + placement + '"]');
      await expect(scope).toHaveCount(urls.length ? 1 : 0);
      // Locator assertions re-resolve against the current document if an
      // Astro HMR reload interrupts a DOM read. Keep exact count, ordering,
      // URL and link safety checks rather than a one-shot evaluateAll.
      const links = scope.locator('a');
      await expect(links).toHaveCount(urls.length);
      if (urls.length) await expect(scope).toBeVisible();
      for (const [index, url] of urls.entries()) {
        const link = links.nth(index);
        await expect(link).toHaveAttribute('href', url);
        await expect(link).toBeVisible();
        await expect(link).toHaveAttribute('target', '_blank');
        await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
      }
    }
  }

  await test.step('Verify initial localized placements and existing settings', async () => {
    await expectRendered(enRoute, [footerUrl], [sharedUrl], [sharedUrl]);
    await expectRendered(ruRoute, [sharedUrl], [sharedUrl], []);
    await openRoot();
    await expectOrder([footerName, sharedName, disabledName]);
    await openItem(sharedName, 1);
    await expect(input(1, 'url')).toHaveValue(sharedUrl);
    await expect(input(1, 'enabled')).toBeChecked();
  });

  await test.step('Reject an invalid ID and recover the original registry after a valid edit', async () => {
    const git = (args: string[]) => execFileSync('git', args, { stdio: ['ignore', 'pipe', 'pipe'] });
    expect(git(['remote']).toString().trim()).toBe('');
    expect(git(['log', '-1', '--format=%s']).toString().trim()).toBe('Isolated CMS test baseline');
    const original = git(['show', 'HEAD:' + file]);
    expect(original.toString()).toContain(sharedName);
    expect(await readFile(file)).toEqual(original);
    const originalSettings = JSON.parse(original.toString());
    const stableId = input(1, 'id');
    await expect(stableId).toHaveValue('test-shared');
    await stableId.fill('Not a valid ID');
    await stableId.blur();
    await expect(page.getByText('Enter a lowercase ID (letters, digits, hyphens).', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeDisabled();
    expect(await readFile(file)).toEqual(original);

    await stableId.fill('test-shared');
    const temporaryDescription = 'CMS temporary recovery description';
    await (await openLocale(1, 'en')).fill(temporaryDescription);
    await saveDocument(page);
    await expect.poll(async () => (await readRegistry()).platforms[1].en.description).toBe(temporaryDescription);
    expect((await readRegistry()).platforms[1].ru).toEqual(originalSettings.platforms[1].ru);
    await expect.poll(async () => (await (await request.get(enRoute)).text()).includes(temporaryDescription)).toBe(true);
    await expectRendered(ruRoute, [sharedUrl], [sharedUrl], []);
    await expect(page.locator('[data-support-placement="page"]')).toContainText(originalSettings.platforms[1].ru.description);
    await expect(page.locator('main')).not.toContainText(temporaryDescription);

    git(['restore', '--source=HEAD', '--', file]);
    expect(await readFile(file)).toEqual(original);
    await expect.poll(async () => (await (await request.get(enRoute)).text()).includes(temporaryDescription)).toBe(false);
    await expectRendered(enRoute, [footerUrl], [sharedUrl], [sharedUrl]);
    await expect(page.locator('[data-support-placement="page"]')).toContainText(originalSettings.platforms[1].en.description);
    await openRoot();
    await openItem(sharedName, 1);
    await expect(input(1, 'id')).toHaveValue('test-shared');
    await expect(await openLocale(1, 'en')).toHaveValue(originalSettings.platforms[1].en.description);
    expect(await readFile(file)).toEqual(original);
  });

  await test.step('Edit English placement and description without changing Russian presentation', async () => {
    const original = (await readRegistry()).platforms[1];
    await (await openLocale(1, 'en')).fill(enDescription);
    await input(1, 'en.footer').check();
    await input(1, 'en.blocks').uncheck();
    await saveDocument(page);
    await expect.poll(async () => (await readRegistry()).platforms[1].en).toMatchObject({
      description: enDescription, footer: true, page: true,
    });
    const updated = (await readRegistry()).platforms[1];
    expect(updated.en.blocks ?? false).toBe(false);
    expect(updated.ru).toMatchObject(original.ru);
    expect(updated.url).toBe(sharedUrl);
    expect(updated.logo).toBe(original.logo);
    await expectRendered(enRoute, [footerUrl, sharedUrl], [sharedUrl], []);
    await expect(page.locator('[data-support-placement="page"]')).toContainText(enDescription);
    await expectRendered(ruRoute, [sharedUrl], [sharedUrl], []);
    await expect(page.locator('[data-support-placement="page"]')).not.toContainText(enDescription);
    await openRoot();
    await openItem(sharedName, 1);
    await expect(await openLocale(1, 'en')).toHaveValue(enDescription);
    await expect(input(1, 'en.footer')).toBeChecked();
    await expect(input(1, 'en.blocks')).not.toBeChecked();
  });

  await test.step('Edit Russian description independently', async () => {
    await openRoot();
    await openItem(sharedName, 1);
    await (await openLocale(1, 'ru')).fill(ruDescription);
    await saveDocument(page);
    await expect.poll(async () => (await readRegistry()).platforms[1].ru.description).toBe(ruDescription);
    expect((await readRegistry()).platforms[1].en.description).toBe(enDescription);
    await expectRendered(ruRoute, [sharedUrl], [sharedUrl], []);
    await expect(page.locator('[data-support-placement="page"]')).toContainText(ruDescription);
  });

  await test.step('Add a new English-only platform and persist it', async () => {
    await openRoot();
    await add.click();
    await expect(rows).toHaveCount(4);
    // A non-template object list appends a row directly.
    if (!(await input(3, 'id').isVisible())) await rows.nth(3).getByText('Support platform', { exact: true }).click();
    await expect(input(3, 'id')).toBeVisible();
    await input(3, 'id').fill('test-added');
    await input(3, 'name').fill(addedName);
    await input(3, 'url').fill(addedUrl);
    await input(3, 'enabled').check();
    await (await openLocale(3, 'en')).fill('CMS added platform description');
    await input(3, 'en.footer').check();
    await input(3, 'en.page').check();
    await input(3, 'en.blocks').check();
    await saveDocument(page);
    await expectSavedOrder(['test-footer', 'test-shared', 'test-disabled', 'test-added']);
    await expect.poll(async () => (await readRegistry()).platforms[3]).toMatchObject({
      name: addedName, url: addedUrl, enabled: true,
      en: { footer: true, page: true, blocks: true, description: 'CMS added platform description' },
    });
    await expectRendered(enRoute, [footerUrl, sharedUrl, addedUrl], [sharedUrl, addedUrl], [addedUrl]);
    await expectRendered(ruRoute, [sharedUrl], [sharedUrl], []);
    await openRoot();
    await expectOrder([footerName, sharedName, disabledName, addedName]);
    await openItem(addedName, 3);
    await expect(input(3, 'url')).toHaveValue(addedUrl);
  });

  await test.step('Drag the new platform to first place and save the order', async () => {
    await openRoot();
    await moveBefore(page, row(addedName), row(footerName));
    await expectOrder([addedName, footerName, sharedName, disabledName]);
    await saveDocument(page);
    await expectSavedOrder(['test-added', 'test-footer', 'test-shared', 'test-disabled']);
    await expectRendered(enRoute, [addedUrl, footerUrl, sharedUrl], [addedUrl, sharedUrl], [addedUrl]);
    await openRoot();
    await expectOrder([addedName, footerName, sharedName, disabledName]);
  });

  await test.step('Disable an existing platform, delete a different platform and verify reload', async () => {
    await openItem(footerName, 1);
    await input(1, 'enabled').uncheck();
    await saveDocument(page);
    await expect.poll(async () => (await readRegistry()).platforms[1].enabled ?? false).toBe(false);
    await expectRendered(enRoute, [addedUrl, sharedUrl], [addedUrl, sharedUrl], [addedUrl]);
    await openRoot();
    await row(disabledName).locator('[data-test="delete-item-platforms.3"]').click();
    await expectOrder([addedName, footerName, sharedName]);
    await saveDocument(page);
    await expectSavedOrder(['test-added', 'test-footer', 'test-shared']);
    await openRoot();
    await expectOrder([addedName, footerName, sharedName]);
    await openItem(footerName, 1);
    await expect(input(1, 'enabled')).not.toBeChecked();
    await expect(input(1, 'url')).toHaveValue(footerUrl);
    await expectRendered(enRoute, [addedUrl, sharedUrl], [addedUrl, sharedUrl], [addedUrl]);
    await expectRendered(ruRoute, [sharedUrl], [sharedUrl], []);
    await expect(page.locator('[data-support-placement="page"]')).toContainText(ruDescription);
  });
  expect(errors, 'Uncaught editor or page errors').toEqual([]);
});

test('Author support Page Builder switches placement without changing registry or other locale', async ({ page, request }) => {
  // The preceding registry scenario gives the two placements distinct link
  // sets: the shared platform is enabled for pages but not embedded blocks.
  const path = '/cms-widget-settings/';
  const source = 'src/content/pages/en/cms-widget-settings.md';
  const russianPage = 'src/content/pages/ru/cms-support-fixture.md';
  const registryFile = 'src/config/support/support.json';
  const before = await Promise.all([readFile(registryFile), readFile(russianPage)]);
  const section = page.locator('#cms-widget-support');
  const placement = page.locator('select[name="blocks.15.placement"]');
  const added = 'https://example.invalid/support-added';
  const shared = 'https://example.invalid/support-shared';

  async function openBlock() {
    await enterEditor(page, '/admin/index.html#/collections/edit/pagesEn/cms-widget-settings', page.locator('input[name="title"]'));
    await page.locator('[data-test="list-blocks"] [aria-roledescription="sortable"]')
      .getByText('Conversion — Author support', { exact: true }).click();
    await expect(placement).toBeVisible();
  }

  async function showPlacement(mode: 'page' | 'blocks', expected: string[]) {
    await expect.poll(async () => {
      const response = await request.get(path, { maxRedirects: 0 });
      if (!response.ok()) return null;
      const markup = (await response.text()).match(/<section\b[^>]*\bid="cms-widget-support"[^>]*>[\s\S]*?<\/section>/)?.[0];
      if (!markup?.includes('data-support-placement="' + mode + '"')) return null;
      return Array.from(markup.matchAll(/<a\b[^>]*\shref="([^"]+)"/g), match => match[1]);
    }, { timeout: 30000 }).toEqual(expected);
    expect((await page.goto(path, { waitUntil: 'domcontentloaded' }))?.ok()).toBe(true);
    await expect(section.locator('[data-support-placement="' + mode + '"]')).toBeVisible();
    await expect(section.getByRole('link')).toHaveCount(expected.length);
    for (const [index, url] of expected.entries()) await expect(section.getByRole('link').nth(index)).toHaveAttribute('href', url);
  }

  await showPlacement('blocks', [added]);
  await openBlock();
  await expect(placement).toHaveValue('blocks');
  await placement.selectOption('page');
  await saveDocument(page);
  const saved = (await readFile(source, 'utf8')).split(/^  - /m).find(block => block.includes('id: cms-widget-support'));
  expect(saved).toMatch(/placement: page\b/);
  await openBlock();
  await expect(placement).toHaveValue('page');
  await showPlacement('page', [added, shared]);
  expect(await Promise.all([readFile(registryFile), readFile(russianPage)])).toEqual(before);
});
