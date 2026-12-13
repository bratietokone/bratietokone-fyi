import { defineConfig } from '@playwright/test';
import { readFileSync } from 'node:fs';
import publicConfig from './playwright.config';

const marker = JSON.parse(readFileSync(new URL('./dist/.visual-fixture.json', import.meta.url), 'utf8'));
if (marker.kind !== 'fixed-visual-fixture' || !/^[0-9a-f]{40}$/.test(marker.sourceCommit)) {
  throw new Error('Reference functional checks require the isolated fixture build');
}
export default defineConfig(publicConfig, {
  testDir: './tests/e2e',
  outputDir: './test-results/reference-functional',
});
