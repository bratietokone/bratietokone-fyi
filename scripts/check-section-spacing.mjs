import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

const source = await readFile(new URL('../src/lib/section-spacing.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
});
const module = { exports: {} };
runInNewContext(outputText, { module, exports: module.exports }, { filename: 'section-spacing.js' });
const { resolveSectionSpacing: resolve, sectionSpacingClasses: css } = module.exports;
assert.equal(resolve(undefined, undefined), 'default');
assert.equal(resolve('compact', 'inherit'), 'compact');
assert.equal(resolve('compact', 'normal'), 'normal');
assert.equal(resolve('spacious', 'none'), 'none');
assert.equal(resolve('invalid', 'inherit'), 'default');
assert.equal(css('default'), '');
assert.equal(css('compact'), 'py-6 md:py-8 lg:py-10');
assert.equal(css('normal'), 'py-8 md:py-10 lg:py-12');
assert.equal(css('spacious'), 'py-12 md:py-16 lg:py-20');
assert.equal(css('none'), 'py-0 md:py-0 lg:py-0');
const about = await readFile(new URL('../src/content/pages/en/about.md', import.meta.url), 'utf8');
assert.match(about, /layout:\s+spacing: compact/);
assert.equal((about.match(/layoutMode: text/g) ?? []).length, 3);
assert.match(about, /spacing: normal/);
const tina = await readFile(new URL('../tina/config.ts', import.meta.url), 'utf8');
const registry = await readFile(new URL('../src/widgets/registry.ts', import.meta.url), 'utf8');
assert.match(tina, /name: 'spacing'/);
assert.match(registry, /select\('spacing'/);
assert.match(registry, /select\('layoutMode'/);
console.log('Page and block section spacing checks: OK');
