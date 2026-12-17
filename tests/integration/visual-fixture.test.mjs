import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { test } from 'node:test';
import { execFileSync } from 'node:child_process';
import { createCmsWorkspace } from '../helpers/cms-workspace.mjs';
import { installVisualFixture } from '../helpers/visual-fixture.mjs';

test('fixed visual data replaces editorial trees only in the export', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'visual-fixture-test-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const directory = join(root, 'repo');
  const fixture = 'tests/fixtures/visual/';
  async function put(path, content) {
    const target = join(directory, path);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, content);
  }
  await mkdir(directory);
  for (const path of [
    'src/content/pages/en/home.md', 'src/content/projects/en/record.md', 'src/content/project-pages/en/record.md',
    'src/content/services/en/record.md', 'src/content/articles/en/record.md',
    'src/content/news/en/record.md', 'src/content/categories/en/record.md', 'src/content/tags/en/record.md', 'src/content/series/en/record.md', 'src/content/settings/en.json',
    'public/images/logo.png', 'public/downloads/.gitkeep', 'src/config/theme/theme.json', 'src/config/support/support.json', 'src/config/releases/.gitkeep',
  ]) {
    await put(path, 'live ' + path);
    await put(fixture + path, 'fixed ' + path);
  }
  await put('src/config/releases/example/live.json', 'live snapshot');
  await put('public/downloads/live.txt', 'live attachment');
  await put('src/content/articles/en/new-article.md', 'new live article');
  await put('src/content/categories/en/live.md', 'live category');
  await put('src/content/tags/ru/live.md', 'live tag');
  await put('src/content/series/en/live.md', 'live series');
  await put('src/content/project-pages/en/new-page.md', 'new live project page');
  await put('src/content/settings.collection.ts', 'schema must remain live');
  await put('src/i18n/config.ts', "const config = { ru: { label: 'Русский', prefix: 'ru', enabled: true } };");
  const git = (...args) => execFileSync('git', args, { cwd: directory, stdio: 'pipe' });
  git('init', '--initial-branch=main', '--template=');
  git('add', '--all');
  git('-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', 'commit', '--no-gpg-sign', '-m', 'fixture revision');
  const workspace = await createCmsWorkspace(directory);
  t.after(workspace.cleanup);
  const path = 'src/content/pages/en/home.md';
  await installVisualFixture(workspace);
  assert.equal(await readFile(join(workspace.directory, path), 'utf8'), 'fixed ' + path);
  assert.equal(await readFile(join(directory, path), 'utf8'), 'live ' + path);
  assert.equal(await readFile(join(workspace.directory, 'src/content/settings.collection.ts'), 'utf8'), 'schema must remain live');
  assert.equal(await readFile(join(workspace.directory, 'public/images/logo.png'), 'utf8'), 'fixed public/images/logo.png');
  const support = 'src/config/support/support.json';
  assert.equal(await readFile(join(workspace.directory, support), 'utf8'), 'fixed ' + support);
  assert.equal(await readFile(join(directory, support), 'utf8'), 'live ' + support);
  assert.match(await readFile(join(workspace.directory, 'src/i18n/config.ts'), 'utf8'), /enabled: false/);
  assert.match(await readFile(join(directory, 'src/i18n/config.ts'), 'utf8'), /enabled: true/);
  await assert.rejects(stat(join(workspace.directory, 'src/content/articles/en/new-article.md')), { code: 'ENOENT' });
  assert.equal(await readFile(join(directory, 'src/content/articles/en/new-article.md'), 'utf8'), 'new live article');
  await assert.rejects(stat(join(workspace.directory, 'src/content/project-pages/en/new-page.md')), { code: 'ENOENT' });
  assert.equal(await readFile(join(directory, 'src/content/project-pages/en/new-page.md'), 'utf8'), 'new live project page');
  await assert.rejects(stat(join(workspace.directory, 'src/config/releases/example/live.json')), { code: 'ENOENT' });
  assert.equal(await readFile(join(directory, 'src/config/releases/example/live.json'), 'utf8'), 'live snapshot');
  await assert.rejects(stat(join(workspace.directory, 'public/downloads/live.txt')), { code: 'ENOENT' });
  assert.equal(await readFile(join(directory, 'public/downloads/live.txt'), 'utf8'), 'live attachment');
  for (const [kind, locale] of [['categories', 'en'], ['tags', 'ru'], ['series', 'en']]) {
    const path = 'src/content/' + kind + '/' + locale + '/live.md';
    await assert.rejects(stat(join(workspace.directory, path)), { code: 'ENOENT' });
    assert.match(await readFile(join(directory, path), 'utf8'), /^live /);
  }
  assert.equal(git('status', '--porcelain').toString(), '');
});
