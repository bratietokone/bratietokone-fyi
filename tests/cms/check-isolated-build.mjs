import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { createCmsWorkspace, installCmsFixture, commitWorkspaceBaseline,
  fixturePath, repositoryRoot } from '../helpers/cms-workspace.mjs';

// This stage validates an actual isolated Tina/Astro build, not a running
// editor. Later browser tests can reuse the workspace and process lifecycle.
const originalFixture = join(repositoryRoot, fixturePath);
await assert.rejects(stat(originalFixture), { code: 'ENOENT' });
const workspace = await createCmsWorkspace();
let active;
let interrupted = false;
function interrupt() {
  interrupted = true;
  if (active?.pid) {
    try { process.kill(-active.pid, 'SIGTERM'); }
    catch (error) { if (error.code !== 'ESRCH') throw error; }
  }
}
process.on('SIGINT', interrupt);
process.on('SIGTERM', interrupt);

function npm(args) {
  if (interrupted) throw new Error('Isolated CMS check interrupted');
  return new Promise((resolve, reject) => {
    const child = spawn('npm', args, {
      cwd: workspace.directory, env: workspace.env,
      detached: true, stdio: 'inherit',
    });
    active = child;
    child.once('error', reject);
    child.once('close', (code, signal) => {
      active = undefined;
      if (code === 0 && !interrupted) resolve();
      else reject(new Error('Isolated command failed: npm ' + args.join(' ') +
        ' (' + (signal ?? code) + ')'));
    });
  });
}

try {
  const originalHome = await readFile(join(repositoryRoot, 'src/content/pages/en/home.md'));
  console.log('[cms] Exported committed revision ' + workspace.revision);
  await installCmsFixture(workspace);
  commitWorkspaceBaseline(workspace);
  await npm(['ci', '--no-audit', '--no-fund']);
  await npm(['run', 'tina:check']);
  assert.ok((await stat(join(workspace.directory, 'public/admin/index.html'))).size > 0);
  await npm(['run', 'build']);
  const html = await readFile(join(workspace.directory, 'dist/cms-test-page/index.html'), 'utf8');
  assert.match(html, /CMS fixture baseline heading/);
  assert.match(html, /CMS fixture content/);
  assert.deepEqual(await readFile(join(repositoryRoot, 'src/content/pages/en/home.md')), originalHome);
  await assert.rejects(stat(originalFixture), { code: 'ENOENT' });
  console.log('[cms] Isolated Tina build and synthetic page rendering verified');
} finally {
  process.removeListener('SIGINT', interrupt);
  process.removeListener('SIGTERM', interrupt);
  await workspace.cleanup();
  console.log('[cms] Disposable workspace removed');
}
