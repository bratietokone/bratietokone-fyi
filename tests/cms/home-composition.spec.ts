import { readFile, writeFile } from 'node:fs/promises';
import { enterEditor, expect, saveDocument, test } from '../helpers/cms-browser';
import { moveBefore } from '../helpers/cms-sortable';

const editions = [
  { prefix: '', lead: 'Synthetic author blog', project: 'CMS mini-site', projectSlug: 'cms-mini',
    active: 'CMS older article', topic: 'Engineering', tone: 'light', width: 1440 },
  { prefix: '/ru', lead: 'Тестовый авторский блог', project: 'Русский мини-сайт', projectSlug: 'cms-russian-mini',
    active: 'CMS Russian article', topic: 'Инженерия', tone: 'dark', width: 390 },
] as const;

for (const edition of editions) {
  test('synthetic homepage composition works end to end: ' + edition.lead, async ({ page, request }) => {
    await page.emulateMedia({ colorScheme: edition.tone });
    await page.setViewportSize({ width: edition.width, height: 900 });
    const path = edition.prefix + '/cms-home-composition/';
    const response = await page.goto(path);
    expect(response?.ok()).toBe(true);
    const main = page.locator('main');
    const hero = main.getByRole('heading', { name: edition.lead, exact: true });
    const projects = main.locator('#cms-home-projects');
    const publications = main.locator('#cms-home-publications');
    const topics = main.locator('#cms-home-categories');
    const support = main.locator('#cms-home-support');

    await expect(hero).toBeVisible();
    await expect(projects.locator('a[href="' + edition.prefix + '/projects/' + edition.projectSlug + '/"]')).toBeVisible();
    await expect(publications.getByRole('link', { name: edition.active })).toBeVisible();
    await expect(publications).not.toContainText(/CMS.*(archive|draft|taxonomy)/i);
    const topic = topics.getByRole('link', { name: new RegExp(edition.topic) });
    await expect(topic).toHaveAttribute('href', edition.prefix + '/blog/category/engineering/');
    await expect(topics).not.toContainText('CMS hidden topic');
    if (edition.prefix) {
      // The fixture only enables block placement in English; footer
      // availability must not create an empty/foreign-language block here.
      await expect(support).toHaveCount(0);
    } else {
      await expect(support.locator('a[href="https://example.invalid/support-shared"]')).toBeVisible();
      await expect(support.locator('a[href="https://example.invalid/support-disabled"]')).toHaveCount(0);
    }
    const ids = await main.locator('section[id^="cms-home-"]').evaluateAll(sections => sections.map(section => section.id));
    expect(ids).toEqual(['cms-home-projects', 'cms-home-publications', 'cms-home-categories', ...(!edition.prefix ? ['cms-home-support'] : [])]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(edition.width);
    for (const link of [projects.locator('a[href="' + edition.prefix + '/projects/' + edition.projectSlug + '/"]'),
      publications.getByRole('link', { name: edition.active }), topic]) {
      const href = await link.getAttribute('href');
      expect(href).toBeTruthy();
      expect((await request.get(href!)).ok()).toBe(true);
    }
  });
}

test('repeated edits to different homepage block families preserve their neighbors', async ({ page, request }) => {
  const path = '/cms-home-composition/';
  const editor = '/admin/index.html#/collections/edit/pagesEn/cms-home-composition';
  const file = 'src/content/pages/en/cms-home-composition.md';
  const russianFile = 'src/content/pages/ru/cms-home-composition.md';
  const original = await readFile(file);
  const russian = await readFile(russianFile);
  const projectsTitle = 'Featured projects';
  const publicationsTitle = 'Latest publications';
  const editedProjects = 'CMS composition saved projects';
  const editedPublications = 'CMS composition saved publications';
  const titles = page.locator('[data-test="list-blocks"] [aria-roledescription="sortable"]');

  async function openTitle(label: string, index: number, expected: string) {
    await enterEditor(page, editor, page.locator('input[name="title"]'));
    await titles.getByText(label, { exact: true }).click();
    const input = page.locator('input[name="blocks.' + index + '.title"]');
    await expect(input).toHaveValue(expected);
    return input;
  }

  async function expectComposition(projects: string, publications: string) {
    await expect.poll(async () => {
      const response = await request.get(path);
      if (!response.ok()) return false;
      const html = await response.text();
      return html.includes(projects) && html.includes(publications)
        && (projects !== projectsTitle || !html.includes(editedProjects));
    }).toBe(true);
    expect((await page.goto(path, { waitUntil: 'domcontentloaded' }))?.ok()).toBe(true);
    const main = page.locator('main');
    const projectBlock = main.locator('#cms-home-projects');
    const publicationBlock = main.locator('#cms-home-publications');
    await expect(main.getByRole('heading', { name: 'Synthetic author blog', exact: true })).toBeVisible();
    await expect(projectBlock.getByRole('heading', { name: projects, exact: true })).toBeVisible();
    await expect(projectBlock.locator('a[href="/projects/cms-mini/"]')).toBeVisible();
    await expect(publicationBlock.getByRole('heading', { name: publications, exact: true })).toBeVisible();
    await expect(publicationBlock.getByRole('link', { name: 'CMS older article' })).toBeVisible();
    await expect(main.locator('#cms-home-categories a[href="/blog/category/engineering/"]')).toBeVisible();
    await expect(main.locator('#cms-home-support a[href="https://example.invalid/support-shared"]')).toBeVisible();
    await expect(main.locator('section[id^="cms-home-"]')).toHaveCount(4);
    expect(await main.locator('section[id^="cms-home-"]').evaluateAll((nodes) => nodes.map((node) => node.id)))
      .toEqual(['cms-home-projects', 'cms-home-publications', 'cms-home-categories', 'cms-home-support']);
  }

  try {
    await (await openTitle('Content — Projects / portfolio', 1, projectsTitle)).fill(editedProjects);
    await saveDocument(page);
    const first = await readFile(file, 'utf8');
    expect(first).toContain(editedProjects);
    await expectComposition(editedProjects, publicationsTitle);

    await (await openTitle('Publishing — Publications', 2, publicationsTitle)).fill(editedPublications);
    await saveDocument(page);
    const second = await readFile(file, 'utf8');
    expect(second).toBe(first.replace(publicationsTitle, editedPublications));
    await expectComposition(editedProjects, editedPublications);

    await (await openTitle('Content — Projects / portfolio', 1, editedProjects)).fill(projectsTitle);
    await saveDocument(page);
    expect(await readFile(file, 'utf8')).toBe(second.replace(editedProjects, projectsTitle));
    await expectComposition(projectsTitle, editedPublications);
    await openTitle('Publishing — Publications', 2, editedPublications);
    expect(await readFile(russianFile)).toEqual(russian);
  } finally {
    await writeFile(file, original);
  }
  expect(await readFile(file)).toEqual(original);
});

test('mixed section order survives reopening and a neighboring edit', async ({ page, request }) => {
  const path = '/cms-home-reorder/';
  const editor = '/admin/index.html#/collections/edit/pagesEn/cms-home-reorder';
  const file = 'src/content/pages/en/cms-home-reorder.md';
  const russianFile = 'src/content/pages/ru/cms-home-composition.md';
  const russian = await readFile(russianFile);
  const projectsTitle = 'Featured projects';
  const editedTitle = 'CMS mixed projects after reorder';
  const items = page.locator('[data-test="list-blocks"] [aria-roledescription="sortable"]');
  const projects = 'Content — Projects / portfolio';
  const publications = 'Publishing — Publications';
  const features = 'Content — Features';
  const orderedIds = ['cms-mixed-projects', 'cms-mixed-categories', 'cms-mixed-publications'];

  async function editorOrder(middle: string[]) {
    await enterEditor(page, editor, page.locator('input[name="title"]'));
    const labels = ['Openers — Hero', projects, ...middle];
    await expect(items).toHaveCount(labels.length);
    for (const [index, label] of labels.entries()) {
      await expect(items.nth(index).getByText(label, { exact: true })).toBeVisible();
    }
  }

  await editorOrder([publications, features]);
  await moveBefore(page, items.nth(3), items.nth(2));
  await expect(items.nth(2).getByText(features, { exact: true })).toBeVisible();
  await saveDocument(page);
  const reordered = await readFile(file, 'utf8');
  expect(Array.from(reordered.matchAll(/\bid: (cms-mixed-[\w-]+)/g), match => match[1])).toEqual(orderedIds);

  await editorOrder([features, publications]);
  await items.nth(1).getByText(projects, { exact: true }).click();
  const title = page.locator('input[name="blocks.1.title"]');
  await expect(title).toHaveValue(projectsTitle);
  await title.fill(editedTitle);
  await saveDocument(page);
  expect(await readFile(file, 'utf8')).toBe(reordered.replace(projectsTitle, editedTitle));
  await editorOrder([features, publications]);
  await items.nth(1).getByText(projects, { exact: true }).click();
  await expect(title).toHaveValue(editedTitle);
  expect(await readFile(russianFile)).toEqual(russian);

  await expect.poll(async () => {
    const response = await request.get(path);
    return response.ok() && (await response.text()).includes(editedTitle);
  }).toBe(true);
  expect((await page.goto(path, { waitUntil: 'domcontentloaded' }))?.ok()).toBe(true);
  const main = page.locator('main');
  const sections = main.locator('section[id^="cms-mixed-"]');
  await expect(sections).toHaveCount(orderedIds.length);
  for (const [index, id] of orderedIds.entries()) {
    await expect(sections.nth(index)).toHaveAttribute('id', id);
  }
  await expect(main.locator('#cms-mixed-projects a[href="/projects/cms-mini/"]')).toBeVisible();
  await expect(main.locator('#cms-mixed-categories a[href="/blog/category/engineering/"]')).toBeVisible();
  await expect(main.locator('#cms-mixed-publications a[href="/articles/cms-older/"]')).toBeVisible();
  // Leave the saved fixture for the separate static build in the disposable workspace.
});
