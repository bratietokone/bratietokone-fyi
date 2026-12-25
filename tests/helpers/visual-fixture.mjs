import assert from 'node:assert/strict';
import { cp, lstat, mkdir, readFile, realpath, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join, relative, isAbsolute, sep } from 'node:path';

const fixtureRoot = 'tests/fixtures/visual';
const directories = [
  'src/content/pages', 'src/content/projects', 'src/content/project-pages', 'src/content/services',
  'src/content/articles', 'src/content/news', 'src/content/categories', 'src/content/tags', 'src/content/series', 'src/content/settings',
  'public/images', 'public/downloads', 'src/config/releases',
];
const theme = 'src/config/theme/theme.json';
const support = 'src/config/support/support.json';
const locale = 'src/i18n/config.ts';
const outputs = ['visual-candidates', 'visual-run', 'visual-report'];

async function requireRegular(path, directory) {
  const info = await lstat(path);
  assert.ok(directory ? info.isDirectory() : info.isFile(), 'Unexpected path type: ' + path);
  assert.equal(await realpath(path), path, 'Unexpected redirected path: ' + path);
}

// Only replace fixed data paths in the independent committed export. In
// particular, do not replace src/content/settings.collection.ts (schema).
export async function installVisualFixture(workspace) {
  const root = await realpath(workspace.directory);
  assert.equal(root, await realpath(join(workspace.root, 'source')));
  assert.equal(root, join(await realpath(workspace.root), 'source'));
  for (const path of directories) {
    // A live collection may legitimately have no tracked directory.
    await requireRegular(dirname(join(root, path)), true);
    const existing = await lstat(join(root, path)).catch((error) => {
      if (error.code === 'ENOENT') return null;
      throw error;
    });
    if (existing) await requireRegular(join(root, path), true);
    await requireRegular(join(root, fixtureRoot, path), true);
  }
  for (const path of [theme, support, locale]) await requireRegular(join(root, path), false);
  await requireRegular(join(root, fixtureRoot, theme), false);
  await requireRegular(join(root, fixtureRoot, support), false);
  const config = await readFile(join(root, locale), 'utf8');
  const flag = /(ru:\s*\{\s*label:\s*'Русский',\s*prefix:\s*'ru',\s*enabled:\s*)(true|false)\b/g;
  assert.equal([...config.matchAll(flag)].length, 1, 'Expected one Russian locale flag');
  for (const path of directories) {
    await rm(join(root, path), { recursive: true, force: true });
    await cp(join(root, fixtureRoot, path), join(root, path), { recursive: true, errorOnExist: true, force: false });
  }
  await cp(join(root, fixtureRoot, theme), join(root, theme));
  await cp(join(root, fixtureRoot, support), join(root, support));
  await writeFile(join(root, locale), config.replace(flag, '$1false'));
  console.log('[visual] Fixed reference content, settings, images and theme installed in exported workspace');
}

async function safeReportDirectory(reportRoot) {
  const root = await realpath(reportRoot);
  const parent = join(root, 'test-results');
  await mkdir(parent, { recursive: true });
  await requireRegular(parent, true);
  return join(parent, 'visual-fixture');
}

export async function clearVisualOutputs(reportRoot) {
  const destination = await safeReportDirectory(reportRoot);
  await rm(destination, { recursive: true, force: true });
}

export async function buildReferenceFixture(workspace, group, env) {
  const { directory } = workspace;
  await installVisualFixture(workspace);
  // Astro's content store contains the prior CMS build. A clean static
  // build must load only the fixed fixture, never stale editorial entries.
  for (const path of ['dist', '.astro', 'node_modules/.astro', 'node_modules/.vite']) {
    await rm(join(directory, path), { recursive: true, force: true });
  }
  await group.run('npm', ['run', 'build'], env);
  await writeFile(join(directory, 'dist/.visual-fixture.json'), JSON.stringify({
    kind: 'fixed-visual-fixture', sourceCommit: workspace.revision,
  }) + '\n', { flag: 'wx' });
}

export async function runVisualFixture(workspace, group, { browserExecutable, reportRoot, capture = false, functional = false }) {
  const destination = await safeReportDirectory(reportRoot);
  const rel = relative(workspace.directory, destination);
  assert.ok(isAbsolute(rel) || rel === '..' || rel.startsWith('..' + sep), 'Reports must be outside the disposable source');
  const { directory } = workspace;
  const browsersPath = dirname(dirname(dirname(browserExecutable)));
  const env = {
    ASTRO_TELEMETRY_DISABLED: '1',
    PLAYWRIGHT_BROWSERS_PATH: browsersPath,
  };
  try {
    await buildReferenceFixture(workspace, group, env);
    if (functional) {
      await group.run('npm', ['run', 'test:e2e:reference:built'], env);
    }
    if (capture) {
      await group.run('npm', ['run', 'test:visual:capture'], env);
      await group.run('npm', ['run', 'test:visual:verify-capture'], env);
    } else {
      await group.run('npm', ['run', 'test:visual:built'], env);
    }
  } finally {
    await mkdir(destination, { recursive: true });
    await requireRegular(destination, true);
    for (const name of outputs) {
      const source = join(directory, 'test-results', name);
      const info = await stat(source).catch((error) => {
        if (error.code === 'ENOENT') return null;
        throw error;
      });
      if (info?.isDirectory()) {
        await cp(source, join(destination, name), { recursive: true, force: false, errorOnExist: true });
      }
    }
  }
}
