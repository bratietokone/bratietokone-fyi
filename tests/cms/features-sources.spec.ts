import { readFile } from 'node:fs/promises';
import { expect, test, enterEditor, saveDocument } from '../helpers/cms-browser';

test('Features can switch to blog categories and back without losing manual cards', async ({ page, request }) => {
  const route = '/cms-features-sources/';
  const editor = '/admin/index.html#/collections/edit/pagesEn/cms-features-sources';
  const file = 'src/content/pages/en/cms-features-sources.md';
  const block = page.locator('#cms-features-source');
  const source = page.locator('select[name="blocks.0.source.type"]');
  const limit = page.locator('input[name="blocks.0.source.limit"]');
  const cardNames = ['CMS manual overview', 'CMS manual archive'];
  const expectedLinks = ['/about/', '/publications/'];

  async function openFeatures() {
    await enterEditor(page, editor, page.locator('input[name="title"]'));
    await page.locator('[data-test="list-blocks"] [aria-roledescription="sortable"]')
      .getByText('Content — Features', { exact: true }).click();
    await expect(page.locator('select[name="blocks.0.preset"]')).toHaveValue('cards');
  }

  async function openSource() {
    await page.getByRole('button', { name: 'Data source', exact: true })
      .and(page.locator('button:not([tabindex="-1"])')).click();
    await expect(source).toBeVisible();
  }

  async function visitWhenSaved(marker: string) {
    await expect.poll(async () => {
      const response = await request.get(route, { maxRedirects: 0 });
      return response.ok() && (await response.text()).includes(marker);
    }).toBe(true);
    expect((await page.goto(route, { waitUntil: 'domcontentloaded' }))?.ok()).toBe(true);
  }

  async function expectManualCards() {
    await expect(block.getByRole('heading', { level: 3 })).toHaveText(cardNames);
    await expect(block.getByRole('link')).toHaveCount(2);
    for (const [index, name] of cardNames.entries()) {
      await expect(block.getByRole('link', { name: new RegExp(name) })).toHaveAttribute('href', expectedLinks[index]);
    }
    await expect(block).toContainText('CMS manual first description');
    await expect(block).toContainText('CMS manual second description');
    await expect(block.getByRole('link', { name: /Engineering/ })).toHaveCount(0);
  }

  await page.goto(route);
  await expectManualCards();
  await openFeatures();
  await openSource();
  await expect(source).toHaveValue('manual');
  await source.selectOption('blogCategories');
  // Change a source setting too; it should be retained when returning to Manual.
  await limit.fill('2');
  await saveDocument(page);
  const automatic = await readFile(file, 'utf8');
  expect(automatic).toMatch(/type: blogCategories\b/);
  for (const name of cardNames) expect(automatic).toContain(name);
  await visitWhenSaved('/blog/category/engineering/');
  await expect(block.getByRole('link', { name: /Engineering/ })).toHaveAttribute('href', '/blog/category/engineering/');
  await expect(block).not.toContainText('CMS manual');

  await openFeatures();
  await openSource();
  await expect(source).toHaveValue('blogCategories');
  await expect(limit).toHaveValue('2');
  await source.selectOption('manual');
  await saveDocument(page);
  const manual = await readFile(file, 'utf8');
  expect(manual).toBe(automatic.replace('type: blogCategories', 'type: manual'));
  await openFeatures();
  await openSource();
  await expect(source).toHaveValue('manual');
  await expect(limit).toHaveValue('2');
  await visitWhenSaved('CMS manual overview');
  await expectManualCards();
});

test('Features and Projects save collection sources with the right reader links', async ({ page, request }) => {
  test.setTimeout(150000);
  const route = '/cms-features-collections/';
  const editor = '/admin/index.html#/collections/edit/pagesEn/cms-features-collections';
  const file = 'src/content/pages/en/cms-features-collections.md';
  const cases = [
    { type: 'services', marker: 'CMS recovery probe service', href: null },
    { type: 'articles', marker: 'CMS older article', href: '/articles/cms-older/' },
    { type: 'news', marker: 'CMS reference news', href: '/news/cms-detail/' },
  ] as const;
  const projectSource = {
    widget: 'features', type: 'projects', marker: 'CMS regular project', href: 'https://example.invalid/cms-legacy-project',
  } as const;
  const blocks = [...(['features', 'projects'] as const).flatMap(widget => cases.map(item => ({ widget, ...item }))), projectSource];

  async function sourceFor(index: number) {
    await enterEditor(page, editor, page.locator('input[name="title"]'));
    const rows = page.locator('[data-test="list-blocks"] [aria-roledescription="sortable"]');
    await expect(rows).toHaveCount(blocks.length);
    const label = blocks[index].widget === 'features' ? 'Content — Features' : 'Content — Projects / portfolio';
    await rows.nth(index).getByText(label, { exact: true }).click();
    await page.getByRole('button', { name: 'Data source', exact: true })
      .and(page.locator('button:not([tabindex="-1"])')).click();
    return page.locator('select[name="blocks.' + index + '.source.type"]');
  }

  for (const [index, fixture] of blocks.entries()) {
    const source = await sourceFor(index);
    await expect(source).toHaveValue('manual');
    await source.selectOption(fixture.type);
    await saveDocument(page);
  }

  for (const [index, fixture] of blocks.entries()) {
    await expect(await sourceFor(index)).toHaveValue(fixture.type);
  }
  const saved = await readFile(file, 'utf8');
  expect(Array.from(saved.matchAll(/^      type: (\w+)$/gm), match => match[1])).toEqual(blocks.map(item => item.type));
  for (const { type } of cases) {
    expect(saved).toContain('CMS manual fallback ' + type);
    expect(saved).toContain('CMS portfolio fallback ' + type);
  }

  expect(saved).toContain('CMS manual fallback projects');

  await expect.poll(async () => {
    const response = await request.get(route);
    if (!response.ok()) return false;
    const html = await response.text();
    return blocks.every(item => html.includes(item.marker)) && !/CMS (manual|portfolio) fallback/.test(html);
  }).toBe(true);
  expect((await page.goto(route, { waitUntil: 'domcontentloaded' }))?.ok()).toBe(true);
  for (const fixture of blocks) {
    const section = page.locator('#cms-' + fixture.widget + '-' + fixture.type);
    await expect(section.getByRole('heading', { name: fixture.marker, exact: true })).toBeVisible();
    await expect(section).not.toContainText(/CMS (?:manual fallback|portfolio fallback|excluded draft|archived|undated draft|Russian)/i);
    const card = section.getByRole('link', { name: new RegExp(fixture.marker) });
    if (fixture.href) {
      await expect(card).toHaveAttribute('href', fixture.href);
      if (fixture.widget === 'projects') {
        // The entire portfolio card is linked, including the resolved display tag.
        await expect(card.getByRole('heading', { name: fixture.marker })).toBeVisible();
        if (fixture.type === 'articles') await expect(card.getByText('Test', { exact: true })).toBeVisible();
      }
      if (fixture.href.startsWith('/')) expect((await request.get(fixture.href, { maxRedirects: 0 })).ok()).toBe(true);
    } else {
      await expect(section.getByRole('link')).toHaveCount(0);
    }
  }
  const projectSection = page.locator('#cms-features-projects');
  await expect(projectSection.getByRole('link', { name: /CMS mini-site/ })).toHaveAttribute('href', '/projects/cms-mini/');
  expect((await request.get('/projects/cms-mini/', { maxRedirects: 0 })).ok()).toBe(true);
  await expect(projectSection.locator('a[href="https://example.invalid/cms-mini-fallback"]')).toHaveCount(0);
  await expect(projectSection).not.toContainText(/CMS draft mini-site|Русский мини-сайт/);
  await expect(page.locator('#cms-features-news, #cms-projects-news').locator('a[href^="https://example.invalid/"]')).toHaveCount(0);
});
