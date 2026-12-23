import { execFileSync } from 'node:child_process';
import { constants } from 'node:fs';
import { copyFile, mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { delimiter, isAbsolute, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const repositoryRoot = fileURLToPath(new URL('../../', import.meta.url));
export const fixturePath = 'src/content/pages/en/cms-test-page.md';
export const builderFixturePath = 'src/content/pages/en/cms-builder-page.md';
export const widgetFixturePath = 'src/content/pages/en/cms-widget-settings.md';
export const offerFixturePath = 'src/content/pages/en/cms-offer-widgets.md';
export const featureCollectionFixturePath = 'src/content/pages/en/cms-features-collections.md';
export const featureSourceFixturePath = 'src/content/pages/en/cms-features-sources.md';
export const openersFixturePath = 'src/content/pages/en/cms-openers.md';
export const iconFixturePath = 'src/content/pages/en/cms-icon-picker.md';
export const chromeFixturePath = 'src/content/pages/en/cms-chrome-settings.md';
export const siteSettingsPath = 'src/content/settings/en.json';
export const themeSettingsPath = 'src/config/theme/theme.json';
export const russianSettingsPath = 'src/content/settings/ru.json';
export const localeConfigPath = 'src/i18n/config.ts';
export const russianPagePath = 'src/content/pages/ru/cms-test-page.md';
export const russianRequiredPages = ['home', 'services', 'projects', 'publications']
  .map((slug) => 'src/content/pages/ru/' + slug + '.md');

// Do not spread process.env. In particular, do not pass through GitHub,
// Tina Cloud, SSH, npm registry or deployment credentials.
export function isolatedEnvironment(root, source = process.env) {
  const env = {};
  // npm run prepends the original checkout's node_modules/.bin to PATH.
  // Do not allow the isolated process to resolve executables from there.
  env.PATH = (source.PATH ?? '/usr/bin:/bin').split(delimiter)
    .filter((entry) => isAbsolute(entry) && !entry.split(sep).includes('node_modules'))
    .join(delimiter);
  for (const key of ['LANG', 'LC_ALL', 'LC_CTYPE', 'TZ', 'SYSTEMROOT']) {
    if (source[key] !== undefined) env[key] = source[key];
  }
  return {
    ...env,
    HOME: join(root, 'home'),
    XDG_CONFIG_HOME: join(root, 'home', 'config'),
    XDG_CACHE_HOME: join(root, 'cache'),
    XDG_DATA_HOME: join(root, 'home', 'data'),
    TMPDIR: join(root, 'tmp'),
    CI: 'true',
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_CONFIG_GLOBAL: join(root, 'empty-config'),
    GIT_TERMINAL_PROMPT: '0',
    NPM_CONFIG_USERCONFIG: join(root, 'npm-user-config'),
    NPM_CONFIG_GLOBALCONFIG: join(root, 'npm-global-config'),
    NPM_CONFIG_CACHE: join(root, 'cache', 'npm'),
    NPM_CONFIG_REGISTRY: 'https://registry.npmjs.org/',
    NPM_CONFIG_AUDIT: 'false',
    NPM_CONFIG_FUND: 'false',
    PUBLIC_TINA_CLIENT_ID: '',
    TINA_TOKEN: '',
    GITHUB_BRANCH: 'main',
    SITE_URL: 'http://127.0.0.1:4329',
  };
}

function git(cwd, env, args, encoding = 'utf8') {
  return execFileSync('git', args, {
    cwd, env, encoding, maxBuffer: 16 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

function assertExportable(tree) {
  for (const record of tree.split('\0').filter(Boolean)) {
    const tab = record.indexOf('\t');
    const [mode, type] = record.slice(0, tab).split(' ');
    const path = record.slice(tab + 1);
    const parts = path.split('/');
    if (!['100644', '100755'].includes(mode) || type !== 'blob' ||
        tab < 0 || !path || isAbsolute(path) ||
        parts.some((part) => !part || part === '.' || part === '..')) {
      throw new Error('Unsupported tracked entry in CMS workspace: ' + path);
    }
    if (parts.some((part) => /^(?:\.git|\.ssh|\.npmrc|\.netrc|id_rsa(?:\.pub)?|id_ed25519(?:\.pub)?|known_hosts|authorized_keys|node_modules|\.local|\.test-workspaces|\.astro|dist)$/i.test(part) ||
        (/^\.env(?:\.|$)/i.test(part) && part !== '.env.example') ||
        /\.(?:pem|key|p12|pfx|kdbx)$/i.test(part)) ||
        path.startsWith('docs/private/') || path.startsWith('tina/__generated__/') ||
        (path.startsWith('public/admin/') && path !== 'public/admin/.gitignore')) {
      throw new Error('Forbidden tracked entry in CMS workspace: ' + path);
    }
  }
}

export async function createCmsWorkspace(sourceRoot = repositoryRoot) {
  const source = await realpath(sourceRoot);
  const root = await mkdtemp(join(tmpdir(), 'bratietokone-cms-'));
  const cleanup = () => rm(root, { recursive: true, force: true });
  const directory = join(root, 'source');
  const env = isolatedEnvironment(root);
  try {
    const rel = relative(source, await realpath(root));
    if (!rel || (!isAbsolute(rel) && rel !== '..' && !rel.startsWith('..' + sep))) {
      throw new Error('Temporary CMS workspace must be outside the source checkout');
    }
    for (const dir of [directory, env.HOME, env.XDG_CONFIG_HOME, env.XDG_CACHE_HOME,
      env.XDG_DATA_HOME, env.TMPDIR]) {
      await mkdir(dir, { recursive: true });
    }
    for (const config of [env.GIT_CONFIG_GLOBAL, env.NPM_CONFIG_USERCONFIG, env.NPM_CONFIG_GLOBALCONFIG]) {
      await writeFile(config, '');
    }
    const top = git(source, env, ['rev-parse', '--show-toplevel']).trim();
    if (await realpath(top) !== source) throw new Error('Expected the repository root');
    const revision = git(source, env, ['rev-parse', '--verify', 'HEAD^{commit}']).trim();
    assertExportable(git(source, env, ['ls-tree', '-r', '-z', revision]));

    const archive = join(root, 'source.tar');
    git(source, env, ['archive', '--format=tar', '--output=' + archive, revision]);
    execFileSync('tar', ['-xf', archive, '-C', directory], {
      cwd: root, env, stdio: ['ignore', 'pipe', 'pipe'],
    });
    await rm(archive);
    // Local CMS tooling can inspect Git, but it must see no source history,
    // remotes, hooks or credentials. Create an independent local repository.
    git(directory, env, ['init', '--initial-branch=main', '--template=']);
    return { root, directory, revision, env, cleanup };
  } catch (error) {
    await cleanup();
    throw error;
  }
}

export async function installCmsFixture(workspace, scenario = 'page') {
  const fixtures = {
    page: ['page.md', fixturePath],
    builder: ['builder.md', builderFixturePath],
    widgets: ['widget-settings.md', widgetFixturePath],
    offers: ['offer-widgets.md', offerFixturePath],
    openers: ['openers.md', openersFixturePath],
    'feature-collections': ['features-collections.md', featureCollectionFixturePath],
    'feature-sources': ['features-sources.md', featureSourceFixturePath],
    icons: ['icon-picker.md', iconFixturePath],
    chrome: ['chrome-settings.md', chromeFixturePath],
  };
  if (!Object.hasOwn(fixtures, scenario)) throw new Error('Unknown CMS fixture scenario');
  const [filename, path] = fixtures[scenario];
  const source = join(workspace.directory, 'tests/fixtures/cms', filename);
  const destination = join(workspace.directory, path);
  // Never overwrite even a committed document in the disposable checkout.
  await copyFile(source, destination, constants.COPYFILE_EXCL);
  return destination;
}

// Global documents have fixed collection paths. Replace only the
// tracked copies in the exported workspace, never the active checkout.
export async function installCmsSettingsFixture(workspace, scenario = 'site') {
  const fixtures = {
    site: ['site-settings.en.json', siteSettingsPath],
    theme: ['theme-settings.json', themeSettingsPath],
    siteRu: ['site-settings.ru.json', russianSettingsPath],
  };
  if (!Object.hasOwn(fixtures, scenario)) throw new Error('Unknown CMS settings fixture scenario');
  const [filename, path] = fixtures[scenario];
  const { directory, env, root } = workspace;
  const expected = await realpath(join(root, 'source'));
  const destination = join(directory, path);
  const source = join(directory, 'tests/fixtures/cms', filename);
  if (await realpath(directory) !== expected ||
      await realpath(destination) !== join(expected, path) ||
      await realpath(source) !== join(expected, 'tests/fixtures/cms', filename) ||
      await realpath(git(directory, env, ['rev-parse', '--show-toplevel']).trim()) !== expected) {
    throw new Error('Expected the exported CMS settings path');
  }
  // Export validation rejects symlinks. The workspace has no source
  // history or remotes and is committed only after fixture setup.
  await copyFile(source, destination);
  return destination;
}

// Enable the existing secondary locale only in the exported editor workspace.
// Fail closed if the source config changes rather than silently rewriting it.
export async function installCmsLocaleFixtures(workspace) {
  const { directory, env, root } = workspace;
  const expected = await realpath(join(root, 'source'));
  const config = join(directory, localeConfigPath);
  if (await realpath(directory) !== expected ||
      await realpath(config) !== join(expected, localeConfigPath) ||
      await realpath(git(directory, env, ['rev-parse', '--show-toplevel']).trim()) !== expected) {
    throw new Error('Expected the exported CMS locale config');
  }
  const text = await readFile(config, 'utf8');
  const disabled = /(ru:\s*\{\s*label:\s*'Русский',\s*prefix:\s*'ru',\s*enabled:\s*)false\b/g;
  if ([...text.matchAll(disabled)].length !== 1) throw new Error('Expected one disabled Russian locale');
  await writeFile(config, text.replace(disabled, '$1true'));
  await installCmsSettingsFixture(workspace, 'siteRu');
  for (const path of russianRequiredPages) {
    const slug = path.split('/').pop();
    const destination = join(directory, path);
    if (await realpath(join(destination, '..')) !== join(expected, 'src/content/pages/ru')) {
      throw new Error('Expected the exported Russian page directory');
    }
    await copyFile(join(directory, 'tests/fixtures/cms/ru', slug), destination, constants.COPYFILE_EXCL);
  }
}

export function commitWorkspaceBaseline(workspace) {
  const { directory, env } = workspace;
  git(directory, env, ['add', '--all']);
  git(directory, env, ['-c', 'user.name=CMS Test Fixture',
    '-c', 'user.email=cms-fixture@example.invalid', 'commit',
    '--no-gpg-sign', '-m', 'Isolated CMS test baseline']);
  if (git(directory, env, ['remote']).trim()) throw new Error('CMS workspace has a remote');
}
