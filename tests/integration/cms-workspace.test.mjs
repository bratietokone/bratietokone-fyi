import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, readdir, rm, stat, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { createCmsWorkspace, installCmsFixture, installCmsSettingsFixture, installCmsLocaleFixtures, commitWorkspaceBaseline,
  isolatedEnvironment, fixturePath, siteSettingsPath, themeSettingsPath,
  russianSettingsPath, localeConfigPath, russianRequiredPages } from '../helpers/cms-workspace.mjs';

async function fixtureRepo(t) {
  const root = await mkdtemp(join(tmpdir(), 'cms-workspace-test-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const directory = join(root, 'repo');
  const env = isolatedEnvironment(root);
  for (const dir of [directory, env.HOME, env.TMPDIR]) await mkdir(dir, { recursive: true });
  await writeFile(env.GIT_CONFIG_GLOBAL, '');
  const git = (...args) => execFileSync('git', args, {
    cwd: directory, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
  git('init', '--initial-branch=main', '--template=');
  await mkdir(join(directory, 'src/content/pages/en'), { recursive: true });
  await mkdir(join(directory, 'tests/fixtures/cms'), { recursive: true });
  await writeFile(join(directory, 'src/content/pages/en/home.md'), 'committed original');
  await writeFile(join(directory, 'tests/fixtures/cms/page.md'), 'synthetic fixture');
  await writeFile(join(directory, '.gitignore'), '.env\nnode_modules/\n');
  git('add', '--all');
  const commit = () => git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid',
    'commit', '--no-gpg-sign', '-m', 'fixture revision');
  commit();
  return { directory, git, commit };
}

test('environment is allowlisted and local credentials are not inherited', () => {
  const env = isolatedEnvironment('/tmp/synthetic-cms', {
    PATH: '/source/node_modules/.bin:relative:/usr/bin', LANG: 'C.UTF-8', HOME: '/original',
    TINA_TOKEN: 'synthetic-secret', PUBLIC_TINA_CLIENT_ID: 'cloud',
    DEPLOY_SSH_KEY: 'synthetic-secret', SSH_AUTH_SOCK: '/agent',
    GITHUB_TOKEN: 'synthetic-secret', NPM_TOKEN: 'synthetic-secret',
    NODE_OPTIONS: '--require unexpected.cjs', GIT_DIR: '/unexpected',
  });
  assert.equal(env.PATH, '/usr/bin');
  assert.equal(env.HOME, '/tmp/synthetic-cms/home');
  assert.equal(env.TINA_TOKEN, '');
  assert.equal(env.PUBLIC_TINA_CLIENT_ID, '');
  assert.notEqual(env.NPM_CONFIG_USERCONFIG, env.NPM_CONFIG_GLOBALCONFIG);
  assert.equal(env.SITE_URL, 'http://127.0.0.1:4329');
  for (const key of ['DEPLOY_SSH_KEY', 'SSH_AUTH_SOCK', 'GITHUB_TOKEN',
    'NPM_TOKEN', 'NODE_OPTIONS', 'GIT_DIR']) assert.equal(env[key], undefined);
});

test('export is committed HEAD only and edits cannot change original documents', async (t) => {
  const { directory, git } = await fixtureRepo(t);
  const original = join(directory, 'src/content/pages/en/home.md');
  await writeFile(original, 'uncommitted local edit');
  await writeFile(join(directory, '.env'), 'SYNTHETIC_IGNORED=1');
  await mkdir(join(directory, 'node_modules'));
  await writeFile(join(directory, 'untracked.txt'), 'untracked');
  const workspace = await createCmsWorkspace(directory);
  t.after(workspace.cleanup);
  assert.equal(workspace.revision, git('rev-parse', 'HEAD'));
  assert.equal(await readFile(join(workspace.directory, 'src/content/pages/en/home.md'), 'utf8'), 'committed original');
  for (const path of ['.env', 'node_modules', 'untracked.txt']) {
    await assert.rejects(stat(join(workspace.directory, path)), { code: 'ENOENT' });
  }
  const fixture = await installCmsFixture(workspace);
  await assert.rejects(installCmsFixture(workspace), { code: 'EEXIST' });
  commitWorkspaceBaseline(workspace);
  await writeFile(fixture, 'edited in isolated checkout');
  assert.equal(await readFile(original, 'utf8'), 'uncommitted local edit');
  await assert.rejects(stat(join(directory, fixturePath)), { code: 'ENOENT' });
  await workspace.cleanup();
  await assert.rejects(stat(workspace.root), { code: 'ENOENT' });
  assert.equal(await readFile(original, 'utf8'), 'uncommitted local edit');
});

test('tracked credential paths and symlinks are refused', async (t) => {
  const { directory, git, commit } = await fixtureRepo(t);
  await writeFile(join(directory, '.env'), 'SYNTHETIC_ONLY=1');
  git('add', '-f', '.env');
  commit();
  await assert.rejects(createCmsWorkspace(directory), /Forbidden tracked entry/);
  git('rm', '.env');
  await symlink('src/content/pages/en/home.md', join(directory, 'link.md'));
  git('add', 'link.md');
  commit();
  await assert.rejects(createCmsWorkspace(directory), /Unsupported tracked entry/);
});

test('independent workspaces have independent content and cleanup', async (t) => {
  const { directory } = await fixtureRepo(t);
  const first = await createCmsWorkspace(directory);
  t.after(first.cleanup);
  const second = await createCmsWorkspace(directory);
  t.after(second.cleanup);
  assert.notEqual(first.directory, second.directory);
  const a = await installCmsFixture(first);
  const b = await installCmsFixture(second);
  await writeFile(a, 'first workspace edit');
  assert.equal(await readFile(b, 'utf8'), 'synthetic fixture');
  await first.cleanup();
  assert.ok((await readdir(second.directory)).includes('src'));
});

test('global settings fixture replaces only the exported copy', async (t) => {
  const { directory, git, commit } = await fixtureRepo(t);
  const original = join(directory, siteSettingsPath);
  await mkdir(join(directory, 'src/content/settings'), { recursive: true });
  await writeFile(original, '{"site":"committed original"}');
  await writeFile(join(directory, 'tests/fixtures/cms/site-settings.en.json'), '{"site":"synthetic"}');
  git('add', '--all');
  commit();
  await writeFile(original, '{"site":"uncommitted local edit"}');
  const workspace = await createCmsWorkspace(directory);
  t.after(workspace.cleanup);
  const destination = await installCmsSettingsFixture(workspace);
  assert.equal(destination, join(workspace.directory, siteSettingsPath));
  assert.equal(await readFile(destination, 'utf8'), '{"site":"synthetic"}');
  assert.equal(await readFile(original, 'utf8'), '{"site":"uncommitted local edit"}');
  await workspace.cleanup();
  assert.equal(await readFile(original, 'utf8'), '{"site":"uncommitted local edit"}');
});

test('theme fixture is isolated from original theme settings', async (t) => {
  const { directory, git, commit } = await fixtureRepo(t);
  const original = join(directory, themeSettingsPath);
  await mkdir(join(directory, 'src/config/theme'), { recursive: true });
  await writeFile(original, '{"mode":"system"}');
  await writeFile(join(directory, 'tests/fixtures/cms/theme-settings.json'), '{"mode":"light"}');
  git('add', '--all');
  commit();
  await writeFile(original, '{"mode":"dark"}');
  const workspace = await createCmsWorkspace(directory);
  t.after(workspace.cleanup);
  await assert.rejects(installCmsSettingsFixture(workspace, 'unknown'), /Unknown CMS settings fixture/);
  const destination = await installCmsSettingsFixture(workspace, 'theme');
  assert.equal(destination, join(workspace.directory, themeSettingsPath));
  assert.equal(await readFile(destination, 'utf8'), '{"mode":"light"}');
  assert.equal(await readFile(original, 'utf8'), '{"mode":"dark"}');
  await workspace.cleanup();
  assert.equal(await readFile(original, 'utf8'), '{"mode":"dark"}');
});

test('Russian locale fixtures enable only the exported locale configuration', async (t) => {
  const { directory, git, commit } = await fixtureRepo(t);
  for (const dir of ['src/i18n', 'src/content/settings', 'src/content/pages/ru', 'tests/fixtures/cms/ru']) {
    await mkdir(join(directory, dir), { recursive: true });
  }
  const config = "export const localeConfig = { locales: { ru: { label: 'Русский', prefix: 'ru', enabled: false } } };";
  await writeFile(join(directory, localeConfigPath), config);
  await writeFile(join(directory, russianSettingsPath), '{"locale":"ru","original":true}');
  await writeFile(join(directory, 'src/content/pages/ru/.gitkeep'), '');
  await writeFile(join(directory, 'tests/fixtures/cms/site-settings.ru.json'), '{"locale":"ru","synthetic":true}');
  for (const path of russianRequiredPages) {
    await writeFile(join(directory, 'tests/fixtures/cms/ru', path.split('/').pop()), 'synthetic Russian page');
  }
  git('add', '--all');
  commit();
  const workspace = await createCmsWorkspace(directory);
  t.after(workspace.cleanup);
  await installCmsLocaleFixtures(workspace);
  assert.match(await readFile(join(workspace.directory, localeConfigPath), 'utf8'), /enabled: true/);
  assert.equal(await readFile(join(workspace.directory, russianSettingsPath), 'utf8'), '{"locale":"ru","synthetic":true}');
  for (const path of russianRequiredPages) {
    assert.equal(await readFile(join(workspace.directory, path), 'utf8'), 'synthetic Russian page');
    await assert.rejects(stat(join(directory, path)), { code: 'ENOENT' });
  }
  await workspace.cleanup();
  assert.equal(await readFile(join(directory, localeConfigPath), 'utf8'), config);
  assert.equal(await readFile(join(directory, russianSettingsPath), 'utf8'), '{"locale":"ru","original":true}');
});
