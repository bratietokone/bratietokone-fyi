import { access } from 'node:fs/promises';
import { constants } from 'node:fs';
import { chromium } from '@playwright/test';
import { createCmsWorkspace, repositoryRoot } from '../helpers/cms-workspace.mjs';
import { createProcessGroup } from '../helpers/cms-processes.mjs';
import { clearVisualOutputs, runVisualFixture } from '../helpers/visual-fixture.mjs';

const capture = process.argv.includes('--capture');
const browserExecutable = chromium.executablePath();
await access(browserExecutable, constants.X_OK);
await clearVisualOutputs(repositoryRoot);
const workspace = await createCmsWorkspace();
const group = createProcessGroup(workspace);
const interrupt = () => group.interrupt();
process.on('SIGINT', interrupt);
process.on('SIGTERM', interrupt);
try {
  await group.run('npm', ['ci', '--no-audit', '--no-fund'], { ASTRO_TELEMETRY_DISABLED: '1' });
  await runVisualFixture(workspace, group, { browserExecutable, reportRoot: repositoryRoot, capture });
} finally {
  try {
    await group.cleanup();
  } finally {
    process.removeListener('SIGINT', interrupt);
    process.removeListener('SIGTERM', interrupt);
    await workspace.cleanup();
  }
}
