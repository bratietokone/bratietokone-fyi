import assert from 'node:assert/strict';
import { test } from 'node:test';
import { catchAllPagePaths, catchAllPageSlug, requirePublishedPage } from '../../src/lib/page-routes.ts';

const record = (id, draft = false) => ({ id, data: { draft } });
const prefixes = ['', 'ru'];

test('required managed pages reject drafts or missing content in every locale', () => {
  for (const locale of ['en', 'ru']) {
    for (const slug of ['home', 'services', 'projects', 'publications']) {
      const published = record(locale + '/' + slug);
      assert.equal(requirePublishedPage(published, locale, slug), published);
      for (const page of [undefined, record(locale + '/' + slug, true)]) {
        assert.throws(() => requirePublishedPage(page, locale, slug), {
          message: 'Missing published ' + locale + ' page: src/content/pages/' + locale + '/' + slug + '.md',
        });
      }
    }
  }
});

test('ordinary page routes exclude dedicated pages, drafts and other locales', () => {
  const en = record('en/about');
  const ru = record('ru/about');
  const pages = [
    en, ru, record('en/home'), record('en/projects'), record('en/publications'),
    record('en/services'), record('ru/home'), record('en/hidden', true),
    record('en/admin', true),
  ];
  assert.deepEqual(catchAllPagePaths(pages, 'en', prefixes), [{ slug: 'about', page: en }]);
  assert.deepEqual(catchAllPagePaths(pages, 'ru', prefixes), [{ slug: 'about', page: ru }]);
});

test('reserved application namespaces, disabled locale prefixes and asset paths fail explicitly', () => {
  for (const slug of ['admin', '_astro', 'articles', 'news', 'blog', 'ru', 'RU', 'images', 'licenses',
    'favicon.ico', 'sitemap-index.xml', 'sitemap-2.xml', '404']) {
    assert.throws(() => catchAllPageSlug('en/' + slug, prefixes), /Reserved page route/);
  }
  assert.throws(() => catchAllPagePaths([record('ru/articles')], 'ru', prefixes), /Reserved page route/);
  assert.equal(catchAllPageSlug('en/article-guides', prefixes), 'article-guides');
});

test('unsupported ordinary nested slugs and duplicate output paths fail instead of being silently dropped', () => {
  for (const id of ['en/', 'en/guide/topic', 'en/articles/topic', 'en/..']) {
    assert.throws(() => catchAllPageSlug(id, prefixes), /Unsupported page route/);
  }
  assert.throws(() => catchAllPagePaths([record('en/about'), record('en/About')], 'en', prefixes), /Duplicate page route/);
  assert.throws(() => catchAllPagePaths([record('en/about'), record('en/about')], 'en', prefixes), /Duplicate page route/);
});
