import { execFileSync, spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../../scripts/prepare-public-output.mjs', import.meta.url));

async function setup(t) {
  const root = await mkdtemp(join(tmpdir(), 'public-output-test-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const file = (name) => join(root, name);
  async function put(name, value) {
    await mkdir(dirname(file(name)), { recursive: true });
    await writeFile(file(name), value);
  }
  await put('dist/index.html', '<h1>Homepage</h1>');
  await put('dist/blog/index.html', '<h1>Blog</h1>');
  await put('public/licenses/README.txt', 'Synthetic notices\n');
  await put('dist/licenses/README.txt', 'Synthetic notices\n');
  await put('public/licenses/COPYING.txt', 'Synthetic license\n');
  await put('dist/licenses/COPYING.txt', 'Synthetic license\n');
  function run(expectedError) {
    if (!expectedError) {
      execFileSync(process.execPath, [script], { cwd: root, encoding: 'utf8' });
      return;
    }
    const result = spawnSync(process.execPath, [script], { cwd: root, encoding: 'utf8' });
    if (result.error) throw result.error;
    assert.equal(result.status, 1, result.stderr);
    assert.match(result.stderr, expectedError);
  }
  return { file, put, run };
}

test('removes root Tina editor and keeps public pages and notices byte-identical', async (t) => {
  const { file, put, run } = await setup(t);
  await put('dist/admin/index.html', '<h1>Local editor</h1>');
  await put('dist/admin/assets/editor.js', 'synthetic editor');
  run();
  run(); // Repeat on the same prepared build.
  await assert.rejects(readFile(file('dist/admin/index.html')), { code: 'ENOENT' });
  assert.equal(await readFile(file('dist/index.html'), 'utf8'), '<h1>Homepage</h1>');
  assert.equal(await readFile(file('dist/blog/index.html'), 'utf8'), '<h1>Blog</h1>');
  assert.equal(await readFile(file('dist/licenses/COPYING.txt'), 'utf8'), 'Synthetic license\n');
});

test('removes an admin symlink without changing its target', async (t) => {
  const { file, put, run } = await setup(t);
  await put('editor/index.html', 'outside dist');
  await symlink(file('editor'), file('dist/admin'), 'dir');
  run();
  await assert.rejects(readFile(file('dist/admin/index.html')), { code: 'ENOENT' });
  assert.equal(await readFile(file('editor/index.html'), 'utf8'), 'outside dist');
});

test('rejects a symlink in the remaining public tree', async (t) => {
  const { file, run } = await setup(t);
  await symlink(file('dist/index.html'), file('dist/blog/linked.html'));
  run(/Unsupported entry in public output/);
});

test('rejects a symlink as dist without changing the target directory', async (t) => {
  const { file, put, run } = await setup(t);
  await rm(file('dist'), { recursive: true });
  await put('elsewhere/admin/index.html', 'outside dist');
  await symlink(file('elsewhere'), file('dist'), 'dir');
  run(/Expected a regular directory: dist/);
  assert.equal(await readFile(file('elsewhere/admin/index.html'), 'utf8'), 'outside dist');
});

for (const name of ['dist/images/.env.local', 'dist/.git/config', 'dist/images/synthetic.pem', 'dist/node_modules/sample.js']) {
  test('rejects local-only entry ' + name, async (t) => {
    const { file, put, run } = await setup(t);
    await put(name, 'inert fixture');
    run(/Local-only entry in public output/);
    assert.equal(await readFile(file(name), 'utf8'), 'inert fixture');
  });
}

test('rejects an empty homepage', async (t) => {
  const { put, run } = await setup(t);
  await put('dist/index.html', '');
  run(/Expected a nonempty regular file: dist.index\.html/);
});

test('rejects a changed or missing notice', async (t) => {
  const { file, put, run } = await setup(t);
  await put('dist/licenses/COPYING.txt', 'Changed\n');
  run(/License notice differs: "COPYING\.txt"/);
  await rm(file('dist/licenses/COPYING.txt'));
  run(/ENOENT.*COPYING\.txt/);
});
