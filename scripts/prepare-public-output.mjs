import { lstat, readFile, readdir, rm } from 'node:fs/promises';
import { join } from 'node:path';

const dist = 'dist';
const notices = 'public/licenses';
const admin = join(dist, 'admin');

async function requireDirectory(path) {
  if (!(await lstat(path)).isDirectory()) throw new Error('Expected a regular directory: ' + path);
}

async function requireNonemptyFile(path) {
  const stat = await lstat(path);
  if (!stat.isFile() || stat.size === 0) throw new Error('Expected a nonempty regular file: ' + path);
}

// Do not allow these local/build-only entries in a publishable tree. This
// is a filename check, not a general secret scan or a review of archive members.
const localName = /^(?:\.env(?:$|[.-])|\.git$|\.ssh$|\.local$|\.astro$|node_modules$|tina-lock\.json$|(?:id_rsa|id_ed25519)(?:\.pub)?$|known_hosts$|authorized_keys$)|\.(?:pem|key|p12|pfx|kdbx)$/i;

async function verifyTree(directory) {
  for (const name of await readdir(directory)) {
    const path = join(directory, name);
    if (localName.test(name)) throw new Error('Local-only entry in public output: ' + JSON.stringify(path));
    const stat = await lstat(path);
    if (stat.isDirectory()) await verifyTree(path);
    else if (!stat.isFile()) throw new Error('Unsupported entry in public output: ' + JSON.stringify(path));
  }
}

try {
  await requireDirectory(dist);
  // Remove only the generated root editor. rm does not follow a symlink.
  await rm(admin, { recursive: true, force: true });
  const remainingAdmin = await lstat(admin).catch((error) => {
    if (error.code === 'ENOENT') return null;
    throw error;
  });
  if (remainingAdmin) throw new Error('Root admin remains in public output');
  await verifyTree(dist);
  await requireNonemptyFile(join(dist, 'index.html'));
  await requireNonemptyFile(join(dist, 'licenses', 'README.txt'));
  for (const name of (await readdir(notices)).filter((name) => name.endsWith('.txt'))) {
    const source = await readFile(join(notices, name));
    const output = await readFile(join(dist, 'licenses', name));
    if (!source.equals(output)) throw new Error('License notice differs: ' + JSON.stringify(name));
  }
  console.log('[public-output] Verified static output, excluded local admin, preserved license notices');
} catch (error) {
  console.error('[public-output] ' + error.message);
  process.exitCode = 1;
}
