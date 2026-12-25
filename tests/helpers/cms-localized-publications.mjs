import assert from 'node:assert/strict';
import { readFile, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const articles = [
  ['en', 'cms-locale-reading', 'cms-locale-paired', 'published', 'English Beacon'],
  ['ru', 'cms-locale-chtenie', 'cms-locale-paired', 'published', 'Русский Маяк'],
  ['en', 'cms-locale-untranslated', 'cms-locale-untranslated', 'published', 'Missing Translation'],
  ['en', 'cms-locale-with-draft', 'cms-locale-draft-pair', 'published', 'English Draft Pair'],
  ['ru', 'cms-locale-chernovik', 'cms-locale-draft-pair', 'draft', 'Русский Черновик'],
  ['en', 'cms-locale-with-archive', 'cms-locale-archive-pair', 'published', 'English Archive Pair'],
  ['ru', 'cms-locale-arhiv', 'cms-locale-archive-pair', 'archived', 'Русский Архив'],
];
const origin = 'https://cms-language.example.invalid';
const prefix = locale => locale === 'ru' ? '/ru' : '';
const href = (locale, slug) => prefix(locale) + '/articles/' + slug + '/';
const sourcePath = (locale, slug) => `src/content/articles/${locale}/${slug}.md`;
export const localizedPublicationPaths = articles.map(([locale, slug]) => sourcePath(locale, slug));

function articleSource(key, state, marker) {
  return [
    '---', 'title: ' + marker, 'translationKey: ' + key, 'editorialState: ' + state,
    'description: Description ' + marker, 'publishedAt: 2024-06-01T00:00:00.000Z',
    'seo:', '  title: SEO ' + marker, '  description: Metadata ' + marker,
    '---', '', 'Body marker ' + marker + '.', '',
  ].join('\n');
}

export async function verifyLocalizedPublicationBuild(workspace, group) {
  const created = [];
  const outDir = join(workspace.root, 'localized-publication-probe');
  const output = (path, file = 'index.html') => readFile(join(outDir, path, file), 'utf8');
  try {
    for (const [locale, slug, key, state, marker] of articles) {
      const file = join(workspace.directory, sourcePath(locale, slug));
      await writeFile(file, articleSource(key, state, marker), { flag: 'wx' });
      created.push(file);
    }
    await group.run(join(workspace.directory, 'node_modules/.bin/astro'),
      ['build', '--outDir', outDir], { SITE_URL: origin, ASTRO_TELEMETRY_DISABLED: '1' });

    const sitemap = await output('', 'sitemap-0.xml');
    for (const [locale, slug, , state, marker] of articles) {
      const path = href(locale, slug);
      const canonical = origin + path;
      if (state === 'draft') {
        await assert.rejects(output(path), { code: 'ENOENT' });
        assert.ok(!sitemap.includes('<loc>' + canonical + '</loc>'), 'Draft entered sitemap: ' + path);
        continue;
      }
      const page = await output(path);
      assert.ok(page.includes('lang="' + locale + '"'), 'Wrong document language: ' + path);
      assert.ok(page.includes('rel="canonical" href="' + canonical + '"'), 'Wrong canonical: ' + path);
      assert.ok(page.includes('name="description" content="Metadata ' + marker + '"'), 'Wrong SEO description: ' + path);
      assert.ok(page.includes('property="og:title" content="SEO ' + marker), 'Wrong SEO title: ' + path);
      assert.ok(page.includes('Body marker ' + marker), 'Missing localized body: ' + path);
      assert.equal(page.includes('data-publication-archived'), state === 'archived', 'Wrong archive notice: ' + path);
      if (state === 'published') {
        assert.ok(sitemap.includes('<loc>' + canonical + '</loc>'), 'Published route absent from sitemap: ' + path);
      }
    }

    // Shared translation identity does not synthesize routes or reuse the other locale's slug.
    const unavailable = [
      href('ru', 'cms-locale-untranslated'), href('ru', 'cms-locale-with-draft'),
      href('en', 'cms-locale-chtenie'), href('ru', 'cms-locale-reading'),
      href('en', 'cms-locale-paired'), href('ru', 'cms-locale-paired'),
    ];
    for (const path of unavailable) {
      await assert.rejects(output(path), { code: 'ENOENT' });
      assert.ok(!sitemap.includes('<loc>' + origin + path + '</loc>'), 'Unavailable route entered sitemap: ' + path);
    }

    for (const locale of ['en', 'ru']) {
      const blog = await output(prefix(locale) + '/blog/');
      const rows = [...blog.matchAll(/<li\b[^>]*\bdata-blog-search="([^"]*)"[^>]*>/g)].map(([, search]) => search);
      const rss = await output(prefix(locale) + '/blog/', 'rss.xml');
      for (const [articleLocale, slug, , state, marker] of articles) {
        const listed = articleLocale === locale && state === 'published';
        const path = href(articleLocale, slug);
        const label = locale + ' Blog/RSS: ' + path;
        assert.equal(blog.includes('href="' + path + '"'), listed, 'Blog link on ' + label);
        assert.equal(rows.some(search => search.includes('body marker ' + marker.toLowerCase())), listed, 'Search entry on ' + label);
        assert.equal(rss.includes('<link>' + origin + path + '</link>'), listed, 'Feed item on ' + label);
      }
    }
  } finally {
    await Promise.all(created.map(file => unlink(file)));
  }
}
