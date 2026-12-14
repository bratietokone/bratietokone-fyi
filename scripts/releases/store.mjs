import { mkdir, lstat, readFile, readdir, realpath, rename, rm, writeFile } from 'node:fs/promises';
import { join, resolve, dirname } from 'node:path';
import { randomUUID } from 'node:crypto';
import { normalizeRepository, serializeSnapshot, validateSnapshot, assertNoRemovals } from '../../src/lib/releases/snapshot.mjs';
import { fetchReleaseSnapshot } from './github.mjs';

async function regular(path, directory) {
  const info = await lstat(path);
  if (!(directory ? info.isDirectory() : info.isFile()) || await realpath(path) !== path) {
    throw new Error('Unexpected release snapshot path type: ' + path);
  }
}
async function optionalRead(path) {
  try {
    await regular(path, false);
    return await readFile(path, 'utf8');
  } catch (error) { if (error.code === 'ENOENT') return null; throw error; }
}

export async function syncRepository(root, repository, { allowRemovals = false, acquire = fetchReleaseSnapshot } = {}) {
  root = resolve(root);
  await regular(root, true);
  const name = normalizeRepository(repository);
  const [owner, repo] = name.split('/');
  const folder = join(root, owner);
  const destination = join(folder, repo + '.json');
  // Refuse existing symlinks before reading or writing.
  try { await regular(folder, true); } catch (error) { if (error.code !== 'ENOENT') throw error; }
  const original = await optionalRead(destination);
  const previous = original === null ? undefined : validateSnapshot(JSON.parse(original), name);
  const next = validateSnapshot(await acquire(name), name);
  if (previous && !allowRemovals) assertNoRemovals(previous, next);
  if (!previous && next.releases.length === 0) return { changed: false, repository: name, releases: 0 };
  const output = serializeSnapshot(next);
  if (previous && serializeSnapshot(previous) === output) {
    return { changed: false, repository: name, releases: next.releases.length };
  }
  await mkdir(folder, { recursive: true });
  await regular(folder, true);
  const temp = join(folder, '.' + repo + '.' + randomUUID() + '.tmp');
  try {
    await writeFile(temp, output, { flag: 'wx' });
    if (await optionalRead(destination) !== original) throw new Error('Snapshot changed concurrently; rerun manually');
    await rename(temp, destination);
  } finally { await rm(temp, { force: true }); }
  return { changed: true, repository: name, releases: next.releases.length };
}

// Offline CI validates every committed snapshot. No API requests.
export async function checkSnapshots(root) {
  root = resolve(root);
  await regular(root, true);
  let count = 0;
  for (const entry of await readdir(root, { withFileTypes: true })) {
    if (entry.name === '.gitkeep' && entry.isFile()) continue;
    const folder = join(root, entry.name);
    await regular(folder, true);
    for (const file of await readdir(folder, { withFileTypes: true })) {
      if (!file.name.endsWith('.json')) throw new Error('Unexpected snapshot filename: ' + file.name);
      const path = join(folder, file.name);
      const name = entry.name + '/' + file.name.slice(0, -5);
      if (name !== normalizeRepository(name)) throw new Error('Non-canonical repository path: ' + name);
      const bytes = await optionalRead(path);
      if (bytes === null) throw new Error('Missing snapshot: ' + name);
      const normalized = validateSnapshot(JSON.parse(bytes), name);
      if (bytes !== serializeSnapshot(normalized)) throw new Error('Non-canonical snapshot: ' + name);
      count++;
    }
  }
  return count;
}
