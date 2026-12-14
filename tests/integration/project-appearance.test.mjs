import assert from 'node:assert/strict';
import { test } from 'node:test';
import { presets, resolveProjectAccent, isHexAccent } from '../../src/lib/theme-accents.ts';

const inherited = { primary: '#010203', secondary: '#040506', accent: '#070809' };

test('missing or inherited project palettes preserve the global palette', () => {
  for (const choice of [undefined, null, {}, { preset: '' }, { preset: 'inherit', custom: { primary: '#ffffff' } }]) {
    assert.deepEqual(resolveProjectAccent('light', inherited, choice), inherited);
    assert.deepEqual(resolveProjectAccent('dark', inherited, choice), inherited);
  }
});
test('all shared presets resolve independently for light and dark', () => {
  for (const [preset, value] of Object.entries(presets)) {
    assert.deepEqual(resolveProjectAccent('light', inherited, { preset }), value.light);
    assert.deepEqual(resolveProjectAccent('dark', inherited, { preset }), value.dark);
  }
});
test('custom project palettes inherit missing individual tokens without mutating global values', () => {
  const snapshot = { ...inherited };
  assert.deepEqual(resolveProjectAccent('dark', inherited, { preset: 'custom', custom: { primary: '#AABBCC', secondary: '' } }),
    { primary: '#AABBCC', secondary: inherited.secondary, accent: inherited.accent });
  assert.deepEqual(resolveProjectAccent('light', inherited, { preset: 'custom' }), inherited);
  assert.deepEqual(inherited, snapshot);
});
test('project CSS accepts only six-digit HEX overrides and rejects unknown presets', () => {
  for (const value of ['red', '#123', '#12345678', 'var(--evil)', '#ffffff;display:none', 'url(https://example.invalid)', ' #ffffff']) {
    assert.equal(isHexAccent(value), false, value);
    assert.throws(() => resolveProjectAccent('light', inherited, { preset: 'custom', custom: { primary: value } }), /Invalid project accent/);
  }
  for (const preset of ['unknown', '__proto__', 'constructor']) {
    assert.throws(() => resolveProjectAccent('dark', inherited, { preset }), /Invalid project accent preset/);
  }
  assert.ok(isHexAccent('#AbCdEf'));
});
