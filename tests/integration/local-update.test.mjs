import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

const launcher = new URL('../../scripts/local-dev.sh', import.meta.url);

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), 'bratietokone-update-'));
  t.after(() => rm(root, { force: true, recursive: true }));
  const upstream = join(root, 'upstream');
  const local = join(root, 'local');
  const origin = join(root, 'origin.git');
  const env = { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', LC_ALL: 'C' };
  const git = (cwd, ...args) => execFileSync('git', [
    '-c', 'user.name=Update fixture', '-c', 'user.email=fixture@example.invalid', ...args,
  ], { cwd, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  await mkdir(join(upstream, 'scripts'), { recursive: true });
  await copyFile(launcher, join(upstream, 'scripts/local-dev.sh'));
  await writeFile(join(upstream, 'tracked.md'), 'Original\n');
  git(upstream, 'init', '-b', 'main');
  git(upstream, 'add', '.');
  git(upstream, 'commit', '-m', 'Fixture baseline');
  git(root, 'clone', '--bare', upstream, origin);
  git(root, 'clone', origin, local);
  await writeFile(join(upstream, 'draft.md'), 'Incoming tracked file\n');
  git(upstream, 'add', '.');
  git(upstream, 'commit', '-m', 'New upstream revision');
  git(upstream, 'push', origin, 'main');

  const path = (name) => join(local, name);
  const put = (name, value) => writeFile(path(name), value);
  function expectRefusal(message) {
    const head = git(local, 'rev-parse', 'HEAD');
    const status = git(local, 'status', '--porcelain=v1', '-uall');
    const index = git(local, 'ls-files', '-s');
    const result = spawnSync('bash', ['scripts/local-dev.sh', 'update'], {
      cwd: local, env, encoding: 'utf8', timeout: 10000,
    });
    if (result.error) throw result.error;
    assert.notEqual(result.status, 0, 'Update should fail');
    assert.match(result.stderr, message);
    assert.doesNotMatch(result.stdout, /Installing\/updating dependencies/);
    assert.equal(git(local, 'rev-parse', 'HEAD'), head);
    assert.equal(git(local, 'status', '--porcelain=v1', '-uall'), status);
    assert.equal(git(local, 'ls-files', '-s'), index);
  }
  return { local, path, put, git, expectRefusal };
}

for (const staged of [false, true]) {
  test('update refuses ' + (staged ? 'staged' : 'unstaged') + ' tracked changes without losing edits', async (t) => {
    const f = await fixture(t);
    await f.put('tracked.md', 'Working edit\n');
    if (staged) f.git(f.local, 'add', 'tracked.md');
    f.expectRefusal(/Tracked local edits found/);
    assert.equal(await readFile(f.path('tracked.md'), 'utf8'), 'Working edit\n');
  });
}

test('update refuses to overwrite an untracked draft in an incoming path', async (t) => {
  const f = await fixture(t);
  await f.put('draft.md', 'Local untracked draft\n');
  f.expectRefusal(/untracked working tree files would be overwritten/i);
  assert.equal(await readFile(f.path('draft.md'), 'utf8'), 'Local untracked draft\n');
});

test('update refuses to merge divergent history without losing a local draft', async (t) => {
  const f = await fixture(t);
  await f.put('tracked.md', 'Local committed edit\n');
  f.git(f.local, 'commit', '-am', 'Local-only revision');
  await f.put('draft.md', 'Local untracked draft\n');
  f.expectRefusal(/fast-forward/i);
  assert.equal(await readFile(f.path('tracked.md'), 'utf8'), 'Local committed edit\n');
  assert.equal(await readFile(f.path('draft.md'), 'utf8'), 'Local untracked draft\n');
});

test('update refuses to operate outside main', async (t) => {
  const f = await fixture(t);
  f.git(f.local, 'switch', '-c', 'authoring');
  await f.put('draft.md', 'Authoring draft\n');
  f.expectRefusal(/requires branch 'main'/);
  assert.equal(await readFile(f.path('draft.md'), 'utf8'), 'Authoring draft\n');
});

test('update refuses to overwrite an ignored draft in an incoming path', async (t) => {
  const f = await fixture(t);
  await writeFile(f.path('.git/info/exclude'), '/draft.md\n');
  await f.put('draft.md', 'Local ignored draft\n');
  assert.equal(f.git(f.local, 'check-ignore', 'draft.md'), 'draft.md');
  f.expectRefusal(/untracked working tree files would be overwritten/i);
  assert.equal(await readFile(f.path('draft.md'), 'utf8'), 'Local ignored draft\n');
});
