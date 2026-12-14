import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtemp, readFile, rm, stat, writeFile, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { normalizeRepository, normalizeGithubReleases, validateSnapshot, latestRelease, serializeSnapshot } from '../../src/lib/releases/snapshot.mjs';
import { fetchReleaseSnapshot } from '../../scripts/releases/github.mjs';
import { syncRepository, checkSnapshots } from '../../scripts/releases/store.mjs';

const repository = 'example/tool';
const base = 'https://github.com/' + repository;
const asset = (id = 10, tag = 'v1', fields = {}) => ({
  id, name: 'tool.zip', size: 1024, state: 'uploaded',
  browser_download_url: base + '/releases/download/' + tag + '/tool.zip',
  download_count: 21, uploader: { login: 'ignored' }, ...fields,
});
const release = (id = 1, tag = 'v1', fields = {}) => ({
  id, tag_name: tag, name: tag, draft: false, prerelease: false,
  published_at: '2024-01-01T00:00:00Z', body: 'Notes <script>not executable</script>',
  html_url: base + '/releases/tag/' + tag, assets: [asset(id + 10, tag)],
  author: { login: 'ignored' }, target_commitish: 'ignored', ...fields,
});
const snapshot = (...items) => normalizeGithubReleases(repository, items);
const json = (body, options = {}) => new Response(JSON.stringify(body), { status: 200, ...options });

test('normalizes published releases, separates prereleases, ignores drafts and mutable counters', () => {
  const stable = release();
  const preview = release(2, 'v2-beta', { prerelease: true, published_at: '2024-02-01T00:00:00Z', assets: [] });
  const result = snapshot(stable, preview, { draft: true });
  assert.equal(result.repository, repository);
  assert.deepEqual(result.releases.map(r => r.tag), ['v2-beta', 'v1']);
  assert.equal(latestRelease(result).tag, 'v1');
  assert.equal(latestRelease(result, true).tag, 'v2-beta');
  assert.equal(latestRelease(snapshot(preview)), undefined);
  assert.equal(result.releases[1].notes, stable.body);
  assert.equal(result.releases[0].assets.length, 0);
  assert.doesNotMatch(serializeSnapshot(result), /download_count|uploader|author|target_commitish/);
  assert.equal(serializeSnapshot(result), serializeSnapshot(snapshot(preview, {
    ...stable, assets: [{ ...stable.assets[0], download_count: 99 }],
  })));
  assert.equal(snapshot(release(3, 'v3', { assets: [asset(42, 'v3', { state: 'new' })] })).releases[0].assets.length, 0);
});
test('rejects malformed, duplicate or unsafe records and mismatched repositories', () => {
  for (const name of ['../other', 'owner/..', 'https://github.com/owner/tool', 'owner/tool/other', 'owner/.']) {
    assert.throws(() => normalizeRepository(name));
  }
  assert.equal(normalizeRepository('Example/Tool'), repository);
  for (const url of ['javascript:alert(1)', 'https://github.com.evil.invalid/example/tool/releases/tag/v1',
    'https://github.com/other/tool/releases/tag/v1', base + '/releases/tag/v1?x=y',
    'https://user@github.com/example/tool/releases/tag/v1']) {
    assert.throws(() => snapshot(release(1, 'v1', { html_url: url })));
  }
  assert.throws(() => snapshot(release(1, 'v1', { published_at: null })));
  assert.throws(() => snapshot(release(1, 'v1', { published_at: '2024-02-30T00:00:00Z' })));
  assert.throws(() => snapshot(release(1, 'v1'), release(1, 'v2')), /duplicate release ID/);
  assert.throws(() => snapshot(release(1, 'v1'), release(2, 'v1')), /duplicate release tag/);
  assert.throws(() => snapshot(release(1, 'v1', { assets: [asset(), asset()] })), /duplicate asset/);
  assert.throws(() => snapshot(release(1, 'v1', { assets: [asset(10, 'v1', { browser_download_url: 'https://example.invalid/tool.zip' })] })));
  assert.throws(() => validateSnapshot(snapshot(release()), 'other/tool'), /repository mismatch/);
});
test('fetches paginated releases and assets without credentials or redirects', async () => {
  const requests = [];
  const endpoint = 'https://api.github.com/repos/example/tool/releases';
  const result = await fetchReleaseSnapshot(repository, { fetcher: async (url, options) => {
    requests.push(url);
    assert.equal(options.redirect, 'error');
    assert.equal(options.headers.Authorization, undefined);
    const target = new URL(url);
    if (target.pathname.endsWith('/releases')) {
      return target.searchParams.get('page') === '1' ? json([release(1, 'v1'), { draft: true }], {
        headers: { link: '<https://api.github.com/repositories/123/releases?per_page=100&page=2>; rel="next"' },
      }) : json([release(2, 'v2', { assets: [], published_at: '2024-02-01T00:00:00Z' })]);
    }
    if (target.pathname.endsWith('/1/assets')) {
      return target.searchParams.get('page') === '1' ? json([asset(11, 'v1')], {
        headers: { link: '<' + endpoint + '/1/assets?per_page=100&page=2>; rel="next"' },
      }) : json([asset(12, 'v1', { name: 'tool.tar.gz', browser_download_url: base + '/releases/download/v1/tool.tar.gz' })]);
    }
    assert.ok(target.pathname.endsWith('/2/assets'));
    return json([]);
  } });
  assert.equal(requests.length, 5);
  assert.deepEqual(result.releases.map(item => item.tag), ['v2', 'v1']);
  assert.equal(result.releases[1].assets.length, 2);
});
test('fails closed on rate limits, malformed lists, network errors and malicious pagination', async () => {
  for (const fetcher of [
    async () => json({}, { status: 429 }),
    async () => json({ message: 'not an array' }),
    async () => { throw new Error('network unavailable'); },
    async () => json([], { headers: { link: '<https://evil.invalid/releases?per_page=100&page=2>; rel="next"' } }),
  ]) await assert.rejects(fetchReleaseSnapshot(repository, { fetcher }));
});
test('snapshot storage is deterministic and keeps last-known-good bytes on errors or removals', async t => {
  const root = await mkdtemp(join(tmpdir(), 'release-snapshot-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const initial = snapshot(release());
  const path = join(root, 'example/tool.json');
  assert.equal((await syncRepository(root, repository, { acquire: async () => snapshot() })).changed, false);
  await assert.rejects(stat(path), { code: 'ENOENT' });
  assert.equal((await syncRepository(root, repository, { acquire: async () => initial })).changed, true);
  const original = await readFile(path, 'utf8');
  const initialMtime = (await stat(path)).mtimeMs;
  assert.equal((await syncRepository(root, 'EXAMPLE/Tool', { acquire: async () => initial })).changed, false);
  assert.equal((await stat(path)).mtimeMs, initialMtime);
  for (const acquire of [
    async () => { throw new Error('API unavailable'); },
    async () => ({}),
    async () => snapshot(),
    async () => snapshot(release(1, 'v1', { assets: [] })),
  ]) {
    await assert.rejects(syncRepository(root, repository, { acquire }));
    assert.equal(await readFile(path, 'utf8'), original);
  }
  assert.equal(await checkSnapshots(root), 1);
  assert.deepEqual(await readdir(join(root, 'example')), ['tool.json']);
  assert.equal((await syncRepository(root, repository, { acquire: async () => snapshot(), allowRemovals: true })).changed, true);
  assert.deepEqual(JSON.parse(await readFile(path, 'utf8')).releases, []);
  await writeFile(path, '{}');
  await assert.rejects(checkSnapshots(root));
  await assert.rejects(syncRepository(root, repository, { acquire: async () => initial }));
  assert.equal(await readFile(path, 'utf8'), '{}');
});
