import { readFile, writeFile } from 'node:fs/promises';
import { enterEditor, expect, saveDocument, test } from '../helpers/cms-browser';

test('a localized news link follows the editorial state of its article target', async ({ page, request }) => {
  test.setTimeout(180000);
  const article = '/ru/articles/cms-created/';
  const news = '/ru/news/cms-created/';
  const file = 'src/content/articles/ru/cms-created.md';
  const newsFile = 'src/content/news/ru/cms-created.md';
  const original = await readFile(file);
  const originalNews = await readFile(newsFile);
  const originalEnglishNews = await readFile('src/content/news/en/cms-detail.md');
  const timestamp = original.toString().match(/^publishedAt: (.+)$/m)?.[1];
  expect(timestamp).toBeTruthy();

  const target = page.locator('main [data-news-target]');
  const state = page.locator('select[name="editorialState"]');
  const get = (path: string) => request.get(path, { maxRedirects: 0 });
  const openArticle = () => enterEditor(page, '/admin/index.html#/collections/edit/articlesRu/cms-created',
    page.locator('input[name="title"]'));

  async function checkPublic(expected: 'published' | 'draft' | 'archived') {
    const linked = expected !== 'draft';
    await expect.poll(async () => {
      const [articleResponse, newsResponse, blogResponse, rssResponse] = await Promise.all([
        get(article), get(news), get('/ru/blog/'), get('/ru/blog/rss.xml'),
      ]);
      const [articleHtml, newsHtml, blogHtml, rss] = await Promise.all([
        articleResponse.text(), newsResponse.text(), blogResponse.text(), rssResponse.text(),
      ]);
      const cta = newsHtml.match(/<a\b[^>]*\bdata-news-target\b[^>]*>/)?.[0];
      return {
        articleStatus: articleResponse.status(),
        archived: articleHtml.includes('data-publication-archived'),
        newsStatus: newsResponse.status(),
        target: cta?.match(/\bhref="([^"]+)"/)?.[1] ?? null,
        blogStatus: blogResponse.status(),
        rssStatus: rssResponse.status(),
        inBlog: blogHtml.includes('href="' + article + '"'),
        inRSS: rss.includes(article),
      };
    }, { message: 'Public detail, local news link, blog and feed for ' + expected }).toEqual({
      articleStatus: linked ? 200 : 404,
      archived: expected === 'archived',
      newsStatus: 200,
      target: linked ? article : null,
      blogStatus: 200,
      rssStatus: 200,
      inBlog: expected === 'published',
      inRSS: expected === 'published',
    });
  }

  await checkPublic('published');
  try {
    await openArticle();
    await state.selectOption('draft');
    await saveDocument(page);
    await openArticle();
    await expect(state).toHaveValue('draft');
    await checkPublic('draft');
    await page.goto(news, { waitUntil: 'domcontentloaded' });
    await expect(target).toHaveCount(0);

    await openArticle();
    await state.selectOption('archived');
    await saveDocument(page);
    await openArticle();
    await expect(state).toHaveValue('archived');
    await checkPublic('archived');
    await page.goto(news, { waitUntil: 'domcontentloaded' });
    await expect(target).toHaveAttribute('href', article);
    await target.click();
    await expect(page.locator('[data-publication-archived]')).toBeVisible();

    expect((await readFile(file, 'utf8')).match(/^publishedAt: (.+)$/m)?.[1]).toBe(timestamp);
    expect(await readFile(newsFile)).toEqual(originalNews);
    expect(await readFile('src/content/news/en/cms-detail.md')).toEqual(originalEnglishNews);
  } finally {
    await writeFile(file, original);
  }
  expect(await readFile(file)).toEqual(original);
  await checkPublic('published');
});
