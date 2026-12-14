import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isSupportUrl, parseSupportRegistry, selectSupportLinks } from '../../src/lib/support.ts';

const record = (id, fields = {}) => ({ id, name: id, url: 'https://example.invalid/' + id, enabled: true, ...fields });

test('support links are ordered and filtered independently by locale and placement', () => {
  const data = parseSupportRegistry({ platforms: [
    record('first', { en: { footer: true, description: 'EN' }, ru: { page: true, description: 'RU' } }),
    record('disabled', { enabled: false, en: { footer: true } }),
    record('second', { en: { footer: true, blocks: true } }),
    record('only-ru', { ru: { footer: true } }),
  ] });
  assert.deepEqual(selectSupportLinks(data, 'en', 'footer').map(x => x.id), ['first', 'second']);
  assert.deepEqual(selectSupportLinks(data, 'en', 'blocks').map(x => x.id), ['second']);
  assert.deepEqual(selectSupportLinks(data, 'ru', 'footer').map(x => x.id), ['only-ru']);
  assert.equal(selectSupportLinks(data, 'ru', 'page')[0].description, 'RU');
  assert.deepEqual(selectSupportLinks(data, 'en', 'page'), []);
});
test('support URLs reject script protocols, relative URLs, credentials and malformed links', () => {
  for (const url of ['javascript:alert(1)', 'data:text/html,test', '//example.invalid', '/support/', 'https://u:p@example.invalid', 'https://example.invalid/ x', 'https://', 'https://example.invalid\\evil']) {
    assert.equal(isSupportUrl(url), false, url);
    assert.throws(() => parseSupportRegistry({ platforms: [record('bad', { url })] }), /must be an HTTP/);
  }
  assert.ok(isSupportUrl('https://example.invalid/profile?source=site'));
  assert.ok(isSupportUrl('http://example.invalid/'));
});
test('invalid support identifiers and external or traversing logos fail validation', () => {
  for (const id of ['Bad ID', '../other', '']) assert.throws(() => parseSupportRegistry({ platforms: [record(id)] }));
  assert.throws(() => parseSupportRegistry({ platforms: [record('same'), record('same')] }), /duplicate/);
  for (const logo of ['https://example.invalid/logo.png', '//example.invalid/logo.png', '/images/../logo.png', '/images/%2e%2e/logo.png', '/images/logo.html']) {
    assert.throws(() => parseSupportRegistry({ platforms: [record('bad', { logo })] }), /local image/);
  }
  assert.equal(parseSupportRegistry({ platforms: [record('ok', { logo: '/images/brands/example.svg' })] })[0].logo, '/images/brands/example.svg');
});
test('empty configuration, missing flags and missing locale never expose links', () => {
  assert.deepEqual(parseSupportRegistry({ platforms: [] }), []);
  assert.deepEqual(selectSupportLinks(parseSupportRegistry({ platforms: [record('inactive', { enabled: undefined, en: { footer: true } }), record('no-placement', { en: {} })] }), 'en', 'footer'), []);
  assert.throws(() => parseSupportRegistry({ platforms: [record('bad', { en: { footer: 'yes' } })] }), /must be boolean/);
});

test('project support inherits by default, disables locally and never changes the global footer', () => {
  const data = parseSupportRegistry({ platforms: [record('global', { en: { footer: true, blocks: true, page: true } })] });
  for (const selection of [undefined, null, {}, { mode: '' }, { mode: 'inherit', platforms: [] }]) {
    assert.deepEqual(selectSupportLinks(data, 'en', 'blocks', selection).map(x => x.id), ['global']);
  }
  assert.deepEqual(selectSupportLinks(data, 'en', 'blocks', { mode: 'disabled' }), []);
  assert.deepEqual(selectSupportLinks(data, 'en', 'page', { mode: 'disabled' }), []);
  assert.deepEqual(selectSupportLinks(data, 'en', 'footer', { mode: 'disabled' }).map(x => x.id), ['global']);
  assert.deepEqual(selectSupportLinks(data, 'en', 'footer', { mode: 'selected', platforms: [] }).map(x => x.id), ['global']);
});

test('selected support uses registry order, ignores duplicates/stale IDs and requires enabled localized records', () => {
  const data = parseSupportRegistry({ platforms: [
    record('global', { en: { blocks: true } }),
    record('project-only', { en: { description: 'Project-specific profile' } }),
    record('disabled', { enabled: false, en: { blocks: true } }),
    record('only-ru', { ru: { blocks: true } }),
  ] });
  const selection = { mode: 'selected', platforms: ['only-ru', 'project-only', 'global', 'disabled', 'deleted', 'global'].map(id => ({ id })) };
  for (const placement of ['blocks', 'page']) {
    const links = selectSupportLinks(data, 'en', placement, selection);
    assert.deepEqual(links.map(x => x.id), ['global', 'project-only']);
    assert.equal(links[1].description, 'Project-specific profile');
  }
  assert.deepEqual(selectSupportLinks(data, 'ru', 'blocks', selection).map(x => x.id), ['only-ru']);
  assert.deepEqual(selectSupportLinks(data, 'en', 'blocks', { mode: 'selected' }), []);
  assert.deepEqual(selectSupportLinks(data, 'en', 'blocks').map(x => x.id), ['global']);
});
