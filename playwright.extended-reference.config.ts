import { defineConfig } from '@playwright/test';
import extendedConfig from './playwright.extended.config';
import referenceConfig from './playwright.reference.config';

export default defineConfig({
  ...extendedConfig,
  testDir: referenceConfig.testDir,
  outputDir: './test-results/extended-reference',
});
