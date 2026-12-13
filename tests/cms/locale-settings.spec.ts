import { readFile, stat } from 'node:fs/promises';
import { expect, test, enterEditor, saveDocument, waitForCreatedDocumentList } from '../helpers/cms-browser';

const enFile = 'src/content/pages/en/cms-test-page.md';
const ruFile = 'src/content/pages/ru/cms-test-page.md';
const enSettings = 'src/content/settings/en.json';
const ruSettings = 'src/content/settings/ru.json';
const admin = '/admin/index.html#';
const enRoute = '/cms-test-page/';
const ruRoute = '/ru/cms-test-page/';
const publishedTitle = 'Русская тестовая страница опубликована';
const savedDescription = 'Описание русской страницы сохранено';
const savedFooter = 'Сохранённый русский подвал';

test('Russian draft creation, publication, settings and language navigation are isolated', async ({ page, request }) => {
  test.setTimeout(240000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const title = page.locator('input[name="title"]');
  const description = page.locator('textarea[name="description"]');
  const key = page.locator('input[name="translationKey"]');
  const draft = page.locator('input[name="draft"]');
  const filename = page.locator('input[name="filename"]');
  const initialEn = await readFile(enFile);
  const languageLabel = page.locator('input[name="languageLabel"]');

  async function waitForRoute(path: string, status: number, content?: string) {
    await expect.poll(async () => {
      const response = await request.get(path, { maxRedirects: 0 });
      return response.status() === status && (!content || (await response.text()).includes(content));
    }).toBe(true);
  }
  async function openSettings(locale: 'En' | 'Ru', label: string, ready: ReturnType<typeof page.locator>) {
    await enterEditor(page, admin + '/collections/edit/siteSettings' + locale + '/' + locale.toLowerCase(), languageLabel);
    if (!(await ready.isVisible())) {
      await page.getByRole('button', { name: label, exact: true })
        .and(page.locator('button:not([tabindex="-1"])')).click({ timeout: 15000 });
    }
    await expect(ready).toBeVisible();
  }
  async function openRussian() {
    await enterEditor(page, admin + '/collections/edit/pagesRu/cms-test-page', title);
  }

  await test.step('Enable English language switcher through settings', async () => {
    const switcher = page.locator('input[name="header.showLanguageSwitcher"]');
    await openSettings('En', 'Header', switcher);
    await expect(switcher).not.toBeChecked();
    await switcher.check();
    await saveDocument(page);
    await expect.poll(async () => JSON.parse(await readFile(enSettings, 'utf8')).header.showLanguageSwitcher).toBe(true);
    await waitForRoute(enRoute, 200, 'aria-label="Language: RU"');
  });
  const unchangedEnSettings = await readFile(enSettings);

  await test.step('Create a Russian draft using the actual Tina creation form', async () => {
    await expect(stat(ruFile)).rejects.toMatchObject({ code: 'ENOENT' });
    await waitForRoute(ruRoute, 404);
    await enterEditor(page, admin + '/collections/new/pagesRu', title);
    // Tina derives filenames from ASCII title characters. Set the title first,
    // unlock the filename field and assign the stable shared route explicitly.
    await title.fill('Русская тестовая страница');
    await description.fill('Русский черновик');
    await key.fill('cms-test-page');
    await draft.check();
    await expect(filename).toBeVisible();
    if (!(await filename.isEnabled())) await filename.locator('..').click({ timeout: 15000 });
    await expect(filename).toBeEnabled();
    await filename.fill('cms-test-page');
    await saveDocument(page);
    await waitForCreatedDocumentList(page, 'pagesRu');
    await expect.poll(async () => readFile(ruFile, 'utf8').catch(() => '')).toContain('draft: true');
    await openRussian();
    await expect(title).toHaveValue('Русская тестовая страница');
    await expect(key).toHaveValue('cms-test-page');
    await expect(draft).toBeChecked();
    await waitForRoute(ruRoute, 404);
  });

  await test.step('Edit and publish the translation, without changing English content', async () => {
    await title.fill(publishedTitle);
    await description.fill(savedDescription);
    await draft.uncheck();
    await saveDocument(page);
    await expect.poll(async () => {
      const markdown = await readFile(ruFile, 'utf8');
      return markdown.includes(publishedTitle) && markdown.includes(savedDescription) &&
        /^draft:\s+false\s*$/m.test(markdown) && /^translationKey:\s+cms-test-page\s*$/m.test(markdown);
    }).toBe(true);
    await openRussian();
    await expect(title).toHaveValue(publishedTitle);
    await expect(description).toHaveValue(savedDescription);
    await expect(draft).not.toBeChecked();
    await waitForRoute(ruRoute, 200, publishedTitle);
    expect(await readFile(enFile)).toEqual(initialEn);
    expect(await readFile(enSettings)).toEqual(unchangedEnSettings);
  });

  await test.step('Save independent Russian footer settings', async () => {
    const footer = page.locator('textarea[name="footer.footerText"]');
    await openSettings('Ru', 'Footer', footer);
    await expect(footer).toHaveValue('Исходный русский подвал');
    await footer.fill(savedFooter);
    await saveDocument(page);
    await expect.poll(async () => JSON.parse(await readFile(ruSettings, 'utf8')).footer.footerText).toBe(savedFooter);
    await openSettings('Ru', 'Footer', footer);
    await expect(footer).toHaveValue(savedFooter);
    expect(await readFile(enSettings)).toEqual(unchangedEnSettings);
    expect(await readFile(enFile)).toEqual(initialEn);
    await waitForRoute(ruRoute, 200, savedFooter);
  });

  await test.step('Check language routes and switch between locale homepages', async () => {
    await page.goto(ruRoute);
    await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
    await expect(page).toHaveTitle(new RegExp(publishedTitle));
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', savedDescription);
    const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
    expect(new URL(canonical!).pathname).toBe(ruRoute);
    await expect(page.locator('body > footer')).toContainText(savedFooter);
    await expect(page.locator('body')).not.toContainText('CMS synthetic site');
    await expect(page.locator('#header').getByRole('link', { name: 'Русский тестовый сайт' })).toHaveAttribute('href', '/ru/');
    const serviceLink = page.locator('#header').getByRole('link', { name: 'Тестовые услуги' });
    await expect(serviceLink).toHaveAttribute('href', '/ru/services/');
    await serviceLink.click();
    await expect(page).toHaveURL(/\/ru\/services\/$/);
    await expect(page.locator('main')).toContainText('Русские тестовые услуги');
    await page.getByRole('link', { name: 'Язык: EN' }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('body > footer')).toContainText('CMS initial footer text');
    await page.getByRole('link', { name: 'Language: RU' }).click();
    await expect(page).toHaveURL(/\/ru\/$/);
    await expect(page.locator('main')).toContainText('Русская тестовая главная');
    await expect(page.locator('body > footer')).toContainText(savedFooter);
    await page.goto(enRoute);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page).toHaveTitle(/CMS browser saved title/);
    await expect(page.locator('body > footer')).not.toContainText(savedFooter);
    await expect(page).not.toHaveTitle(new RegExp(publishedTitle));
  });

  expect(errors, 'Uncaught editor or page errors').toEqual([]);
});
