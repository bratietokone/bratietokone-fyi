import assert from 'node:assert/strict';
import test from 'node:test';
import { selectBlogEntries } from '../../src/lib/blog.ts';

const record = (id, collection, publishedAt, data = {}) => ({
  id, collection, data: { publishedAt: new Date(publishedAt), ...data },
});

test('one blog combines active articles and news in stable publication-date order', () => {
  const older = record('en/older', 'articles', '2026-03-10', { updatedAt: new Date('2026-06-10') });
  const tie = record('en/tie', 'articles', '2026-04-04');
  const news = record('en/release', 'news', '2026-04-04');
  const recent = record('en/recent', 'news', '2026-05-01');
  const archive = record('en/archive', 'articles', '2026-07-01', { editorialState: 'archived' });
  const draft = record('en/draft', 'news', '2026-07-02', { draft: true, editorialState: 'published' });
  const translated = record('ru/release', 'news', '2026-07-03');
  const inputs = [older, news, archive, draft, tie, translated, recent];
  assert.deepEqual(selectBlogEntries(inputs, 'en'), [recent, tie, news, older]);
  assert.deepEqual(selectBlogEntries(inputs, 'ru'), [translated]);
  assert.deepEqual(selectBlogEntries([], 'en'), []);
  assert.equal(inputs[0], older);
});
