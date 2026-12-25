import { access } from 'node:fs/promises';
import { constants } from 'node:fs';
import { dirname } from 'node:path';
import { chromium, firefox, webkit } from '@playwright/test';
import { createCmsWorkspace, repositoryRoot } from '../helpers/cms-workspace.mjs';
import { createProcessGroup } from '../helpers/cms-processes.mjs';
import { buildReferenceFixture, clearVisualOutputs, runVisualFixture } from '../helpers/visual-fixture.mjs';

const capture = process.argv.includes('--capture');
const extended = process.argv.includes('--extended');
if (extended && capture) throw new Error('Extended checks do not capture screenshots');
const browserExecutable = (extended ? firefox : chromium).executablePath();
await access(browserExecutable, constants.X_OK);
if (extended) await access(webkit.executablePath(), constants.X_OK);
else await clearVisualOutputs(repositoryRoot);
const workspace = await createCmsWorkspace();
const group = createProcessGroup(workspace);
const interrupt = () => group.interrupt();
process.on('SIGINT', interrupt);
process.on('SIGTERM', interrupt);
try {
  await group.run('npm', ['ci', '--no-audit', '--no-fund'], { ASTRO_TELEMETRY_DISABLED: '1' });
  if (extended) {
    const env = {
      ASTRO_TELEMETRY_DISABLED: '1',
      PLAYWRIGHT_BROWSERS_PATH: dirname(dirname(dirname(browserExecutable))),
    };
    await buildReferenceFixture(workspace, group, env);
    await group.run('npx', ['--no-install', 'playwright', 'test', '--config', 'playwright.extended-reference.config.ts'], env);
  } else {
    await runVisualFixture(workspace, group, { browserExecutable, reportRoot: repositoryRoot, capture });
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
