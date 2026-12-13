import { readFile, readdir } from 'node:fs/promises';
import { resolve, join } from 'node:path';

const registrySource = await readFile(resolve('src/widgets/registry.ts'), 'utf8');
const widgetDir = resolve('vendor/astrowind/src/components/widgets');
const files = await readdir(widgetDir);
const upstreamWidgets = files.filter((name) => name.endsWith('.astro')).map((name) => name.replace(/\.astro$/, '')).sort();
const mapped = new Set(['Announcement', 'Header', 'Footer']);

for (const match of registrySource.matchAll(/upstream:\s*\[([^\]]*)\]/g)) {
  for (const nameMatch of match[1].matchAll(/['"]([^'"]+)['"]/g)) mapped.add(nameMatch[1]);
}

const unmapped = upstreamWidgets.filter((name) => !mapped.has(name));
if (unmapped.length) {
  console.error('[astrowind] unmapped upstream widgets:');
  for (const name of unmapped) console.error(`  - ${name}`);
  process.exit(1);
}

async function collectAstroFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const result = [];
  for (const entry of entries) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) result.push(...await collectAstroFiles(fullPath));
    else if (entry.isFile() && entry.name.endsWith('.astro')) result.push(fullPath);
  }
  return result;
}

const componentDir = resolve('vendor/astrowind/src/components');
const componentFiles = await collectAstroFiles(componentDir);
const darkBlueTokens = new Set();

for (const file of componentFiles) {
  const source = await readFile(file, 'utf8');
  for (const match of source.matchAll(/dark:[^\s"'`]*blue-[^\s"'`]*/g)) {
    darkBlueTokens.add(match[0]);
  }
}

const supportedDarkBlueTokens = new Set([
  'dark:text-blue-200',
  'dark:text-blue-300',
  'dark:border-blue-700/60',
  'dark:hover:text-blue-700',
  'dark:prose-a:text-blue-400',
]);

const unknownDarkBlueTokens = [...darkBlueTokens].filter((token) => !supportedDarkBlueTokens.has(token)).sort();
if (unknownDarkBlueTokens.length) {
  console.error('[astrowind] new hard-coded dark brand colours need compatibility mappings:');
  for (const token of unknownDarkBlueTokens) console.error(`  - ${token}`);
  process.exit(1);
}

const compatSource = await readFile(resolve('src/styles/astrowind-brand-compat.css'), 'utf8');
const missingCompat = [...darkBlueTokens].filter((token) => !compatSource.includes(token)).sort();
if (missingCompat.length) {
  console.error('[astrowind] hard-coded dark brand colours are not covered by astrowind-brand-compat.css:');
  for (const token of missingCompat) console.error(`  - ${token}`);
  process.exit(1);
}

// Site spacing uses a public AstroWind classes.container contract, not
// internal DOM selectors. Detect upstream API drift during a pinned upgrade.
const excludedFromSpacing = new Set([
  'Announcement', 'Header', 'Footer', 'Hero', 'Hero2', 'HeroText',
  'Note', 'StickyCTA', 'BlogLatestPosts', 'BlogHighlightedPosts',
]);
for (const name of upstreamWidgets.filter((name) => !excludedFromSpacing.has(name))) {
  const code = await readFile(join(widgetDir, name + '.astro'), 'utf8');
  if (!code.includes('classes?.container') || !code.includes('<WidgetWrapper')) {
    console.error(`[astrowind] spacing contract changed in ${name}: classes.container / WidgetWrapper`);
    process.exit(1);
  }
}
const heroContract = 'class="relative max-w-7xl mx-auto px-4 sm:px-6"';
for (const name of ['Hero', 'Hero2', 'HeroText']) {
  const code = await readFile(join(widgetDir, name + '.astro'), 'utf8');
  if (!code.includes(heroContract)) {
    console.error(`[astrowind] hero layout contract changed in ${name}`);
    process.exit(1);
  }
}
const wrapper = await readFile(resolve('vendor/astrowind/src/components/ui/WidgetWrapper.astro'), 'utf8');
if (!wrapper.includes('twMerge(') || !wrapper.includes('containerClass')) {
  console.error('[astrowind] WidgetWrapper spacing merge contract changed');
  process.exit(1);
}

console.log(`[astrowind] registry covers all ${upstreamWidgets.length} upstream widgets`);
console.log(`[astrowind] dark brand compatibility covers ${darkBlueTokens.size} hard-coded blue utilities`);
