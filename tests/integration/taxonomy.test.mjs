import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTaxonomyIndex, resolveTaxonomy, taxonomyDocumentId, isTaxonomyKey } from '../../src/lib/taxonomy.mjs';

const term = (id, title, translationKey) => ({ id, data: { title, translationKey } });
const categories = [term('en/engineering', 'Engineering', 'engineering'), term('ru/engineering', 'Инженерия', 'engineering')];
const tags = [term('en/test', 'Test', 'test'), term('ru/test', 'Тест', 'test'), term('en/only', 'English only', 'only')];
const index = createTaxonomyIndex(categories, tags);
const category = 'src/content/categories/en/engineering.md';
const tag = 'src/content/tags/en/test.md';
const publication = (data, id = 'en/example') => ({ id, data });

test('stable filename and translation key accept only locale-local ASCII slug', () => {
  assert.equal(taxonomyDocumentId('ru/my-topic.md'), 'ru/my-topic');
  for (const path of ['en/Bad.md', 'en/a/b.md', 'en/a--b.md', 'xx/a.md', 'en/a.mdx', 'en/../a.md', 'en/тег.md']) {
    assert.throws(() => taxonomyDocumentId(path), /Invalid taxonomy filename/);
  }
  assert.equal(isTaxonomyKey('my-topic'), true);
  assert.equal(isTaxonomyKey('My Topic'), false);
});

test('optional category and multiple tags resolve by stable reference, not label', () => {
  assert.deepEqual(resolveTaxonomy(index, publication({})), { category: undefined, tags: [] });
  const result = resolveTaxonomy(index, publication({ category, tags: [{ tag }, { tag: 'src/content/tags/en/only.md' }] }));
  assert.equal(result.category.data.title, 'Engineering');
  assert.deepEqual(result.tags.map(x => x.data.title), ['Test', 'English only']);
  const renamed = createTaxonomyIndex(categories, [term('en/test', 'Renamed', 'test')]);
  assert.equal(resolveTaxonomy(renamed, publication({ tags: [{ tag }] })).tags[0].data.title, 'Renamed');
  assert.equal(resolveTaxonomy(index, publication({ tags: [{ tag: 'src/content/tags/ru/test.md' }] }, 'ru/example')).tags[0].data.title, 'Тест');
});

test('duplicate labels, translation keys and identities are rejected within each locale and kind', () => {
  assert.throws(() => createTaxonomyIndex(categories, [...tags, term('en/duplicate', '  TEST  ', 'other')]), /Duplicate taxonomy label/);
  assert.throws(() => createTaxonomyIndex(categories, [...tags, term('en/duplicate', 'Other', 'test')]), /Duplicate taxonomy translation key/);
  assert.throws(() => createTaxonomyIndex(categories, [...tags, term('en/test', 'Other', 'other')]), /Duplicate taxonomy reference/);
  assert.doesNotThrow(() => createTaxonomyIndex([term('en/test', 'Test', 'test')], tags));
});

test('missing, duplicate, wrong-kind, cross-locale and malformed references fail closed', () => {
  for (const data of [
    { category: 'Engineering' },
    { category: tag },
    { category: 'src/content/categories/ru/engineering.md' },
    { tags: [{ tag: category }] },
    { tags: [{ tag: 'src/content/tags/ru/test.md' }] },
    { tags: [{ tag: 'src/content/tags/en/../test.md' }] },
    { tags: [{ tag: 'src/content/tags/en/missing.md' }] },
    { tags: [{ tag }, { tag }] },
  ]) assert.throws(() => resolveTaxonomy(index, publication(data)), /reference/);
  assert.throws(() => resolveTaxonomy(index, publication({ tags: [{ tag: 'src/content/tags/ru/only.md' }] }, 'ru/example')), /Missing/);
  assert.throws(() => resolveTaxonomy(createTaxonomyIndex(categories, []), publication({ tags: [{ tag }], draft: true })), /Missing/);
});
