import assert from 'node:assert/strict';
import { readFile, stat, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { publicationSeoSources, verifyPublicationSeo } from './cms-publication-seo.mjs';
import { localeConfigPath } from './cms-workspace.mjs';
import { localizedProjectSources, verifyLocalizedProjectOutput } from './cms-localized-projects.mjs';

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
const sources = [
  ...articles.map(([locale, slug, key, state, marker]) => [sourcePath(locale, slug), articleSource(key, state, marker)]),
  ...localizedProjectSources,
];
export const localizedOutputProbePaths = [...sources, ...publicationSeoSources].map(([path]) => path);

function articleSource(key, state, marker) {
  return [
    '---', 'title: ' + marker, 'translationKey: ' + key, 'editorialState: ' + state,
    'description: Description ' + marker, 'publishedAt: 2024-06-01T00:00:00.000Z',
    'seo:', '  title: SEO ' + marker, '  description: Metadata ' + marker,
    '---', '', 'Body marker ' + marker + '.', '',
  ].join('\n');
}

async function verifyLocalizedOutput(outDir, russianEnabled) {
  const output = (path, file = 'index.html') => readFile(join(outDir, path, file), 'utf8');
  const sitemap = await output('', 'sitemap-0.xml');
  await verifyLocalizedProjectOutput({ output, origin, sitemap, russianEnabled });
  if (!russianEnabled) {
    await assert.rejects(stat(join(outDir, 'ru')), { code: 'ENOENT' });
    assert.ok(!sitemap.includes('<loc>' + origin + '/ru/'), 'Disabled locale entered sitemap');
  }
  for (const [locale, slug, , state, marker] of articles) {
    const path = href(locale, slug);
    const canonical = origin + path;
    if (state === 'draft' || (locale === 'ru' && !russianEnabled)) {
      await assert.rejects(output(path), { code: 'ENOENT' });
      assert.ok(!sitemap.includes('<loc>' + canonical + '</loc>'), 'Private route entered sitemap: ' + path);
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

  for (const locale of russianEnabled ? ['en', 'ru'] : ['en']) {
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
}

export async function verifyLocalizedOutputBuild(workspace, group, disabledLocaleConfig) {
  const localeConfig = join(workspace.directory, localeConfigPath);
  const bilingualLocaleConfig = await readFile(localeConfig);
  assert.notDeepEqual(disabledLocaleConfig, bilingualLocaleConfig,
    'The disabled test config must differ from the active bilingual config');

  const created = new Map();
  const build = async (label, russianEnabled) => {
    const outDir = join(workspace.root, 'localized-output-' + label);
    await group.run(join(workspace.directory, 'node_modules/.bin/astro'),
      ['build', '--outDir', outDir], { SITE_URL: origin, ASTRO_TELEMETRY_DISABLED: '1' });
    await verifyLocalizedOutput(outDir, russianEnabled);
  };

  const writeSources = async entries => {
    for (const [path, source] of entries) {
      const file = join(workspace.directory, path);
      await writeFile(file, source, { flag: 'wx' });
      created.set(file, source);
    }
  };

  try {
    await writeSources(sources);
    await build('both-locales', true);
    // Keep the translations on disk. Switch only the locale config, using
    // the same disabled bytes installed by the isolated reference fixture.
    await writeFile(localeConfig, disabledLocaleConfig);
    await writeSources(publicationSeoSources);
    await build('disabled-russian', false);
    await verifyPublicationSeo(join(workspace.root, 'localized-output-disabled-russian'), origin);
    for (const [file, source] of created) {
      assert.equal(await readFile(file, 'utf8'), source, 'Build changed a localized source: ' + file);
    }
  } finally {
    await Promise.all([
      writeFile(localeConfig, bilingualLocaleConfig),
      ...[...created.keys()].map(file => unlink(file)),
    ]);
  }
  assert.deepEqual(await readFile(localeConfig), bilingualLocaleConfig, 'Probe must restore the exact locale config');
}
