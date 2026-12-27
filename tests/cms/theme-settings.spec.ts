import { readFile } from 'node:fs/promises';
import { expect, test, enterEditor, saveDocument } from '../helpers/cms-browser';
import type { Locator, Request, Route } from '@playwright/test';

const route = '/admin/index.html#/collections/edit/themeSettings/theme';
const file = 'src/config/theme/theme.json';
const site = '/cms-test-page/';
type Scheme = 'light' | 'dark';

test('global theme mode, visitor precedence and palette persist through Tina', async ({ page, request }) => {
  test.setTimeout(240000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const mode = page.locator('select[name="mode"]');
  const visitor = page.locator('input[name="allowVisitorSwitcher"]');
  const root = page.locator('html');
  const toggle = page.getByRole('banner').getByRole('button', { name: 'Toggle light and dark theme' });

  const openSettings = () => enterEditor(page, route, mode);
  async function openObject(label: string, field: Locator) {
    if (!(await field.isVisible())) {
      // Tina 3.14.0 GroupField renders the label and optional description
      // inside the same button. Match the accessible name's label prefix,
      // not the entire text, and exclude the nested panel's close button.
      const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const group = page.getByRole('button', { name: new RegExp('^' + escaped + '(?:\\s|$)') })
        .and(page.locator('button:not([tabindex="-1"])'));
      await expect(group).toBeVisible({ timeout: 15000 });
      await group.click({ timeout: 15000 });
    }
    await expect(field).toBeVisible();
  }
  async function expectSaved(expectedMode: string, allowed: boolean) {
    await expect.poll(async () => {
      const data = JSON.parse(await readFile(file, 'utf8'));
      return [data.mode, data.allowVisitorSwitcher];
    }).toEqual([expectedMode, allowed]);
    await openSettings();
    await expect(mode).toHaveValue(expectedMode);
    if (allowed) await expect(visitor).toBeChecked();
    else await expect(visitor).not.toBeChecked();
  }
  async function saveMode(value: 'light' | 'dark' | 'system', allowed: boolean) {
    await openSettings();
    await mode.selectOption(value);
    await visitor.setChecked(allowed);
    await saveDocument(page);
    await expectSaved(value, allowed);
  }
  async function showSite(expectedMode: string, allowed: boolean, palette: string[] = []) {
    // Wait for the dev server to invalidate its imported JSON. Check the
    // values emitted by Astro's inline define:vars script before navigation.
    await expect.poll(async () => {
      const response = await request.get(site, { maxRedirects: 0 });
      if (!response.ok()) return false;
      const html = await response.text();
      return new RegExp('\\bdefaultTheme\\s*=\\s*["\\x27]' + expectedMode + '["\\x27]').test(html) &&
        new RegExp('\\ballowVisitorSwitcher\\s*=\\s*' + allowed + '\\b').test(html) &&
        palette.every((variable) => html.includes(variable));
    }).toBe(true);
    await page.goto(site);
    await expect(page.locator('main')).toBeVisible();
    if (allowed) await expect(toggle).toBeVisible();
    else await expect(page.locator('#header aw-theme-toggle')).toHaveCount(0);
  }
  async function expectTheme(scheme: Scheme, background: string, primary: string) {
    await expect(root).toHaveAttribute('data-theme', scheme);
    await expect(root).toHaveCSS('color-scheme', scheme);
    if (scheme === 'dark') await expect(root).toHaveClass(/(?:^|\s)dark(?:\s|$)/);
    else await expect(root).not.toHaveClass(/(?:^|\s)dark(?:\s|$)/);
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', background);
    await expect.poll(() => root.evaluate((el) => getComputedStyle(el).getPropertyValue('--aw-color-primary').trim())).toBe(primary);
    const rgb = 'rgb(' + background.slice(1).match(/../g)!.map((part) => parseInt(part, 16)).join(', ') + ')';
    await expect(page.locator('body')).toHaveCSS('background-color', rgb);
  }
  async function clickToggle() {
    await page.evaluate(() => customElements.whenDefined('aw-theme-toggle').then(() => undefined));
    await expect(toggle).toHaveCount(1);
    await toggle.click();
  }

  await test.step('System follows OS and fixed Light ignores the OS', async () => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await showSite('system', true);
    await expectTheme('dark', '#08090a', '#60a5fa');
    await page.emulateMedia({ colorScheme: 'light' });
    await expectTheme('light', '#ffffff', '#0161ef');
    await saveMode('light', true);
    await page.emulateMedia({ colorScheme: 'dark' });
    await showSite('light', true);
    await expectTheme('light', '#ffffff', '#0161ef');
    await page.emulateMedia({ colorScheme: 'light' });
    await expectTheme('light', '#ffffff', '#0161ef');
  });

  await test.step('Fixed Dark ignores OS but a permitted visitor override wins', async () => {
    await saveMode('dark', true);
    await showSite('dark', true);
    await expectTheme('dark', '#08090a', '#60a5fa');
    await clickToggle();
    await expectTheme('light', '#ffffff', '#0161ef');
    expect(await page.evaluate(() => localStorage.getItem('theme'))).toBe('light');
    await page.reload();
    await expectTheme('light', '#ffffff', '#0161ef');
    await page.emulateMedia({ colorScheme: 'dark' });
    await expectTheme('light', '#ffffff', '#0161ef');
  });

  await test.step('Disabling switcher ignores stored preference, including in System mode', async () => {
    await saveMode('dark', false);
    await showSite('dark', false);
    await expectTheme('dark', '#08090a', '#60a5fa');
    expect(await page.evaluate(() => localStorage.getItem('theme'))).toBe('light');
    await saveMode('system', false);
    await showSite('system', false);
    await expectTheme('dark', '#08090a', '#60a5fa');
    await page.emulateMedia({ colorScheme: 'light' });
    await expectTheme('light', '#ffffff', '#0161ef');
    await page.emulateMedia({ colorScheme: 'dark' });
    await expectTheme('dark', '#08090a', '#60a5fa');
  });

  await test.step('Save a light accent preset and custom dark palette', async () => {
    const lightPreset = page.locator('select[name="light.accent.preset"]');
    const darkPreset = page.locator('select[name="dark.accent.preset"]');
    const darkPrimary = page.locator('input[name="dark.accent.custom.primary"]');
    const darkBackground = page.locator('input[name="dark.background"]');

    await openSettings();
    await openObject('Light theme', page.locator('input[name="light.background"]'));
    await openObject('Accent colours', lightPreset);
    await lightPreset.selectOption('green');
    await saveDocument(page);
    await expect.poll(async () => JSON.parse(await readFile(file, 'utf8')).light.accent.preset).toBe('green');

    await openSettings();
    await openObject('Dark theme', darkBackground);
    await darkBackground.fill('#182331');
    await openObject('Accent colours', darkPreset);
    await darkPreset.selectOption('custom');
    await openObject('Custom accent colours (used when Accent palette = Custom)', darkPrimary);
    await darkPrimary.fill('#7ab8ee');
    await saveDocument(page);
    await expect.poll(async () => {
      const data = JSON.parse(await readFile(file, 'utf8'));
      return [data.dark.accent.preset, data.dark.accent.custom.primary, data.dark.background];
    }).toEqual(['custom', '#7ab8ee', '#182331']);

    await openSettings();
    await openObject('Dark theme', darkBackground);
    await expect(darkBackground).toHaveValue('#182331');
    await openObject('Accent colours', darkPreset);
    await expect(darkPreset).toHaveValue('custom');
    await openObject('Custom accent colours (used when Accent palette = Custom)', darkPrimary);
    await expect(darkPrimary).toHaveValue('#7ab8ee');
    await openSettings();
    await openObject('Light theme', page.locator('input[name="light.background"]'));
    await openObject('Accent colours', lightPreset);
    await expect(lightPreset).toHaveValue('green');

    await showSite('system', false, [
      '--theme-light-primary:#16a34a;',
      '--theme-dark-primary:#7ab8ee;',
      '--theme-dark-background:#182331;',
    ]);
    await expectTheme('dark', '#182331', '#7ab8ee');
    await page.emulateMedia({ colorScheme: 'light' });
    await expectTheme('light', '#ffffff', '#16a34a');
    await saveMode('dark', false);
    await showSite('dark', false);
    await expectTheme('dark', '#182331', '#7ab8ee');
  });

  expect(errors, 'Uncaught editor or page errors').toEqual([]);
});

test('keep the saved theme when its confirmation is lost', async ({ page }) => {
  const mode = page.locator('select[name="mode"]');
  const save = page.getByRole('button', { name: 'Save', exact: true });
  const graphQL = (url: URL) => url.pathname === '/graphql';
  function isThemeSave(request: Request) {
    const url = new URL(request.url());
    if (!['localhost', '127.0.0.1'].includes(url.hostname) || url.port !== '4401' ||
        !graphQL(url) || request.method() !== 'POST') return false;
    const body = request.postDataJSON();
    return /\bmutation\b[\s\S]*\bupdateDocument\b/.test(body?.query ?? '') &&
      body?.variables?.collection === 'themeSettings' && body?.variables?.relativePath === 'theme.json';
  }
  let sent = 0;
  let accepted = false;
  async function dropReply(route: Route) {
    if (!isThemeSave(route.request())) return route.fallback();
    sent += 1;
    try {
      const response = await route.fetch({ maxRedirects: 0, maxRetries: 0, timeout: 15000 });
      const result = await response.json();
      accepted = response.ok() && Boolean(result.data) && !result.errors?.length;
    } finally {
      await route.abort('failed');
    }
  }

  await enterEditor(page, route, mode);
  await expect(mode).toHaveValue('dark');
  const expected = JSON.parse(await readFile(file, 'utf8'));
  expect(expected.mode).toBe('dark');
  await mode.selectOption('light');
  await expect(save).toBeEnabled();

  await page.route(graphQL, dropReply);
  try {
    await Promise.all([
      page.waitForEvent('requestfailed', { predicate: isThemeSave, timeout: 20000 }),
      save.click(),
    ]);
    await expect(page.getByRole('heading', { name: 'Save Failed', exact: true })).toBeVisible();
    expect(sent).toBe(1);
    expect(accepted).toBe(true);
    expect(JSON.parse(await readFile(file, 'utf8'))).toEqual({ ...expected, mode: 'light' });
  } finally {
    await page.unroute(graphQL, dropReply);
  }
  // The runner restarts both processes to check this write before recovery.
});
