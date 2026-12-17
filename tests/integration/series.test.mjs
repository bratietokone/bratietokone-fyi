import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildSeriesIndex, seriesMemberships } from '../../src/lib/series.mjs';

const pub = (collection, id, editorialState = 'published', draft = false, extension = 'md') => ({
  collection, id, filePath: 'src/content/' + collection + '/' + id + '.' + extension,
  data: { title: id, editorialState, draft },
});
const first = pub('articles', 'en/first');
const second = pub('news', 'en/second');
const archived = pub('articles', 'en/archived', 'archived');
const draft = pub('news', 'en/draft', 'published', true);
const ru = pub('articles', 'ru/first');
const mdx = pub('articles', 'en/sub/example', 'published', false, 'mdx');
const publications = [first, second, archived, draft, ru, mdx];
const series = (id, members, translationKey = id.split('/')[1]) => ({
  id, data: { title: id, translationKey, status: 'ongoing', items: members.map(p => ({ publication: p.filePath })) },
});

test('manual order, mixed kinds, multiple memberships, and hidden members', () => {
  const index = buildSeriesIndex([
    series('en/one', [second, archived, first, draft, mdx]),
    series('en/two', [first, second]),
    series('ru/one', [ru]),
  ], publications);
  const memberships = seriesMemberships(index, first);
  assert.equal(memberships.length, 2);
  assert.equal(memberships[0].position, 2);
  assert.equal(memberships[0].total, 3);
  assert.equal(memberships[0].previous, second);
  assert.equal(memberships[0].next, mdx);
  assert.equal(memberships[1].position, 1);
  assert.equal(memberships[1].previous, undefined);
  assert.equal(memberships[1].next, second);
  assert.equal(seriesMemberships(index, ru).length, 1);
  assert.deepEqual(seriesMemberships(index, archived), []);
  assert.deepEqual(seriesMemberships(index, draft), []);
  assert.equal(seriesMemberships(index, mdx)[0].next, undefined);
});

test('reject invalid, missing, duplicate and cross-locale references even for hidden entries', () => {
  for (const members of [[first, first], [ru], [pub('articles', 'en/missing', 'draft')], [{ filePath: '../x.md' }]]) {
    assert.throws(() => buildSeriesIndex([series('en/one', members)], publications), /reference/);
  }
  assert.throws(() => buildSeriesIndex([series('en/one', []), series('en/two', [], 'one')], publications), /Duplicate series/);
  assert.throws(() => buildSeriesIndex([series('en/one', [])], [...publications, first]), /Duplicate publication/);
  assert.throws(() => buildSeriesIndex([series('en/Bad', [])], publications), /Invalid taxonomy filename/);
});

test('empty series, translated order and title edits preserve references', () => {
  const original = series('en/one', [first, second]);
  const renamed = { ...original, data: { ...original.data, title: 'Renamed', status: 'completed' } };
  const index = buildSeriesIndex([renamed, series('ru/one', [ru]), series('en/empty', [])], publications);
  assert.equal(seriesMemberships(index, first)[0].series.data.title, 'Renamed');
  assert.equal(seriesMemberships(index, first)[0].next, second);
  assert.equal(seriesMemberships(index, ru)[0].total, 1);
});
