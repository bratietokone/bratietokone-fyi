import { readFile } from 'node:fs/promises';
import { expect, test, enterEditor, saveDocument } from '../helpers/cms-browser';

const path = '/articles/cms-archived/';
const route = '/admin/index.html#/collections/edit/articlesEn/cms-archived';
const source = 'src/content/articles/en/cms-archived.md';
const ruSource = 'src/content/news/ru/cms-archived.md';

test('Inline Markdown videos preserve editor links and activate independently', async ({ page, context, request }) => {
  test.setTimeout(180000);
  const external: string[] = [];
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => {
    const url = new URL(request.url());
    if (/(^|\.)(youtube\.com|youtube-nocookie\.com|youtu\.be|ytimg\.com|googlevideo\.com)$/.test(url.hostname)) external.push(url.href);
  });
  await page.route('https://www.youtube-nocookie.com/embed/**', route =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Local inline fixture</title><p>Local inline fixture</p>' }));
  const ru = await readFile(ruSource);
  const prose = page.locator('[data-publication-prose]');
  const players = prose.locator('[data-inline-video]');
  const title = page.locator('input[name="title"]');
  async function show(url: string) {
    const response = await page.goto(url, { waitUntil: 'domcontentloaded' });
    expect(response?.ok()).toBe(true);
    await expect(prose).toBeVisible();
  }
  await show(path);
  await expect(players).toHaveCount(2);
  await expect(players.locator('iframe')).toHaveCount(0);
  await expect(players.locator('[data-video-heading]')).toHaveText(['CMS first inline video', 'CMS second inline video']);
  await expect(prose.getByRole('link', { name: 'CMS ordinary YouTube link' })).toBeVisible();
  await expect(prose.getByRole('link', { name: 'YouTube: CMS mixed link' })).toBeVisible();
  await expect(prose.getByRole('link', { name: 'YouTube: CMS invalid host' })).toBeVisible();
  await expect(prose.getByRole('link', { name: 'YouTube: CMS quoted link' })).toBeVisible();
  await expect(prose.locator('pre')).toContainText('YouTube: CMS code example');
  expect(external).toEqual([]);
  const order = await prose.evaluate(el => Array.from(el.children).map(child => child.textContent?.trim() ?? ''));
  expect(order.findIndex(text => text.includes('CMS first inline video'))).toBeLessThan(order.indexOf('CMS inline video middle.'));
  expect(order.findIndex(text => text.includes('CMS second inline video'))).toBeGreaterThan(order.indexOf('CMS inline video middle.'));
  const firstEmbed = 'https://www.youtube-nocookie.com/embed/ExampleID05?start=12&autoplay=0';
  await players.first().getByRole('button', { name: 'Load YouTube player' }).click();
  const firstFrame = players.first().locator('iframe');
  await expect(firstFrame).toHaveAttribute('src', firstEmbed);
  await expect(firstFrame.contentFrame().getByText('Local inline fixture')).toBeVisible();
  await expect(players.nth(1).locator('iframe')).toHaveCount(0);
  expect(external).toEqual([firstEmbed]);
  const secondEmbed = 'https://www.youtube-nocookie.com/embed/ExampleID06?start=65&autoplay=0';
  await players.nth(1).getByRole('button', { name: 'Load YouTube player' }).click();
  await expect(players.nth(1).locator('iframe')).toHaveAttribute('src', secondEmbed);
  await expect(players.nth(1).locator('iframe').contentFrame().getByText('Local inline fixture')).toBeVisible();
  expect(external).toEqual([firstEmbed, secondEmbed]);

  // A real visual-editor paste of a rich link, not a direct Markdown
  // mutation or mocked GraphQL save.
  await enterEditor(page, route, title);
  const editable = page.locator('[contenteditable="true"]').filter({ hasText: 'CMS inline video conclusion.' });
  await expect(editable).toHaveCount(1);
  await expect(editable).toBeVisible();
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await editable.click();
  await editable.press('Control+End');
  await editable.press('Enter');
  await page.evaluate(async () => {
    const html = '<a href="https://youtu.be/ExampleID12">YouTube: CMS added inline video</a>';
    await navigator.clipboard.write([new ClipboardItem({
      'text/html': new Blob([html], { type: 'text/html' }),
      'text/plain': new Blob(['YouTube: CMS added inline video'], { type: 'text/plain' }),
    })]);
  });
  await page.keyboard.press('Control+V');
  await expect(editable.getByText('YouTube: CMS added inline video', { exact: true })).toBeVisible();
  await saveDocument(page);
  await expect.poll(() => readFile(source, 'utf8')).toContain('[YouTube: CMS added inline video](https://youtu.be/ExampleID12)');
  await enterEditor(page, route, title);
  await expect(editable.getByText('YouTube: CMS added inline video', { exact: true })).toBeVisible();
  await expect.poll(async () => {
    const response = await request.get(path);
    return response.ok() ? response.text() : '';
  }).toContain('YouTube: CMS added inline video');
  const before = external.length;
  await show(path);
  await expect(players).toHaveCount(3);
  await expect(players.locator('iframe')).toHaveCount(0);
  await expect(players.nth(2).locator('[data-video-heading]')).toHaveText('CMS added inline video');
  await expect(players.nth(2).getByRole('link', { name: 'Watch on YouTube' })).toHaveAttribute('href', 'https://www.youtube.com/watch?v=ExampleID12');
  expect(external.slice(before)).toEqual([]);

  await show('/ru/news/cms-archived/');
  await expect(players).toHaveCount(1);
  await expect(players.getByRole('button', { name: 'Загрузить плеер YouTube' })).toBeVisible();
  await expect(players.getByRole('link', { name: 'Смотреть на YouTube' })).toBeVisible();
  await expect(players.locator('iframe')).toHaveCount(0);
  expect(external.slice(before)).toEqual([]);
  expect(await readFile(ruSource)).toEqual(ru);
  expect(errors, 'Uncaught editor or page errors').toEqual([]);
});
