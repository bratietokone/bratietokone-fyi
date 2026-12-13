/**
 * Smoke-render the Tina custom TSX field with the classic JSX runtime.
 *
 * Astro check and Tina's bundle build can pass while the browser throws
 * "React is not defined", because the JSX transform emits React.createElement.
 * This verifies the actual render without requiring a live Tina server.
 */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

const source = await readFile(new URL('../tina/fields/IconPickerField.tsx', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, {
  fileName: 'IconPickerField.tsx',
  compilerOptions: {
    jsx: ts.JsxEmit.React,
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
    esModuleInterop: true,
  },
});

const module = { exports: {} };
runInNewContext(outputText, {
  module,
  exports: module.exports,
  require(id) {
    if (id === 'react') return React;
    // Only the field itself is under test, not Tina's presentation wrapper.
    if (id === 'tinacms') return { wrapFieldsWithMeta: (Component) => Component };
    if (id === './icon-picker.css') return {};
    throw new Error(`Unexpected module in icon field smoke test: ${id}`);
  },
}, { filename: 'IconPickerField.js' });

assert.equal(typeof module.exports.IconPickerField, 'function');

const html = renderToStaticMarkup(React.createElement(module.exports.IconPickerField, {
  input: { name: 'test_icon', value: 'tabler:server', onChange() {} },
}));

assert.match(html, /tabler:server/);
assert.match(html, /Choose icon/);
assert.match(html, /<dialog/);
assert.match(html, /Choose an icon/);
assert.doesNotMatch(html, /<dialog[^>]*open=/);

// Regression coverage for pagination across the complete Tabler catalog.
const paginate = module.exports.paginateIconNames;
assert.equal(typeof paginate, 'function');
const names = Array.from({ length: 6480 }, (_, index) => 'icon-' + index);
const first = paginate(names, 1);
assert.deepEqual([first.page, first.totalPages, first.start, first.end, first.names.length], [1, 68, 0, 96, 96]);
const second = paginate(names, 2);
assert.deepEqual([second.page, second.start, second.end, second.names[0]], [2, 96, 192, 'icon-96']);
const last = paginate(names, 68);
assert.deepEqual([last.page, last.start, last.end, last.names.length], [68, 6432, 6480, 48]);
assert.equal(paginate(names, 999).page, 68);
assert.equal(paginate(names, -1).page, 1);
assert.equal(paginate(names, NaN).page, 1);
assert.equal(paginate([], 3).totalPages, 1);
assert.deepEqual(paginate(names.slice(0, 3), 4).names, names.slice(0, 3));
console.log('Tina Icon Picker classic JSX runtime smoke render: OK');
