import { readFile } from 'node:fs/promises';
import { expect, test, enterEditor, saveDocument } from '../helpers/cms-browser';

const route = '/admin/index.html#/collections/edit/articlesEn/cms-older';
const article = '/articles/cms-older/';
const source = 'src/content/articles/en/cms-older.md';

test('Primary and Page Builder YouTube videos load only on explicit visitor action', async ({ page, request }) => {
  test.setTimeout(180000);
  const errors: string[] = [];
  const external: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => {
    const url = new URL(request.url());
    if (/(^|\.)(youtube\.com|youtube-nocookie\.com|youtu\.be|ytimg\.com|googlevideo\.com)$/.test(url.hostname)) external.push(url.href);
  });
  // Fulfill the exact player origin in-memory; never contact the service.
  await page.route('https://www.youtube-nocookie.com/embed/**', route =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Local player fixture</title><p>Local player fixture</p>' }));
  const ru = await readFile('src/content/articles/ru/cms-created.md');
  const title = page.locator('input[name="title"]');
  const open = () => enterEditor(page, route, title);
  const input = (field: string) => page.locator('input[name="primaryVideo.' + field + '"]');
  async function openVideo() {
    await open();
    // Tina includes the object's help text in the accessible name of
    // its group button. Match the label prefix, as for project settings.
    if (!(await input('url').isVisible())) {
      const group = page.getByRole('button', { name: /^Primary video(?:\s|$)/ })
        .and(page.locator('button:not([tabindex="-1"])'));
      await expect(group).toBeVisible();
      await group.click({ timeout: 15000 });
    }
    await expect(input('url')).toBeVisible();
  }
  async function show(path: string) {
    const response = await page.goto(path, { waitUntil: 'domcontentloaded' });
    expect(response?.ok()).toBe(true);
    await expect(page.locator('main')).toBeVisible();
  }
  async function expectPlayer(path: string, id: string, start: number, title: string) {
    const count = external.length;
    await show(path);
    const player = page.locator('[data-youtube-player]');
    await expect(player).toHaveCount(1);
    await expect(player.locator('iframe')).toHaveCount(0);
    await expect(player.getByText(title, { exact: true })).toBeVisible();
    const fallback = player.getByRole('link', { name: 'Watch on YouTube' });
    await expect(fallback).toHaveAttribute('href', 'https://www.youtube.com/watch?v=' + id + (start ? '&t=' + start : ''));
    await expect(player.getByRole('button', { name: 'Load YouTube player' })).toBeVisible();
    expect(external.slice(count), 'No video, thumbnail or API requests before activation').toEqual([]);
    const embed = 'https://www.youtube-nocookie.com/embed/' + id + '?' + (start ? 'start=' + start + '&' : '') + 'autoplay=0';
    await player.getByRole('button', { name: 'Load YouTube player' }).click();
    const frame = player.locator('iframe');
    await expect(frame).toHaveAttribute('src', embed);
    await expect(frame).toHaveAttribute('title', title);
    await expect(frame.contentFrame().getByText('Local player fixture')).toBeVisible();
    expect(external.slice(count)).toEqual([embed]);
    await expect(fallback).toBeVisible();
  }
  await show(article);
  await expect(page.locator('[data-youtube-player]')).toHaveCount(0);
  await openVideo();
  await input('url').fill('https://youtu.be/ExampleID01?t=10');
  await input('title').fill('CMS saved primary video');
  await input('language').fill('English');
  await input('startAt').fill('42');
  await page.locator('textarea[name="primaryVideo.description"]').fill('CMS saved video description');
  await saveDocument(page);
  await expect.poll(async () => {
    const response = await request.get(article);
    return response.ok() ? response.text() : '';
  }).toContain('CMS saved primary video');
  await openVideo();
  await expect(input('url')).toHaveValue('https://youtu.be/ExampleID01?t=10');
  await expect(input('startAt')).toHaveValue('42');
  await expectPlayer(article, 'ExampleID01', 42, 'CMS saved primary video');
  await expect(page.locator('[data-primary-video]')).toContainText('CMS saved video description');
  await expectPlayer('/cms-video-fixture/', 'ExampleID02', 65, 'CMS recorded stream');
  const videoFile = 'src/content/pages/en/cms-video-fixture.md';
  const videoOriginal = await readFile(videoFile, 'utf8');
  const videoPath = '/cms-video-fixture/';
  const videoEditor = '/admin/index.html#/collections/edit/pagesEn/cms-video-fixture';
  const videoField = (field: string) => page.locator('[name="blocks.0.' + field + '"]');
  async function openVideoBlock() {
    await enterEditor(page, videoEditor, title);
    await page.locator('[data-test="list-blocks"] [aria-roledescription="sortable"]')
      .first().getByText('Content — Video', { exact: true }).click();
    await expect(videoField('youtube')).toBeVisible();
  }
  await openVideoBlock();
  const youtube = videoField('youtube');
  await youtube.fill('invalid-video-url');
  await youtube.blur();
  await expect(page.getByText('Enter a valid HTTPS YouTube URL or ID.', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeDisabled();
  expect(await readFile(videoFile, 'utf8')).toBe(videoOriginal);

  const revisedUrl = 'https://youtu.be/ExampleID06?t=90';
  const revisedTitle = 'CMS saved Page Builder video';
  const revisedCaption = 'CMS saved block caption';
  await youtube.fill(revisedUrl);
  // Zero is explicit: it cancels the 90-second hint in the URL.
  await videoField('startAt').fill('0');
  await videoField('videoTitle').fill(revisedTitle);
  await videoField('caption').fill(revisedCaption);
  await videoField('videoLanguage').fill('Finnish');
  await saveDocument(page);
  const saved = await readFile(videoFile, 'utf8');
  expect(saved).toMatch(/^    startAt: 0$/m);
  // Tina can reorder YAML keys on the first save. Verify the neighbor's
  // source and disabled state rather than a particular key order.
  const neighbor = saved.split(/^  - /m)[2];
  expect(neighbor).toContain('_template: video');
  expect(neighbor).toMatch(/^ *enabled: false$/m);
  expect(neighbor).toMatch(/^ *youtube: ExampleID03$/m);

  await openVideoBlock();
  for (const [field, value] of Object.entries({
    youtube: revisedUrl, startAt: '0', videoTitle: revisedTitle, caption: revisedCaption, videoLanguage: 'Finnish',
  })) await expect(videoField(field)).toHaveValue(value);
  await expect.poll(async () => (await request.get(videoPath)).text()).toContain(revisedTitle);
  await expectPlayer(videoPath, 'ExampleID06', 0, revisedTitle);
  await expect(page.locator('[data-youtube-player]')).toContainText(revisedCaption);
  await expect(page.locator('[data-youtube-player]')).toContainText('Finnish');
  await expectPlayer('/news/cms-detail/', 'ExampleID04', 0, 'CMS news video');
  await show('/ru/articles/cms-created/');
  await expect(page.locator('[data-youtube-player]')).toHaveCount(0);
  expect(await readFile('src/content/articles/ru/cms-created.md')).toEqual(ru);
  expect(await readFile(source, 'utf8')).toContain('CMS saved primary video');
  expect(errors, 'Uncaught editor or page errors').toEqual([]);
});
