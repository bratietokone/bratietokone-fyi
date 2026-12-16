import { readFile } from 'node:fs/promises';
import { expect, test, enterEditor, saveDocument } from '../helpers/cms-browser';
import type { Locator } from '@playwright/test';

const route = '/admin/index.html#/collections/edit/projectsEn/cms-mini';
const file = 'src/content/projects/en/cms-mini.md';
const overview = '/projects/cms-mini/';
const child = overview + 'documentation/install/';
const ordinary = '/cms-test-page/';
const russian = '/ru/projects/cms-russian-mini/docs/';

test('project accent palettes persist through Tina and apply to the entire mini-site only', async ({ page, request }) => {
  test.setTimeout(180000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  const title = page.locator('input[name="title"]');
  const light = page.locator('select[name="appearance.light.preset"]');
  const dark = page.locator('select[name="appearance.dark.preset"]');
  const darkPrimary = page.locator('input[name="appearance.dark.custom.primary"]');
  const root = page.locator('html');
  const open = () => enterEditor(page, route, title);
  const group = (name: RegExp) => page.getByRole('button', { name }).and(page.locator('button:not([tabindex="-1"])'));
  async function openVariant(variant: 'Light' | 'Dark', field: Locator) {
    await open();
    await group(/^Project appearance(?:\s|$)/).click();
    await group(new RegExp('^' + variant + ' accents(?:\\s|$)')).click();
    await expect(field).toBeVisible();
  }
  async function show(path: string, lightValue: string, darkValue: string) {
    await expect.poll(async () => {
      const response = await request.get(path, { maxRedirects: 0 });
      const html = response.ok() ? await response.text() : '';
      return {
        status: response.status(),
        light: html.match(/--theme-light-primary:([^;]+);/)?.[1],
        dark: html.match(/--theme-dark-primary:([^;]+);/)?.[1],
      };
    }, { message: 'Rendered project accent tokens at ' + path }).toEqual({
      status: 200, light: lightValue, dark: darkValue,
    });
    const response = await page.goto(path, { waitUntil: 'domcontentloaded' });
    expect(response?.ok(), 'Project preview HTTP status at ' + path).toBe(true);
    await expect(page.locator('main')).toBeVisible();
    for (const [scheme, expected, background] of [
      ['light', lightValue, '#ffffff'], ['dark', darkValue, '#08090a'],
    ] as const) {
      await page.emulateMedia({ colorScheme: scheme });
      // Vite may replace the development document during an HMR reload.
      // Web-first locator assertions reacquire the current document instead
      // of evaluating against a destroyed execution context. Scope the CSS
      // assertion to the requested theme and preserve the exact token value.
      await expect(root).toHaveAttribute('data-theme', scheme);
      await expect(page.locator('html[data-theme="' + scheme + '"]'))
        .toHaveCSS('--aw-color-primary', new RegExp('^\\s*' + expected + '\\s*$'));
      await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', background);
      await expect(page).toHaveURL(new URL(path, 'http://127.0.0.1:4329').href);
    }
  }

  await test.step('Default project and ordinary pages inherit the global theme', async () => {
    await show(overview, '#0161ef', '#60a5fa');
    await show(child, '#0161ef', '#60a5fa');
  });
  await test.step('Save a light preset and an independent custom dark accent', async () => {
    await openVariant('Light', light);
    await light.selectOption('purple');
    await saveDocument(page);
    await expect.poll(() => readFile(file, 'utf8')).toContain('preset: purple');
    // Verify that the real content loader has accepted each completed save.
    await show(overview, '#7c3aed', '#60a5fa');
    await openVariant('Dark', dark);
    await dark.selectOption('custom');
    await group(/^Custom colours(?:\s|$)/).click();
    await expect(darkPrimary).toBeVisible();
    await darkPrimary.fill('#aabbcc');
    await saveDocument(page);
    await expect.poll(() => readFile(file, 'utf8')).toContain('#aabbcc');
    const saved = await readFile(file, 'utf8');
    expect(saved).toContain('title: CMS mini-site');
    expect(saved).toContain('translationKey: cms-mini');
    expect(saved).toContain('status: active');
    expect(saved).toContain('preset: purple');
    expect(saved).toContain('preset: custom');
    await show(overview, '#7c3aed', '#aabbcc');
    await openVariant('Dark', dark);
    await expect(dark).toHaveValue('custom');
    await group(/^Custom colours(?:\s|$)/).click();
    await expect(darkPrimary).toHaveValue('#aabbcc');
    await openVariant('Light', light);
    await expect(light).toHaveValue('purple');
  });
  await test.step('Verify project navigation, children and global theme isolation', async () => {
    await show(overview, '#7c3aed', '#aabbcc');
    await show(child, '#7c3aed', '#aabbcc');
    await show(ordinary, '#0161ef', '#60a5fa');
    await show(russian, '#0161ef', '#60a5fa');
  });
  await test.step('Explicit inheritance restores the global light palette without removing dark settings', async () => {
    await openVariant('Light', light);
    await light.selectOption('inherit');
    await saveDocument(page);
    await expect.poll(() => readFile(file, 'utf8')).toContain('preset: inherit');
    await show(child, '#0161ef', '#aabbcc');
    await openVariant('Light', light);
    await expect(light).toHaveValue('inherit');
  });
  expect(errors, 'Uncaught editor or page errors').toEqual([]);
});
