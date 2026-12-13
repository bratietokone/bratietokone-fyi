import { defineConfig, devices } from '@playwright/test';

const executablePath = process.env.CMS_BROWSER_EXECUTABLE;
if (!executablePath) throw new Error('Use npm run test:cms:editor to prepare the isolated workspace');

export default defineConfig({
  testDir: './tests/cms',
  testMatch: '**/*.spec.ts',
  outputDir: './test-results/cms',
  workers: 1,
  fullyParallel: false,
  forbidOnly: true,
  retries: 0,
  timeout: 90000,
  expect: { timeout: 30000 },
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:4329',
    locale: 'en-US',
    timezoneId: 'UTC',
    colorScheme: 'light',
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
    launchOptions: { executablePath },
  },
  projects: [{
    name: 'cms-chromium',
    use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
  }],
});
