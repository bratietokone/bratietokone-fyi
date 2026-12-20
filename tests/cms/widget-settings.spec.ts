import { readFile } from 'node:fs/promises';
import { expect, test, enterEditor, saveDocument } from '../helpers/cms-browser';

const editRoute = '/admin/index.html#/collections/edit/pagesEn/cms-widget-settings';
const publicRoute = '/cms-widget-settings/';
const file = 'src/content/pages/en/cms-widget-settings.md';
const title = 'CMS widget settings hero';
const imageAlt = 'CMS widget settings illustration';

test('Hero preset and inherited/overridden spacing survive editor save and rendering', async ({ page }) => {
  test.setTimeout(120000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const hero = page.locator('[data-test="list-blocks"] [aria-roledescription="sortable"]')
    .filter({ has: page.getByText('Openers — Hero', { exact: true }) });
  const preset = page.locator('select[name="blocks.0.preset"]');
  const spacing = page.locator('select[name="blocks.0.spacing"]');

  async function openHero() {
    await enterEditor(page, editRoute, page.locator('input[name="title"]'));
    await hero.getByText('Openers — Hero', { exact: true }).click();
    await expect(preset).toBeVisible();
    await expect(spacing).toBeVisible();
  }

  await test.step('Verify the text preset inherits compact page spacing', async () => {
    await page.goto(publicRoute);
    const inherited = page.locator('.site-hero-spacing[data-spacing="compact"]');
    await expect(inherited.getByText(title, { exact: true })).toBeVisible();
    await expect(page.locator('#cms-widget-hero')).toHaveCount(0);
    await expect(inherited.getByRole('img', { name: imageAlt })).toHaveCount(0);
    await openHero();
    await expect(preset).toHaveValue('text');
    await expect(spacing).toHaveValue('inherit');
  });

  await test.step('Save split and verify it renders the illustration alongside the title', async () => {
    await preset.selectOption('split');
    await saveDocument(page);
    const markdown = await readFile(file, 'utf8');
    expect(markdown).toMatch(/preset:\s+split\b/);
    expect(markdown).toContain('image: /images/hero-infrastructure_dark.png');
    expect(markdown).toContain('imageAlt: ' + imageAlt);
    await openHero();
    await expect(preset).toHaveValue('split');
    await expect(spacing).toHaveValue('inherit');
    await page.goto(publicRoute);
    const section = page.locator('.site-hero-spacing[data-spacing="compact"] #cms-widget-hero');
    const heading = section.getByRole('heading', { name: title, exact: true });
    const illustration = section.getByRole('img', { name: imageAlt });
    await expect(heading).toBeVisible();
    await expect(illustration).toBeVisible();
    await expect.poll(() => illustration.evaluate(img => (img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    const position = await Promise.all([heading.boundingBox(), illustration.boundingBox()]);
    expect(position[0]).not.toBeNull();
    expect(position[1]).not.toBeNull();
    expect(position[1]!.x).toBeGreaterThan(position[0]!.x);
    await openHero();
  });

  await test.step('Change preset and override page spacing', async () => {
    await preset.selectOption('centered');
    await spacing.selectOption('spacious');
    await saveDocument(page);
    await expect.poll(async () => {
      const markdown = await readFile(file, 'utf8');
      return /preset:\s+centered\b/.test(markdown) &&
        /spacing:\s+spacious\b/.test(markdown) &&
        /spacing:\s+compact\b/.test(markdown);
    }).toBe(true);
    await openHero();
    await expect(preset).toHaveValue('centered');
    await expect(spacing).toHaveValue('spacious');
  });

  await test.step('Verify the centered hero and override in the served page', async () => {
    await page.goto(publicRoute);
    const overridden = page.locator('.site-hero-spacing[data-spacing="spacious"]');
    await expect(overridden.locator('#cms-widget-hero').getByText(title, { exact: true })).toBeVisible();
    await expect(overridden.getByRole('img', { name: imageAlt })).toBeVisible();
    await expect(page.locator('.site-hero-spacing[data-spacing="compact"]')).toHaveCount(0);
  });

  expect(errors, 'Uncaught editor or page errors').toEqual([]);
});

test('Content layout saves/reopens split and reading modes without losing illustration', async ({ page }) => {
  test.setTimeout(120000);
  const imageSection = page.locator('#cms-widget-content-image');
  const readingSection = page.locator('#cms-widget-content-reading');
  const illustration = imageSection.getByRole('img', { name: 'CMS Content split illustration' });
  const readingCopy = 'Synthetic reading-width Content.';
  const readingLayout = readingSection.locator('.max-w-4xl').filter({ hasText: readingCopy });

  async function openContent(index: 1 | 2) {
    await enterEditor(page, editRoute, page.locator('input[name="title"]'));
    await page.locator('[data-test="list-blocks"] [aria-roledescription="sortable"]').nth(index)
      .getByText('Content — Content', { exact: true }).click();
    const layout = page.locator('select[name="blocks.' + index + '.layoutMode"]');
    await expect(layout).toBeVisible();
    return layout;
  }

  await page.goto(publicRoute);
  await expect(illustration).toBeVisible();
  await expect(readingSection.getByText(readingCopy, { exact: true })).toBeVisible();
  await expect(readingLayout).toHaveCount(0);

  let illustrated = await openContent(1);
  await expect(illustrated).toHaveValue('split');
  await illustrated.selectOption('text');
  await saveDocument(page);
  await expect(await openContent(1)).toHaveValue('text');
  await page.goto(publicRoute);
  // The documented fallback keeps the illustrated layout whenever an
  // image is configured, even if the editor selects text-only mode.
  await expect(illustration).toBeVisible();

  illustrated = await openContent(1);
  await illustrated.selectOption('split');
  await saveDocument(page);
  await expect(await openContent(1)).toHaveValue('split');

  const reading = await openContent(2);
  await expect(reading).toHaveValue('split');
  await reading.selectOption('text');
  await saveDocument(page);
  await expect(await openContent(2)).toHaveValue('text');
  const markdown = await readFile(file, 'utf8');
  const blockMarkup = markdown.split(/^  - /m);
  const imageBlock = blockMarkup.find(block => block.includes('id: cms-widget-content-image'));
  const readingBlock = blockMarkup.find(block => block.includes('id: cms-widget-content-reading'));
  expect(imageBlock).toContain('layoutMode: split');
  expect(imageBlock).toContain('imageAlt: CMS Content split illustration');
  expect(readingBlock).toContain('layoutMode: text');
  expect(readingBlock).not.toContain('image:');

  await page.goto(publicRoute);
  await expect(readingLayout.getByText(readingCopy, { exact: true })).toBeVisible();
  await expect(readingSection.getByRole('img')).toHaveCount(0);
  await expect(illustration).toBeVisible();
  await expect.poll(() => illustration.evaluate(img => (img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
});

test('Publications saves both layouts and all source modes, including an empty selection', async ({ page, request }) => {
  test.setTimeout(150000);
  const label = 'Publishing — Publications';
  const widget = page.locator('#cms-widget-publications');
  const articles = widget.locator('article h3 a[href^="/articles/"]');
  const news = widget.locator('article h3 a[href^="/news/"]');
  const empty = 'CMS widget has no matching publications';
  const preset = page.locator('select[name="blocks.3.preset"]');
  const source = page.locator('select[name="blocks.3.publicationSource"]');
  const featured = page.locator('input[name="blocks.3.featuredOnly"]');

  async function openWidget() {
    await enterEditor(page, editRoute, page.locator('input[name="title"]'));
    await page.locator('[data-test="list-blocks"] [aria-roledescription="sortable"]')
      .nth(3).getByText(label, { exact: true }).click();
    await expect(source).toBeVisible();
  }

  async function showWidget(assertion: (section: string) => boolean) {
    await expect.poll(async () => {
      const response = await request.get(publicRoute, { maxRedirects: 0 });
      if (!response.ok()) return false;
      const section = (await response.text()).match(/<section\b[^>]*\bid="cms-widget-publications"[^>]*>[\s\S]*?<\/section>/)?.[0];
      return section !== undefined && assertion(section);
    }, { timeout: 30000 }).toBe(true);
    expect((await page.goto(publicRoute, { waitUntil: 'domcontentloaded' }))?.ok()).toBe(true);
    await expect(widget).toBeVisible();
  }

  const grids = widget.locator('.grid', { has: page.locator('article') });
  const columns = () => grids.evaluate(node => getComputedStyle(node).gridTemplateColumns.split(' ').length);

  await page.setViewportSize({ width: 1366, height: 900 });
  await openWidget();
  await expect(preset).toHaveValue('latest');
  await source.selectOption('news');
  await saveDocument(page);
  await openWidget();
  await expect(source).toHaveValue('news');
  await expect(preset).toHaveValue('latest');
  await showWidget(section => section.includes('/news/cms-detail/') && !section.includes('href="/articles/'));
  await expect(news.filter({ hasText: 'CMS reference news' })).toBeVisible();
  await expect(articles).toHaveCount(0);
  expect(await columns()).toBe(3);

  await openWidget();
  await featured.check();
  await saveDocument(page);
  await openWidget();
  await expect(source).toHaveValue('news');
  await expect(featured).toBeChecked();
  await showWidget(section => section.includes(empty) && !section.includes('<article'));
  await expect(widget.getByText(empty, { exact: true })).toBeVisible();
  await expect(widget.locator('article')).toHaveCount(0);

  await openWidget();
  await featured.uncheck();
  await preset.selectOption('highlighted');
  await source.selectOption('all');
  await saveDocument(page);
  await openWidget();
  await expect(preset).toHaveValue('highlighted');
  await expect(source).toHaveValue('all');
  await expect(featured).not.toBeChecked();
  await showWidget(section => section.includes('/articles/cms-older/') &&
    section.includes('/news/cms-detail/') && !section.includes('lg:grid-cols-3'));
  await expect(articles.filter({ hasText: 'CMS older article' })).toBeVisible();
  await expect(news.filter({ hasText: 'CMS reference news' })).toBeVisible();
  expect(await columns()).toBe(2);

  await openWidget();
  await source.selectOption('articles');
  await saveDocument(page);
  const saved = (await readFile(file, 'utf8')).split(/^  - /m).find(block => block.includes('id: cms-widget-publications'));
  expect(saved).toMatch(/publicationSource: articles\b/);
  expect(saved).toMatch(/preset: highlighted\b/);
  await openWidget();
  await expect(source).toHaveValue('articles');
  await expect(preset).toHaveValue('highlighted');
  await showWidget(section => section.includes('/articles/cms-older/') && !section.includes('href="/news/'));
  await expect(news).toHaveCount(0);
  await expect(articles.filter({ hasText: 'CMS older article' })).toBeVisible();
  await expect(widget).not.toContainText(/CMS archived|CMS excluded draft|CMS Russian/);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await columns()).toBe(1);
});
