import { access, rm } from 'node:fs/promises';
import { constants } from 'node:fs';
import { dirname, join } from 'node:path';
import { chromium } from '@playwright/test';
import { createCmsWorkspace } from '../helpers/cms-workspace.mjs';
import { createProcessGroup } from '../helpers/cms-processes.mjs';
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
  const env = {
    ASTRO_TELEMETRY_DISABLED: '1',
    PLAYWRIGHT_BROWSERS_PATH: dirname(dirname(dirname(executable))),
  };
  await group.run('npm', ['ci', '--no-audit', '--no-fund'], env);
  await installVisualFixture(workspace);
  console.log('[blog scale] Committed source: ' + workspace.revision);
  for (const counts of scales) {
    await writeScaleFixture(workspace, counts);
    for (const path of ['dist', '.astro', 'node_modules/.astro', 'node_modules/.vite']) {
      await rm(join(workspace.directory, path), { recursive: true, force: true });
    }
    await group.run('npm', ['run', 'build'], env);
    await group.run(process.execPath, [
      join(workspace.directory, 'node_modules/@playwright/test/cli.js'),
      'test', '--config', 'playwright.performance.config.ts',
    ], { ...env, BLOG_SCALE_ARTICLES: String(counts.articles) });
  }
} finally {
  try {
    await group.cleanup();
  } finally {
    process.removeListener('SIGINT', interrupt);
    process.removeListener('SIGTERM', interrupt);
    await workspace.cleanup();
  }
}
