import { access, cp, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const upstream = JSON.parse(await readFile(resolve('src/config/astrowind-upstream.json'), 'utf8'));
const { repository: REPO, commit: PIN } = upstream;
const target = resolve('vendor/astrowind');
const pinFile = join(target, '.pin');
const sentinel = join(target, 'src/components/widgets/Hero.astro');
const force = process.argv.includes('--force');

async function snapshotReady() {
  try {
    const pin = (await readFile(pinFile, 'utf8')).trim();
    await access(sentinel);
    return pin === PIN;
  } catch {
    return false;
  }
}

if (!force && await snapshotReady()) process.exit(0);

console.log(`[astrowind] syncing ${REPO}@${PIN.slice(0, 12)}…`);
const temp = await mkdtemp(join(tmpdir(), 'bratietokone-astrowind-'));
const archive = join(temp, 'astrowind.tar.gz');
const extracted = join(temp, 'extract');
await mkdir(extracted, { recursive: true });

try {
  const response = await fetch(`https://codeload.github.com/${REPO}/tar.gz/${PIN}`);
  if (!response.ok) throw new Error(`download failed: ${response.status} ${response.statusText}`);
  await writeFile(archive, Buffer.from(await response.arrayBuffer()));
  const tar = spawnSync('tar', ['-xzf', archive, '-C', extracted], { stdio: 'inherit' });
  if (tar.status !== 0) throw new Error('tar extraction failed');
  const [rootName] = await readdir(extracted);
  const root = join(extracted, rootName);
  await rm(target, { recursive: true, force: true });
  await mkdir(target, { recursive: true });
  await cp(join(root, 'src', 'components'), join(target, 'src', 'components'), { recursive: true });
  await cp(join(root, 'src', 'utils'), join(target, 'src', 'utils'), { recursive: true });
  await cp(join(root, 'src', 'types.d.ts'), join(target, 'src', 'types.d.ts'));
  await cp(join(root, 'LICENSE.md'), join(target, 'LICENSE.md'));
  await writeFile(pinFile, `${PIN}\n`);
  console.log('[astrowind] vendor snapshot ready');
} finally {
  await rm(temp, { recursive: true, force: true });
}
