import { readFile, stat } from 'node:fs/promises';
import { expect, test, enterEditor, saveDocument, waitForCreatedDocumentList } from '../helpers/cms-browser';

const admin = '/admin/index.html#';
const slug = 'cms-browser-mini';
const root = '/projects/' + slug + '/';
const catalog = '/cms-project-catalog/';
const projectFile = 'src/content/projects/en/' + slug + '.md';
const pageFile = (name: string) => 'src/content/project-pages/en/' + name + '.md';
const docsFile = 'cms-browser-docs';
const installFile = 'cms-browser-install';
const downloadFile = 'cms-browser-download';
const projectTitle = 'CMS browser mini-site';
const noteTitle = 'CMS project saved overview';
const docTitle = 'CMS browser documentation';
const installTitle = 'CMS browser installation';
const downloadTitle = 'CMS browser downloads';
const navLabel = 'Saved documentation';
const ruPath = '/ru/projects/cms-russian-mini/docs/';

test('Project mini-site creation, nested pages, navigation and draft visibility persist through Tina', async ({ page, request }) => {
  test.setTimeout(240000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  const title = page.locator('input[name="title"]');
  const description = page.locator('textarea[name="description"]');
  const key = page.locator('input[name="translationKey"]');
  const draft = page.locator('input[name="draft"]');
  const filename = page.locator('input[name="filename"]');
  const mini = page.locator('input[name="miniSite"]');
  const nav = page.locator('[data-project-navigation]');
  const owner = page.locator('input[name="project"]');
  const path = page.locator('input[name="path"]');
  const label = page.locator('input[name="navLabel"]');
  const order = page.locator('input[name="navOrder"]');
  const visible = page.locator('input[name="showInNavigation"]');
  const openProject = () => enterEditor(page, admin + '/collections/edit/projectsEn/' + slug, title);
  const openChild = (name: string) => enterEditor(page, admin + '/collections/edit/projectPagesEn/' + name, title);

  async function waitRoute(url: string, status: number, text?: string) {
    await expect.poll(async () => {
      const response = await request.get(url, { maxRedirects: 0 });
      return response.status() === status && (!text || (await response.text()).includes(text));
    }).toBe(true);
  }

  async function show(url: string, heading: string) {
    await waitRoute(url, 200, heading);
    await page.goto('about:blank', { waitUntil: 'commit', timeout: 15000 });
    const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    expect(response?.status()).toBe(200);
    await expect(page.locator('main h1')).toHaveText(heading);
    await expect(page.locator('html')).toHaveAttribute('lang', url.startsWith('/ru/') ? 'ru' : 'en');
    const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
    expect(new URL(canonical!).pathname).toBe(url);
  }

  async function setFilename(name: string) {
    if (!(await filename.isEnabled())) await filename.locator('..').click({ timeout: 15000 });
    await filename.fill(name);
  }

  async function expectFile(file: string, values: string[]) {
    await expect.poll(async () => {
      const content = await readFile(file, 'utf8').catch(() => '');
      return values.every(value => content.includes(value));
    }).toBe(true);
  }

  async function createChild(name: string, relative: string, heading: string, isDraft: boolean, navOrder: number) {
    await expect(stat(pageFile(name))).rejects.toMatchObject({ code: 'ENOENT' });
    await enterEditor(page, admin + '/collections/new/projectPagesEn', title);
    await title.fill(heading);
    await description.fill('CMS synthetic project page');
    await key.fill(name);
    await owner.fill(slug);
    await path.fill(relative);
    await draft.setChecked(isDraft);
    await visible.check();
    await order.fill(String(navOrder));
    await setFilename(name);
    await saveDocument(page);
    await waitForCreatedDocumentList(page, 'projectPagesEn');
    await expectFile(pageFile(name), ['project: ' + slug, 'path: ' + relative, heading]);
    await openChild(name);
    await expect(owner).toHaveValue(slug);
    await expect(path).toHaveValue(relative);
    await expect(draft).toBeChecked({ checked: isDraft });
  }

  async function expectNav(urls: string[]) {
    await expect(nav).toBeVisible();
    await expect.poll(() => nav.locator('a').evaluateAll(nodes => nodes.map(node => node.getAttribute('href')))).toEqual(urls);
  }

  const originalRu = await readFile('src/content/projects/ru/cms-russian-mini.md');
  const originalRuChild = await readFile('src/content/project-pages/ru/cms-russian-docs.md');

  await test.step('Create an unpublished project and edit its overview with Page Builder', async () => {
    await expect(stat(projectFile)).rejects.toMatchObject({ code: 'ENOENT' });
    await waitRoute(root, 404);
    await enterEditor(page, admin + '/collections/new/projectsEn', title);
    await title.fill(projectTitle);
    await description.fill('CMS browser project summary');
    await key.fill(slug);
    await draft.check();
    await mini.check();
    await page.locator('select[name="status"]').selectOption('development');
    await setFilename(slug);
    await saveDocument(page);
    await waitForCreatedDocumentList(page, 'projectsEn');
    await expectFile(projectFile, ['draft: true', 'miniSite: true']);
    await openProject();
    await expect(mini).toBeChecked();
    await expect(draft).toBeChecked();
    await page.locator('[data-test="add-item-blocks"]').click();
    await page.getByPlaceholder('Filter...').fill('Note / callout');
    await page.getByRole('button', { name: 'Content — Note / callout', exact: true }).click();
    const block = page.locator('[data-test="list-blocks"] [aria-roledescription="sortable"]');
    await expect(block).toHaveCount(1);
    await block.getByText('Content — Note / callout', { exact: true }).click();
    await page.locator('input[name="blocks.0.title"]').fill(noteTitle);
    await page.locator('textarea[name="blocks.0.noteDescription"]').fill('CMS overview saved through Tina');
    await page.locator('input[name="blocks.0.enabled"]').check();
    await saveDocument(page);
    await expectFile(projectFile, [noteTitle, 'draft: true']);
    await waitRoute(root, 404);
  });

  await test.step('Create child and nested child while the owner is unpublished', async () => {
    await createChild(docsFile, 'documentation', docTitle, true, 10);
    await createChild(installFile, 'documentation/install', installTitle, false, 0);
    await createChild(downloadFile, 'download', downloadTitle, false, 20);
    for (const url of [root, root + 'documentation/', root + 'documentation/install/', root + 'download/']) {
      await waitRoute(url, 404);
    }
  });

  await test.step('Publish the owner; draft ancestors still suppress nested routes', async () => {
    await openProject();
    await draft.uncheck();
    await page.locator('select[name="status"]').selectOption('active');
    await saveDocument(page);
    await expectFile(projectFile, ['draft: false', 'status: active', noteTitle]);
    await show(root, projectTitle);
    await expect(page.locator('main')).toContainText('CMS overview saved through Tina');
    await expectNav([root, root + 'download/']);
    await waitRoute(root + 'documentation/', 404);
    await waitRoute(root + 'documentation/install/', 404);
    await show(root + 'download/', downloadTitle);
    await expect(nav.locator('a[aria-current="page"]')).toHaveAttribute('href', root + 'download/');
    await waitRoute(catalog, 200, projectTitle);
    await page.goto(catalog);
    const card = page.locator('main a[href="' + root + '"]').first();
    await expect(card).toBeVisible();
    await card.click();
    await expect(page).toHaveURL(new RegExp(root + '$'));
    await expect(page.locator('main h1')).toHaveText(projectTitle);
  });

  await test.step('Publish documentation and configure navigation order and labels', async () => {
    await openChild(docsFile);
    await draft.uncheck();
    await label.fill(navLabel);
    await order.fill('30');
    await saveDocument(page);
    await expectFile(pageFile(docsFile), ['draft: false', 'navLabel: ' + navLabel, 'navOrder: 30']);
    await openChild(docsFile);
    await expect(label).toHaveValue(navLabel);
    await expect(order).toHaveValue('30');
    await show(root, projectTitle);
    await expectNav([root, root + 'download/', root + 'documentation/', root + 'documentation/install/']);
    await nav.getByRole('link', { name: navLabel, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(root + 'documentation/$'));
    await expect(page.locator('main h1')).toHaveText(docTitle);
    await nav.locator('a[href="' + root + 'documentation/install/"]').click();
    await expect(page).toHaveURL(new RegExp(root + 'documentation/install/$'));
    await expect(page.locator('main h1')).toHaveText(installTitle);
    await expect(nav.locator('a[aria-current="page"]')).toHaveAttribute('href', root + 'documentation/install/');
  });

  await test.step('Hide a menu entry without unpublishing its page', async () => {
    await openChild(downloadFile);
    await visible.uncheck();
    await saveDocument(page);
    await expectFile(pageFile(downloadFile), ['showInNavigation: false']);
    await openChild(downloadFile);
    await expect(visible).not.toBeChecked();
    await show(root, projectTitle);
    await expectNav([root, root + 'documentation/', root + 'documentation/install/']);
    await show(root + 'download/', downloadTitle);
    await expect(nav.locator('a[href="' + root + 'download/"]')).toHaveCount(0);
  });

  await test.step('Unpublish and republish the owner without changing Russian content', async () => {
    await openProject();
    await draft.check();
    await saveDocument(page);
    await expectFile(projectFile, ['draft: true']);
    for (const url of [root, root + 'documentation/', root + 'documentation/install/', root + 'download/']) {
      await waitRoute(url, 404);
    }
    await show(ruPath, 'Русская документация');
    await expectNav(['/ru/projects/cms-russian-mini/', ruPath]);
    await waitRoute('/ru' + root, 404);
    expect(await readFile('src/content/projects/ru/cms-russian-mini.md')).toEqual(originalRu);
    expect(await readFile('src/content/project-pages/ru/cms-russian-docs.md')).toEqual(originalRuChild);
    await openProject();
    await draft.uncheck();
    await saveDocument(page);
    await expectFile(projectFile, ['draft: false']);
    await show(root, projectTitle);
    await expectNav([root, root + 'documentation/', root + 'documentation/install/']);
    await show(root + 'documentation/install/', installTitle);
  });
  expect(errors, 'Uncaught editor or page errors').toEqual([]);
});
