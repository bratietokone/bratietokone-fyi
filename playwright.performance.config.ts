import { defineConfig } from '@playwright/test';
import publicConfig from './playwright.config';

if (process.env.BLOG_SCALE_ARTICLES === undefined) {
  throw new Error('Use npm run test:performance:blog to build isolated benchmark fixtures first');
}

export default defineConfig({
  ...publicConfig,
  testDir: './tests/performance',
  testMatch: 'blog-scale.spec.ts',
  workers: 1,
  outputDir: './test-results/performance-blog',
});
