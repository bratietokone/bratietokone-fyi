import { access, readFile, rm } from 'node:fs/promises';
import { constants } from 'node:fs';
import { availableParallelism, cpus, platform, release, arch } from 'node:os';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { commitWorkspaceBaseline, createCmsWorkspace, installCmsFixture } from '../helpers/cms-workspace.mjs';
import { createProcessGroup, startCmsServers } from '../helpers/cms-processes.mjs';
import { installVisualFixture } from '../helpers/visual-fixture.mjs';
import { scales, writeScaleFixture } from './scale-fixture.mjs';

const executable = chromium.executablePath();
await access(executable, constants.X_OK);
const workspace = await createCmsWorkspace();
const group = createProcessGroup(workspace);
const interrupt = () => group.interrupt();
process.on('SIGINT', interrupt);
process.on('SIGTERM', interrupt);
try {
  const env = { ASTRO_TELEMETRY_DISABLED: '1' };
  const dir = workspace.directory;
  const report = join(dir, 'tina-scale-sample.json');
  await group.run('npm', ['ci', '--no-audit', '--no-fund'], env);
  await group.run('npm', ['run', 'ensure:astrowind'], env);
  await group.run('npm', ['run', 'favicons:generate'], env);
  await installVisualFixture(workspace);
  await installCmsFixture(workspace);
  const rows = [];
  for (const counts of scales) {
    await writeScaleFixture(workspace, counts);
    await rm(report, { force: true });
    for (const path of ['tina/__generated__', 'public/admin/index.html', 'public/admin/assets', '.astro', 'node_modules/.astro', 'node_modules/.vite']) {
      await rm(join(dir, path), { recursive: true, force: true });
    }
    commitWorkspaceBaseline(workspace);
    const startup = {};
    const stop = await startCmsServers(workspace, group, {
      onReady: (phase, ms) => { startup[phase] = +ms.toFixed(1); },
    });
    try {
      await group.run(process.execPath, [
        join(dir, 'node_modules/@playwright/test/cli.js'),
        'test', '--config', 'playwright.tina-performance.config.ts',
      ], { ...env, CMS_BROWSER_EXECUTABLE: executable, TINA_SCALE_ARTICLES: String(counts.articles) });
      const row = { ...counts, ...startup, ...JSON.parse(await readFile(report, 'utf8')) };
      rows.push(row);
      console.log('[tina scale] ' + JSON.stringify(row));
    } finally {
      await stop();
    }
  }
  console.log(JSON.stringify({
    node: process.version, revision: workspace.revision,
    os: platform() + ' ' + release() + ' ' + arch(),
    cpu: cpus()[0]?.model, availableParallelism: availableParallelism(), rows,
  }, null, 2));
} finally {
  try {
    await group.cleanup();
  } finally {
    process.removeListener('SIGINT', interrupt);
    process.removeListener('SIGTERM', interrupt);
    await workspace.cleanup();
  }
}
