import { readFile } from 'node:fs/promises';
import { expect, test, enterEditor, saveDocument } from '../helpers/cms-browser';

const path = '/articles/cms-archived/';
const route = '/admin/index.html#/collections/edit/articlesEn/cms-archived';
const source = 'src/content/articles/en/cms-archived.md';
const ruSource = 'src/content/news/ru/cms-archived.md';

test('Inline Markdown videos preserve editor links and activate independently', async ({ page, request }) => {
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

  // Convert a separate, existing text paragraph into a link using
  // Tina's native link dialog. Selecting text explicitly avoids depending
  // on the rich-text editor's document-end and empty-block behavior.
  await enterEditor(page, route, title);
  const editable = page.locator('[contenteditable="true"]').filter({ hasText: 'CMS inline video conclusion.' });
  await expect(editable).toHaveCount(1);
  await expect(editable).toBeVisible();
  const slot = editable.getByText('CMS video slot.', { exact: true });
  await expect(slot).toBeVisible();
  await slot.click();
  await page.keyboard.press('Home');
  await page.keyboard.press('Shift+End');
  await expect.poll(() => page.evaluate(() => window.getSelection()?.toString())).toBe('CMS video slot.');
  await page.keyboard.press('Control+k');
  const urlInput = page.locator('input[placeholder="Paste link"]:visible');
  const displayInput = page.locator('input[placeholder="Text to display"]:visible');
  await expect(urlInput).toBeVisible();
  await urlInput.fill('https://youtu.be/ExampleID12');
  await displayInput.fill('YouTube: CMS added inline video');
  await page.getByRole('button', { name: 'OK', exact: true }).filter({ visible: true }).click({ timeout: 15000 });
  const addedLink = editable.getByRole('link', { name: 'YouTube: CMS added inline video', exact: true });
  await expect(addedLink).toHaveAttribute('href', 'https://youtu.be/ExampleID12');
  await saveDocument(page);
  // A URL substring alone is insufficient: a link next to other text
  // in the same paragraph intentionally does not become a player.
  const standaloneSource = /(?:^|\r?\n\r?\n)\[YouTube: CMS added inline video\]\(https:\/\/youtu\.be\/ExampleID12\)[ \t]*(?:\r?\n\r?\n|\r?\n?$)/;
  await expect.poll(() => readFile(source, 'utf8'), { message: 'Tina must save the video as its own Markdown paragraph' }).toMatch(standaloneSource);
  const saved = await readFile(source, 'utf8');
  expect(saved).toContain('CMS inline video conclusion.');
  expect(saved).not.toContain('CMS video slot.');
  await enterEditor(page, route, title);
  await expect(addedLink).toHaveAttribute('href', 'https://youtu.be/ExampleID12');
  const standaloneHtml = /<p(?:\s[^>]*)?>\s*<a\b[^>]*\bhref="https:\/\/youtu\.be\/ExampleID12"[^>]*>\s*YouTube: CMS added inline video\s*<\/a>\s*<\/p>/;
  await expect.poll(async () => {
    const response = await request.get(path, { maxRedirects: 0 });
    return response.ok() ? response.text() : '';
  }, { message: 'Astro must render the saved link as a standalone paragraph before client enhancement' }).toMatch(standaloneHtml);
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
