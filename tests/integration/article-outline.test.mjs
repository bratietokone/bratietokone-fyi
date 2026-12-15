import assert from 'node:assert/strict';
import { test } from 'node:test';
import { articleOutline } from '../../src/lib/article-outline.ts';

test('article outline uses rendered IDs, including Unicode and repeated heading names', () => {
  const headings = [
    { depth: 1, slug: 'title', text: 'Title' },
    { depth: 2, slug: 'установка', text: 'Установка' },
    { depth: 3, slug: 'example', text: 'Example' },
    { depth: 4, slug: 'example-1', text: 'Example' },
    { depth: 5, slug: 'detail', text: 'Detail' },
    { depth: 2, slug: 'example', text: 'Duplicate ID' },
    { depth: 2, slug: '', text: 'Missing ID' },
    { depth: 2, slug: 'empty', text: ' ' },
  ];
  assert.deepEqual(articleOutline(headings), headings.slice(1, 4));
  assert.deepEqual(articleOutline([]), []);
  assert.equal(headings.length, 8);
});
