import assert from 'node:assert/strict';
import { readFile, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const articles = [
  ['en', 'cms-ref-renamed', 'cms-ref-stable'],
  ['en', 'cms-ref-first', 'cms-ref-ambiguous'],
  ['en', 'cms-ref-second', 'cms-ref-ambiguous'],
  ['ru', 'cms-ref-foreign', 'cms-ref-foreign'],
];
const news = [
  ['cms-ref-unique', 'cms-ref-stable', '/articles/cms-ref-renamed/'],
  ['cms-ref-duplicate', 'cms-ref-ambiguous', null],
  ['cms-ref-other-locale', 'cms-ref-foreign', null],
];
const articlePath = (locale, slug) => `src/content/articles/${locale}/${slug}.md`;
const newsPath = slug => `src/content/news/en/${slug}.md`;
export const newsReferencePaths = [
  ...articles.map(([locale, slug]) => articlePath(locale, slug)),
  ...news.map(([slug]) => newsPath(slug)),
];

const document = (slug, key, fields = []) => [
  '---', `title: CMS reference fixture ${slug}`, `translationKey: ${key}`,
  'publishedAt: 2024-06-01T00:00:00.000Z', ...fields,
  '---', '', 'Synthetic reference test body.', '',
].join('\n');

export async function verifyNewsReferenceBuild(workspace, group) {
  const created = [];
  const outDir = join(workspace.root, 'news-reference-probe');
  const html = path => readFile(join(outDir, path, 'index.html'), 'utf8');
  const add = async (relative, source) => {
    const file = join(workspace.directory, relative);
    await writeFile(file, source, { flag: 'wx' });
    created.push(file);
  };

  try {
    for (const [locale, slug, key] of articles) {
      await add(articlePath(locale, slug), document(slug, key));
    }
    for (const [slug, reference] of news) {
      await add(newsPath(slug), document(slug, slug, ['target:', '  type: article', `  reference: ${reference}`]));
    }
    await group.run(join(workspace.directory, 'node_modules/.bin/astro'),
      ['build', '--outDir', outDir], { ASTRO_TELEMETRY_DISABLED: '1' });

    // Negative cases are meaningful only if every candidate itself is public.
    for (const [locale, slug] of articles) {
      const prefix = locale === 'en' ? '' : 'ru/';
      assert.ok((await html(prefix + 'articles/' + slug)).includes('CMS reference fixture ' + slug));
    }
    await assert.rejects(html('articles/cms-ref-stable'), { code: 'ENOENT' });
    for (const [slug, , href] of news) {
      const rendered = await html('news/' + slug);
      assert.match(rendered, /Synthetic reference test body/);
      const targets = [...rendered.matchAll(/<a\b[^>]*\bdata-news-target\b[^>]*>/g)]
        .map(([tag]) => tag.match(/\bhref="([^"]+)"/)?.[1]);
      assert.deepEqual(targets, href === null ? [] : [href], 'Article target on ' + slug);
    }
  } finally {
    await Promise.all(created.map(file => unlink(file)));
  }
}
