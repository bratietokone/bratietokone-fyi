import { defineConfig } from '@playwright/test';
import editorConfig from './playwright.cms.config';

if (process.env.TINA_SCALE_ARTICLES === undefined) {
  throw new Error('Use npm run test:performance:tina to prepare the isolated workspace');
}

export default defineConfig({
  ...editorConfig,
  testDir: './tests/performance',
  testMatch: 'tina-scale.spec.ts',
  outputDir: './test-results/performance-tina',
});
