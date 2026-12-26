import { readFile, writeFile } from 'node:fs/promises';
import { expect, test, enterEditor, saveDocument } from '../helpers/cms-browser';
import { scaleSlug, scales } from './scale-fixture.mjs';

const scale = scales.find(({ articles }) => String(articles) === process.env.TINA_SCALE_ARTICLES);
if (!scale) throw new Error('Missing valid isolated Tina scale');
const slug = scaleSlug('articles', scale.articles);
const file = 'src/content/articles/en/' + slug + '.md';
const route = '/admin/index.html#/collections/edit/articlesEn/' + slug;
const previous = 'Fixture ' + slug;
const saved = previous + ' benchmark saved';
const captureMs = () => performance.now();
const elapsed = (start: number) => +(performance.now() - start).toFixed(1);

test('opens, saves and reopens one synthetic article', async ({ page, browser }, testInfo) => {
  const title = page.locator('input[name="title"]');
  const before = await readFile(file, 'utf8');
  expect(before).toContain(previous);
  expect(before).not.toContain(saved);

  const startedOpen = captureMs();
  await enterEditor(page, route, title);
  await expect(title).toHaveValue(previous);
  const openMs = elapsed(startedOpen);

  await title.fill(saved);
  const startedSave = captureMs();
  await saveDocument(page);
  // Success means the expected local file actually contains the edit.
  await expect.poll(async () => (await readFile(file, 'utf8')).includes(saved)).toBe(true);
  const savedToFileMs = elapsed(startedSave);
  const markdown = await readFile(file, 'utf8');
  expect(markdown).toContain(slug);
  expect(markdown).toContain('Synthetic technical notes');

  const startedReopen = captureMs();
  await enterEditor(page, route, title);
  await expect(title).toHaveValue(saved);
  const reopenMs = elapsed(startedReopen);

  await writeFile('tina-scale-sample.json', JSON.stringify({
    browser: browser.version(), viewport: testInfo.project.use.viewport,
    openMs, savedToFileMs, reopenMs,
  }) + '\n', { flag: 'wx' });
});
