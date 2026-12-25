import { defineConfig, devices } from '@playwright/test';
import publicConfig from './playwright.config';

// Keep the required Chromium suite and its visual reference unchanged.
// Run the same real-output checks with pinned Gecko and WebKit on demand.
export default defineConfig({
  ...publicConfig,
  outputDir: './test-results/extended-public',
  workers: 2,
  projects: [
    {
      name: 'firefox',
      metadata: { extendedViewports: true },
      use: { ...devices['Desktop Firefox'], viewport: { width: 1440, height: 900 } },
    },
    {
      name: 'webkit',
      metadata: { extendedViewports: true },
      use: { ...devices['Desktop Safari'], viewport: { width: 1440, height: 900 } },
    },
  ],
});
