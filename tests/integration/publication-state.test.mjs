import assert from 'node:assert/strict';
import { test } from 'node:test';
import { publicationState, publicationVisible, publicationDateIssues } from '../../src/lib/publication-state.ts';

test('legacy draft flags preserve visibility and prevent accidental publication', () => {
  for (const data of [{}, { draft: false }, { editorialState: null }, { editorialState: '' }]) {
    assert.equal(publicationState(data), 'published');
    assert.equal(publicationVisible(data), true);
  }
  for (const editorialState of [undefined, 'draft', 'published', 'archived']) {
    const data = { draft: true, editorialState };
    assert.equal(publicationState(data), 'draft');
    assert.equal(publicationVisible(data, 'public'), false);
  }
});
test('archive is public by direct route but excluded from active sources', () => {
  for (const [editorialState, active, direct] of [
    ['draft', false, false], ['published', true, true], ['archived', false, true],
  ]) {
    const data = { editorialState };
    assert.equal(publicationState(data), editorialState);
    assert.equal(publicationVisible(data), active);
    assert.equal(publicationVisible(data, 'public'), direct);
  }
});
test('only public materials require publication dates; no scheduling or automatic timestamps', () => {
  assert.deepEqual(publicationDateIssues({ editorialState: 'draft' }), []);
  assert.deepEqual(publicationDateIssues({ draft: true }), []);
  for (const editorialState of ['published', 'archived', undefined]) {
    assert.deepEqual(publicationDateIssues({ editorialState }).map(issue => issue.field), ['publishedAt']);
  }
  assert.deepEqual(publicationDateIssues({ publishedAt: new Date('2099-01-01') }), []);
  assert.deepEqual(publicationDateIssues({ publishedAt: new Date('2024-01-01') }), []);
});
test('editorial dates are validated without rewriting first publication or creation dates', () => {
  const createdAt = new Date('2024-01-01');
  const publishedAt = new Date('2024-02-01');
  const updatedAt = new Date('2024-03-01');
  assert.deepEqual(publicationDateIssues({ createdAt, publishedAt, updatedAt }), []);
  assert.deepEqual(publicationDateIssues({ createdAt: updatedAt, publishedAt, updatedAt: createdAt }).map(issue => issue.field), ['createdAt', 'updatedAt']);
  assert.deepEqual(publicationDateIssues({ editorialState: 'draft', createdAt: updatedAt, updatedAt: createdAt }).map(issue => issue.field), ['updatedAt']);
});
