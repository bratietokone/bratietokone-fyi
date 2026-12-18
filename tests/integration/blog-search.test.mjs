import assert from 'node:assert/strict';
import test from 'node:test';
import { blogSearchTerms, matchesBlogSearch, normalizeSearch } from '../../src/lib/blog-search.mjs';
import { publicationSearchText } from '../../src/lib/publication-search-text.mjs';

test('blog search matches every unique term in any order, with normalized case and Cyrillic', () => {
  const title = normalizeSearch('  Ёлка и C++  для Linux  ');
  assert.deepEqual(blogSearchTerms(' linux  LINUX  елка C++ '), ['linux', 'елка', 'c++']);
  assert.ok(matchesBlogSearch(title, blogSearchTerms('linux елка c++')));
  assert.ok(matchesBlogSearch(title, blogSearchTerms('   ')));
  assert.ok(!matchesBlogSearch(title, blogSearchTerms('linux rust')));
});

test('the Markdown index is bounded and ignores attributes, comments, raw HTML and scripts', () => {
  const text = value => ({ type: 'text', value });
  const result = publicationSearchText({ type: 'root', children: [
    { type: 'element', tagName: 'a', properties: { href: 'hidden-url' }, children: [text('Visible')] },
    { type: 'comment', value: 'hidden-comment' },
    { type: 'raw', value: '<b>hidden-raw</b>' },
    { type: 'element', tagName: 'script', children: [text('hidden-script')] },
    text('a'.repeat(10_000)),
    text('hidden-over-cap'),
  ] });
  assert.equal(result.length, 8_000);
  assert.match(result, /^Visible aaa/);
  assert.doesNotMatch(result, /hidden/);
});
