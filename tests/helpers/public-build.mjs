import { copyFile, lstat, mkdir, mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

// Mirror the current deployment's root admin exclusion without mutating dist.
async function copyTree(source, destination, atRoot = false) {
  for (const entry of await readdir(source, { withFileTypes: true })) {
    if (atRoot && entry.name === 'admin') continue;

    const from = join(source, entry.name);
    const to = join(destination, entry.name);
    const info = await lstat(from);
    if (info.isDirectory()) {
      await mkdir(to);
      await copyTree(from, to);
    } else if (info.isFile()) {
      await copyFile(from, to);
    } else {
      throw new Error('Unsupported entry in public build: ' + entry.name);
    }
  }
}

export async function preparePublicBuild(source = resolve('dist')) {
  const info = await lstat(source);
  if (!info.isDirectory()) throw new Error('Expected a regular dist directory');

  const root = await mkdtemp(join(tmpdir(), 'bratietokone-e2e-'));
  const cleanup = () => rm(root, { recursive: true, force: true });
  try {
    await copyTree(source, root, true);
    for (const name of ['index.html', 'licenses/README.txt']) {
      const file = await lstat(join(root, name));
      if (!file.isFile() || file.size === 0) {
        throw new Error('Required public build file is missing or empty: ' + name);
      }
    }
    return { root, cleanup };
  } catch (error) {
    await cleanup();
    throw error;
  }
}
