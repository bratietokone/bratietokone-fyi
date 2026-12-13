import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

const source = await readFile(new URL('../src/lib/logo.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
});
const module = { exports: {} };
runInNewContext(outputText, { module, exports: module.exports }, { filename: 'logo.js' });
const { resolveLogo } = module.exports;

const general = (values = {}) => ({ siteName: 'bratietokone.fyi', siteDescription: '', logoAlt: '', ...values });
assert.equal(resolveLogo(general()).hasImage, false);
assert.deepEqual(
  JSON.parse(JSON.stringify(resolveLogo(general({ logo: '/legacy.svg' })))),
  { light: '/legacy.svg', dark: '/legacy.svg', hasImage: true, invertDark: false },
);
assert.equal(resolveLogo(general({ logo: '/old.svg', logoLight: '/light.svg' })).light, '/light.svg');
assert.equal(resolveLogo(general({ logoLight: '/light.svg', logoDark: '/dark.svg' })).dark, '/dark.svg');
assert.equal(resolveLogo(general({ logoLight: '/light.svg', logoDark: '/dark.svg', logoDarkFallback: 'invert' })).invertDark, false);
assert.equal(resolveLogo(general({ logoLight: '/light.svg', logoDarkFallback: 'invert' })).invertDark, true);
assert.equal(resolveLogo(general({ logo: '/legacy.svg', logoDarkFallback: 'invert' })).invertDark, true);
assert.equal(resolveLogo(general({ logoDark: '/dark-only.svg' })).light, '/dark-only.svg');
assert.equal(resolveLogo(general({ logoLight: '  ', logoDark: '  ' })).hasImage, false);

const variables = await readFile(new URL('../src/styles/variables.css', import.meta.url), 'utf8');
const styles = await readFile(new URL('../src/styles/global.css', import.meta.url), 'utf8');
assert.match(variables, /--site-logo-light-display:\s*block/);
assert.match(variables, /--site-logo-dark-display:\s*block/);
assert.match(styles, /site-theme-logo__invert/);

// Sanity-check schema/UI and both layout paths to prevent drift.
const schema = await readFile(new URL('../src/content/settings.collection.ts', import.meta.url), 'utf8');
const tina = await readFile(new URL('../tina/site-settings.ts', import.meta.url), 'utf8');
const themeLogo = await readFile(new URL('../src/components/layout/ThemeLogo.astro', import.meta.url), 'utf8');
const header = await readFile(new URL('../src/components/layout/Header.astro', import.meta.url), 'utf8');
const footer = await readFile(new URL('../src/components/layout/Footer.astro', import.meta.url), 'utf8');

assert.equal((schema.match(/logoHeight: z.number\(\).int\(\).min\(16\).max\(160\).nullish\(\)/g) ?? []).length, 2);
assert.equal((tina.match(/name: 'logoHeight'/g) ?? []).length, 2);
assert.match(themeLogo, /style=\{imageStyle\}/);
assert.equal((themeLogo.match(/style=\{imageStyle\}/g) ?? []).length, 2);
assert.match(header, /header\.logoHeight \?\? logoClasses\.height/);
assert.match(header, /heightPx=\{headerLogoHeight\}/);
assert.match(footer, /footer\.logoHeight \?\? \(footer\.layout === 'minimal' \? 28 : 32\)/);
assert.equal((footer.match(/heightPx=\{footerLogoHeight\}/g) ?? []).length, 3);

console.log('Theme-aware logo and custom height resolution checks: OK');
