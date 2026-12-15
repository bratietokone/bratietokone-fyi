import { readFile, stat } from 'node:fs/promises';
import { expect, test, enterEditor, saveDocument, waitForCreatedDocumentList } from '../helpers/cms-browser';

const admin = '/admin/index.html#';
const publicRoute = '/cms-collection-sources/';
const ruRoute = '/ru/cms-collection-sources/';
const sourceFile = 'src/content/pages/en/cms-collection-sources.md';
const cases = [
  { collection: 'projects', type: 'project', section: '#cms-projects' },
  { collection: 'services', type: 'service', section: '#cms-services' },
  { collection: 'articles', type: 'article', section: '#cms-recent', day: '14' },
  { collection: 'news', type: 'news', section: '#cms-recent', day: '16' },
] as const;

test('collection drafts, publication and widget source filters persist through Tina', async ({ page, request }) => {
  test.setTimeout(240000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  // Fix Date only, not timers. The real calendar opens in June 2024,
  // allowing deterministic publication ordering without selecting today's date.
  await page.clock.setFixedTime(new Date('2024-06-15T12:00:00.000Z'));
  const title = page.locator('input[name="title"]');
  const description = page.locator('textarea[name="description"]');
  const key = page.locator('input[name="translationKey"]');
  const draft = page.locator('input[name="draft"]');
  const featured = page.locator('input[name="featured"]');
  const filename = page.locator('input[name="filename"]');
  const projects = page.locator('#cms-projects');
  const recent = page.locator('#cms-recent');

  async function showSite(expected: string[], path = publicRoute) {
    await expect.poll(async () => {
      const response = await request.get(path, { maxRedirects: 0 });
      if (!response.ok()) return false;
      const html = await response.text();
      return expected.every((value) => html.includes(value));
    }).toBe(true);
    // Public routes are full documents, not Tina's hash-only editor routes.
    // Avoid an intermediate about:blank navigation competing with Astro HMR.
    // Reload when checking the same public route again so the browser still
    // verifies a fresh response rather than the previous DOM.
    const navigation = { waitUntil: 'domcontentloaded' as const, timeout: 30000 };
    const current = new URL(page.url());
    const response = current.pathname === path && !current.search && !current.hash
      ? await page.reload(navigation)
      : await page.goto(path, navigation);
    expect(response?.status()).toBe(200);
    await expect(page).toHaveURL(url => url.pathname === path && !url.search && !url.hash);
    await expect(page.locator('main')).toBeVisible();
  }
  async function assertNoDrafts() {
    await expect(page.locator('main')).not.toContainText('CMS excluded draft');
    await expect(page.locator('main')).not.toContainText('CMS created draft');
  }
  async function chooseDate(day: string) {
    const trigger = page.locator('label[for="publishedAt"]').locator('..').locator('[aria-haspopup="dialog"]');
    await expect(trigger).toBeVisible();
    await trigger.click({ timeout: 15000 });
    // DayPicker v9 supplies a date-bearing accessible name for each day.
    const date = page.getByRole('button', { name: new RegExp('June ' + day + '(?:th)?, 2024') });
    await expect(date).toBeVisible({ timeout: 15000 });
    await date.click({ timeout: 15000 });
    await page.keyboard.press('Escape');
  }

  await test.step('Initial empty/filtered sources and localized records', async () => {
    await showSite(['CMS project source is empty', 'CMS older article']);
    await expect(projects).toContainText('CMS project source is empty');
    await expect(projects).not.toContainText('CMS regular project');
    await expect(projects).not.toContainText('CMS manual project');
    await assertNoDrafts();
    await showSite(cases.map(({ type }) => 'CMS Russian ' + type), ruRoute);
    await expect(page.locator('html')).toHaveAttribute('lang', 'ru');
    await expect(page.locator('main')).not.toContainText('CMS older article');
    await assertNoDrafts();
  });

  for (const item of cases) {
    await test.step('Create, edit and publish ' + item.collection, async () => {
      const file = 'src/content/' + item.collection + '/en/cms-created.md';
      const ruFile = 'src/content/' + item.collection + '/ru/cms-created.md';
      const originalRu = await readFile(ruFile);
      const draftTitle = 'CMS created draft ' + item.type;
      const publishedTitle = 'CMS published ' + item.type;
      const savedDescription = 'CMS saved description for ' + item.type;
      const openRecord = () => enterEditor(page, admin + '/collections/edit/' + item.collection + 'En/cms-created', title);
      await expect(stat(file)).rejects.toMatchObject({ code: 'ENOENT' });
      await enterEditor(page, admin + '/collections/new/' + item.collection + 'En', title);
      await title.fill(draftTitle);
      await description.fill('Synthetic draft.');
      await key.fill('cms-created');
      await draft.check();
      if (item.collection !== 'news') await featured.check();
      if (item.collection === 'projects') {
        await page.locator('select[name="status"]').selectOption('development');
      }
      if ('day' in item) await chooseDate(item.day);
      if (!(await filename.isEnabled())) await filename.locator('..').click({ timeout: 15000 });
      await filename.fill('cms-created');
      await saveDocument(page);
      await waitForCreatedDocumentList(page, item.collection + 'En');
      await expect.poll(async () => readFile(file, 'utf8').catch(() => '')).toContain('draft: true');
      await openRecord();
      await expect(title).toHaveValue(draftTitle);
      await expect(draft).toBeChecked();
      await showSite(['CMS project cards']);
      await assertNoDrafts();
      if (item.collection === 'articles' || item.collection === 'news') {
        expect((await request.get('/' + item.collection + '/cms-created/', { maxRedirects: 0 })).status()).toBe(404);
      }

      await openRecord();
      await title.fill(publishedTitle);
      await description.fill(savedDescription);
      await draft.uncheck();
      if (item.collection === 'projects') {
        await page.locator('select[name="status"]').selectOption('active');
        await page.getByRole('button', { name: 'Links', exact: true })
          .and(page.locator('button:not([tabindex="-1"])')).click({ timeout: 15000 });
        await page.locator('input[name="links.website"]').fill('https://example.invalid/cms-project');
      }
      if (item.collection === 'services') {
        await page.locator('input[name="icon"]').fill('tabler:server');
      }
      if (item.collection === 'news') {
        await page.getByRole('button', { name: 'Target', exact: true })
          .and(page.locator('button:not([tabindex="-1"])')).click({ timeout: 15000 });
        await page.locator('select[name="target.type"]').selectOption('external');
        await page.locator('input[name="target.url"]').fill('https://example.invalid/cms-news');
      }
      await saveDocument(page);
      await expect.poll(async () => {
        const markdown = await readFile(file, 'utf8');
        return markdown.includes(publishedTitle) && markdown.includes(savedDescription) &&
          /^draft:\s+false\s*$/m.test(markdown) && /^translationKey:\s+cms-created\s*$/m.test(markdown);
      }).toBe(true);
      await openRecord();
      await expect(title).toHaveValue(publishedTitle);
      await expect(description).toHaveValue(savedDescription);
      await expect(draft).not.toBeChecked();
      if (item.collection !== 'news') await expect(featured).toBeChecked();
      if (item.collection === 'projects') await expect(page.locator('select[name="status"]')).toHaveValue('active');
      if ('day' in item) {
        expect(await readFile(file, 'utf8')).toMatch(new RegExp('2024-06-' + item.day + 'T'));
      }
      expect(await readFile(ruFile)).toEqual(originalRu);
      await showSite([publishedTitle, savedDescription]);
      const section = page.locator(item.section);
      await expect(section.getByText(publishedTitle, { exact: true })).toBeVisible();
      await expect(section).toContainText(savedDescription);
      await assertNoDrafts();
      if (item.collection === 'projects') {
        await expect(projects.locator('a[href="https://example.invalid/cms-project"]').first()).toBeVisible();
      }
      if (item.collection === 'services') {
        await expect(section.locator('svg[data-icon="tabler:server"]').first()).toBeVisible();
      }
    });
  }

  await test.step('Publications sort by date, filter by collection and exclude drafts', async () => {
    await expect(recent.locator('article h3')).toHaveText(['CMS published news', 'CMS published article']);
    await expect(recent).not.toContainText('CMS older article');
    await expect(page.locator('#cms-featured-articles article h3')).toHaveText(['CMS published article']);
    await expect(page.locator('#cms-news article h3')).toHaveText(['CMS published news', 'CMS reference news']);
    await expect(recent.getByRole('link', { name: 'CMS published article' })).toHaveAttribute('href', '/articles/cms-created/');
    await expect(recent.getByRole('link', { name: 'CMS published news' })).toHaveAttribute('href', '/news/cms-created/');
    // Keep the real editor-created publication checks in this scenario;
    // the separate publication-detail scenario uses immutable fixtures.
    for (const [kind, name] of [['articles', 'article'], ['news', 'news']] as const) {
      const path = '/' + kind + '/cms-created/';
      await expect.poll(async () => (await request.get(path, { maxRedirects: 0 })).status()).toBe(200);
      await recent.getByRole('link', { name: 'CMS published ' + name }).click({ timeout: 15000 });
      await expect(page).toHaveURL(new RegExp(path + '$'));
      await expect(page.locator('main h1')).toHaveText('CMS published ' + name);
      await expect(page.locator('html')).toHaveAttribute('lang', 'en');
      await expect(page.locator('main time[datetime]').first()).toBeVisible();
      await expect(page.locator('meta[property="og:type"]')).toHaveAttribute('content', 'article');
      expect(new URL((await page.locator('link[rel="canonical"]').getAttribute('href'))!).pathname).toBe(path);
      await expect(page.locator('main a[href="/publications/"]')).toBeVisible();
      if (kind === 'news') {
        await expect(page.locator('main [data-news-target]')).toHaveAttribute('href', 'https://example.invalid/cms-news');
      }
      await showSite(['CMS published news', 'CMS published article']);
    }
  });

  await test.step('Archive, hide and restore articles and news without changing their publication date', async () => {
    for (const [kind, name] of [['articles', 'article'], ['news', 'news']] as const) {
      const path = '/' + kind + '/cms-created/';
      const file = 'src/content/' + kind + '/en/cms-created.md';
      const originalRu = await readFile('src/content/' + kind + '/ru/cms-created.md');
      const originalDate = (await readFile(file, 'utf8')).match(/^publishedAt: (.+)$/m)?.[1];
      expect(originalDate).toBeTruthy();
      const state = page.locator('select[name="editorialState"]');
      const openRecord = () => enterEditor(page, admin + '/collections/edit/' + kind + 'En/cms-created', title);
      const status = async () => (await request.get(path, { maxRedirects: 0 })).status();
      await openRecord();
      await state.selectOption('archived');
      await saveDocument(page);
      await expect.poll(async () => {
        const detail = await request.get(path);
        const listing = await request.get(publicRoute);
        return detail.ok() && (await detail.text()).includes('data-publication-archived') &&
          listing.ok() && !(await listing.text()).includes('CMS published ' + name);
      }).toBe(true);
      await page.goto(path, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('[data-publication-archived]')).toBeVisible();
      await openRecord();
      await expect(state).toHaveValue('archived');
      await state.selectOption('draft');
      await saveDocument(page);
      await expect.poll(status).toBe(404);
      await openRecord();
      await expect(state).toHaveValue('draft');
      await state.selectOption('published');
      await saveDocument(page);
      await expect.poll(status).toBe(200);
      await showSite(['CMS published ' + name]);
      await expect(page.locator('main')).not.toContainText('CMS archived');
      await expect(page.locator('main')).not.toContainText('CMS undated draft');
      await openRecord();
      await expect(state).toHaveValue('published');
      expect((await readFile(file, 'utf8')).match(/^publishedAt: (.+)$/m)?.[1]).toBe(originalDate);
      expect(await readFile('src/content/' + kind + '/ru/cms-created.md')).toEqual(originalRu);
    }
  });

  await test.step('Change project source, featured filter and limit in Page Builder', async () => {
    const sourceType = page.locator('select[name="blocks.0.source.type"]');
    const featuredOnly = page.locator('input[name="blocks.0.source.featuredOnly"]');
    const limit = page.locator('input[name="blocks.0.source.limit"]');
    async function openSource() {
      await enterEditor(page, admin + '/collections/edit/pagesEn/cms-collection-sources', title);
      await page.locator('[data-test="list-blocks"] [aria-roledescription="sortable"]')
        .getByText('Content — Projects / portfolio', { exact: true }).click({ timeout: 15000 });
      await page.getByRole('button', { name: 'Data source', exact: true })
        .and(page.locator('button:not([tabindex="-1"])')).click({ timeout: 15000 });
      await expect(sourceType).toBeVisible();
    }
    await openSource();
    await expect(sourceType).toHaveValue('projects');
    await expect(featuredOnly).toBeChecked();
    await expect(limit).toHaveValue('6');
    await featuredOnly.uncheck();
    await limit.fill('24');
    await saveDocument(page);
    await showSite(['CMS regular project', 'CMS published project']);
    await expect(projects).toContainText('CMS regular project');
    await expect(projects).toContainText('CMS published project');
    await assertNoDrafts();

    await openSource();
    await expect(featuredOnly).not.toBeChecked();
    await expect(limit).toHaveValue('24');
    await limit.fill('1');
    await saveDocument(page);
    await openSource();
    await expect(limit).toHaveValue('1');
    // Wait for the served page to contain only one of the eligible titles.
    await expect.poll(async () => {
      const html = await (await request.get(publicRoute)).text();
      return ['CMS regular project', 'CMS published project'].filter((name) => html.includes(name)).length;
    }).toBe(1);

    await sourceType.selectOption('manual');
    await saveDocument(page);
    await showSite(['CMS manual project']);
    await expect(projects).toContainText('CMS manual project');
    await expect(projects).not.toContainText('CMS published project');
    await expect(projects).not.toContainText('CMS regular project');

    await openSource();
    await expect(sourceType).toHaveValue('manual');
    await sourceType.selectOption('projects');
    await featuredOnly.check();
    await limit.fill('1');
    await saveDocument(page);
    await openSource();
    await expect(sourceType).toHaveValue('projects');
    await expect(featuredOnly).toBeChecked();
    await expect(limit).toHaveValue('1');
    const markdown = await readFile(sourceFile, 'utf8');
    expect(markdown).toMatch(/type:\s+projects\b/);
    expect(markdown).toMatch(/featuredOnly:\s+true\b/);
    await showSite(['CMS published project']);
    await expect(projects).not.toContainText('CMS manual project');
    await expect(projects).not.toContainText('CMS regular project');
  });

  await test.step('English and Russian sources remain independent', async () => {
    await showSite(cases.map(({ type }) => 'CMS published ' + type));
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('main')).not.toContainText('CMS Russian');
    await assertNoDrafts();
    await showSite(cases.map(({ type }) => 'CMS Russian ' + type), ruRoute);
    await expect(page.locator('main')).not.toContainText('CMS published');
    await assertNoDrafts();
  });
  expect(errors, 'Uncaught editor or page errors').toEqual([]);
});
