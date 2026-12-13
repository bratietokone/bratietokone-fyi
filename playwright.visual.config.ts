import { defineConfig } from '@playwright/test';
import publicConfig from './playwright.config';

const capture = process.env.VISUAL_CAPTURE === '1';

export default defineConfig(publicConfig, {
  testDir: './tests/visual',
  outputDir: './test-results/visual-run',
  // Never create a missing approved baseline during a normal comparison.
  updateSnapshots: 'none',
  snapshotPathTemplate: capture
    ? '{testDir}/../../test-results/visual-candidates/{arg}{ext}'
    : '{testDir}/../visual-baselines/{arg}{ext}',
  workers: 1,
  reporter: [
    ['list'],
    ['html', { outputFolder: './test-results/visual-report', open: 'never' }],
  ],
  expect: {
    timeout: 15000,
    toHaveScreenshot: {
      animations: 'disabled',
      caret: 'hide',
      scale: 'css',
      // Ignore only small per-pixel antialiasing differences. No allowance
      // for pixels that exceed this color-distance threshold.
      threshold: 0.1,
      maxDiffPixels: 0,
    },
  },
  use: {
    deviceScaleFactor: 1,
  },
});
