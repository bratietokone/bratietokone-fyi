import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtemp, mkdir, writeFile, rm, symlink } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { isAttachmentPath } from '../../src/lib/attachment-path.mjs';
import { resolveAttachments, checkAttachmentTree } from '../../src/lib/attachment-files.mjs';

test('literal public download paths reject unsafe names and unsupported types', () => {
  for (const value of ['/downloads/demo/config.toml', '/downloads/example.TXT', '/downloads/data/archive.tar.gz']) {
    assert.equal(isAttachmentPath(value), true, value);
  }
  for (const value of [null, '', '/downloads/', '/downloads/.env', '/downloads/.hidden/test.txt',
    '/downloads/../test.txt', '/downloads/a//test.txt', '/downloads/a..b.txt', '/downloads/a%2fb.txt',
    '/downloads/test.txt?x=1', '/downloads/test.txt#x', '/downloads/a b.txt', '/downloads/a\\b.txt',
    '/downloads/script.html', '/downloads/logo.svg', '/downloads/script.js', '/downloads/app.exe',
    '//downloads/test.txt', 'https://example.invalid/downloads/test.txt', '/images/test.txt']) {
    assert.equal(isAttachmentPath(value), false, String(value));
  }
});
async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), 'publication-downloads-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, 'public/downloads/demo'), { recursive: true });
  await writeFile(join(root, 'public/downloads/.gitkeep'), '');
  await writeFile(join(root, 'public/downloads/demo/example.txt'), 'hello\n');
  await writeFile(join(root, 'public/downloads/config.toml'), 'enabled = true\n');
  return root;
}
test('resolve local files in editor order with actual byte size and label fallback', async t => {
  const root = await fixture(t);
  const a = '/downloads/demo/example.txt';
  const b = '/downloads/config.toml';
  assert.deepEqual(await resolveAttachments(root, [{ path: b, label: ' Configuration ', description: ' Example ' }, { path: a }]), [
    { href: b, name: 'config.toml', label: 'Configuration', description: 'Example', size: 15 },
    { href: a, name: 'example.txt', label: 'example.txt', description: '', size: 6 },
  ]);
  assert.equal(await checkAttachmentTree(root), 2);
  assert.deepEqual(await resolveAttachments(root, []), []);
  await assert.rejects(resolveAttachments(root, [{ path: a }, { path: a }]), /duplicate/);
  await assert.rejects(resolveAttachments(root, [{ path: '/downloads/missing.txt' }]), { code: 'ENOENT' });
});
test('all public files are checked, including unreferenced files and symlinks', async t => {
  const root = await fixture(t);
  const dir = join(root, 'public/downloads');
  await writeFile(join(dir, 'unreferenced.html'), 'not allowed');
  await assert.rejects(checkAttachmentTree(root), /Invalid public attachment/);
  await rm(join(dir, 'unreferenced.html'));
  await symlink(join(dir, 'config.toml'), join(dir, 'linked.txt'));
  await assert.rejects(resolveAttachments(root, [{ path: '/downloads/linked.txt' }]), /Unexpected attachment path type/);
  await assert.rejects(checkAttachmentTree(root), /Unexpected attachment path type/);
  await rm(join(dir, 'linked.txt'));
  await symlink(join(dir, 'demo'), join(dir, 'redirected'));
  await assert.rejects(resolveAttachments(root, [{ path: '/downloads/redirected/example.txt' }]), /Unexpected attachment path type/);
  await assert.rejects(checkAttachmentTree(root));
});
