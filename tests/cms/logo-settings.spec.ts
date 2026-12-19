import { readFile } from 'node:fs/promises';
import { expect, test, enterEditor, saveDocument } from '../helpers/cms-browser';
import type { Locator } from '@playwright/test';

const route = '/admin/index.html#/collections/edit/siteSettingsEn/en';
const file = 'src/content/settings/en.json';
const site = '/cms-test-page/';
const legacy = '/images/bratietokone_logo_micro.png';
const light = '/images/bratietokone_logo.png';
const dark = '/images/bratietokone_logo_compact.png';
const alt = 'CMS saved logo';
type Scheme = 'light' | 'dark';

test('logo media selection, fallback, size and footer theme persist through Tina', async ({ page, request }) => {
  test.setTimeout(240000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const fallback = page.locator('select[name="general.logoDarkFallback"]');
  const altField = page.locator('input[name="general.logoAlt"]');
  const size = page.locator('select[name="header.logoSize"]');
  const headerHeight = page.locator('input[name="header.logoHeight"]');
  const footerHeight = page.locator('input[name="footer.logoHeight"]');
  const footerLayout = page.locator('select[name="footer.layout"]');
  const footerTheme = page.locator('select[name="footer.theme"]');
  const header = page.locator('#header');
  const footer = page.locator('body > footer');

  async function openGroup(label: string, field: Locator) {
    await enterEditor(page, route, page.locator('input[name="languageLabel"]'));
    if (!(await field.isVisible())) {
      const group = page.getByRole('button', { name: label, exact: true })
        .and(page.locator('button:not([tabindex="-1"])'));
      await expect(group).toBeVisible({ timeout: 15000 });
      await group.click({ timeout: 15000 });
    }
    await expect(field).toBeVisible();
  }
  const openGeneral = () => openGroup('General', fallback);
  const openHeader = () => openGroup('Header', size);
  const openFooter = () => openGroup('Footer', footerTheme);

  // The pinned Tina FieldMeta renders label[for] and the image picker in
  // one wrapper. Scope to the field so all three image inputs are independent.
  const imageField = (name: string) => page.locator('div').filter({
    has: page.locator('label[for="general.' + name + '"]'),
  }).filter({ has: page.locator('input[type="file"]') }).filter({
    hasNot: page.locator('label:not([for="general.' + name + '"])'),
  });
  async function chooseImage(name: string, source: string) {
    const field = imageField(name);
    await expect(field).toHaveCount(1);
    await field.getByRole('button', { name: /Drag 'n' drop a file here/ }).click({ timeout: 15000 });
    const heading = page.getByRole('heading', { name: 'Media Manager', exact: true });
    await expect(heading).toBeVisible();
    const filename = source.split('/').pop()!;
    // GridMediaItem includes the visible filename and a duplicate image alt.
    await page.locator('button').filter({ has: page.locator('[title="' + filename + '"]') })
      .click({ timeout: 15000 });
    await page.getByRole('button', { name: 'Insert', exact: true }).click({ timeout: 15000 });
    await expect(heading).not.toBeVisible();
    await expect(field.locator('img')).toHaveAttribute('src', source);
  }

  async function expectSettings(partial: Record<string, unknown>) {
    await expect.poll(async () => JSON.parse(await readFile(file, 'utf8'))).toMatchObject(partial);
  }
  async function showSite(expected: string[]) {
    await expect.poll(async () => {
      const response = await request.get(site, { maxRedirects: 0 });
      if (!response.ok()) return false;
      const html = await response.text();
      return expected.every((value) => html.includes(value));
    }).toBe(true);
    await page.goto(site);
    await expect(header).toBeVisible();
    await expect(footer).toBeVisible();
  }
  async function expectLogo(scope: Locator, scheme: Scheme, source: string, height: number, invert = false) {
    const current = scope.locator('.site-theme-logo__' + scheme);
    const other = scope.locator('.site-theme-logo__' + (scheme === 'light' ? 'dark' : 'light'));
    await expect(current).toBeVisible();
    await expect(other).toHaveCount(1);
    await expect(other).toBeHidden();
    await expect(current).toHaveAttribute('src', source);
    await expect(current).toHaveCSS('height', height + 'px');
    await expect(current).toHaveCSS('filter', invert ? 'invert(1)' : 'none');
    await expect.poll(() => current.evaluate((image) =>
      (image as HTMLImageElement).complete && (image as HTMLImageElement).naturalWidth > 0,
    )).toBe(true);
  }

  await test.step('Text fallback and legacy image selected from Media Manager', async () => {
    await page.emulateMedia({ colorScheme: 'light' });
    await showSite(['CMS synthetic site']);
    await expect(header.getByRole('link', { name: 'CMS synthetic site' })).toBeVisible();
    await expect(footer.getByRole('link', { name: 'CMS synthetic site' })).toBeVisible();
    await expect(header.locator('.site-theme-logo')).toHaveCount(0);
    await expect(footer.locator('.site-theme-logo')).toHaveCount(0);

    await openGeneral();
    await chooseImage('logo', legacy);
    await saveDocument(page);
    await expectSettings({ general: { logo: legacy } });
    await showSite([legacy]);
    await expectLogo(header, 'light', legacy, 40);
    await expectLogo(footer, 'light', legacy, 32);
    await page.emulateMedia({ colorScheme: 'dark' });
    await expectLogo(header, 'dark', legacy, 40);
    await expectLogo(footer, 'dark', legacy, 32);
  });

  await test.step('Light image takes precedence and dark fallback can be inverted', async () => {
    await openGeneral();
    await chooseImage('logoLight', light);
    await fallback.selectOption('invert');
    await altField.fill(alt);
    await saveDocument(page);
    await expectSettings({ general: { logo: legacy, logoLight: light, logoDarkFallback: 'invert', logoAlt: alt } });
    await showSite([light, 'site-theme-logo__invert', alt]);
    await expectLogo(header, 'dark', light, 40, true);
    await expectLogo(footer, 'dark', light, 32, true);
    await page.emulateMedia({ colorScheme: 'light' });
    await expectLogo(header, 'light', light, 40);
    await expectLogo(footer, 'light', light, 32);
  });

  await test.step('A dedicated dark image wins over inversion', async () => {
    await openGeneral();
    await chooseImage('logoDark', dark);
    await saveDocument(page);
    await expectSettings({ general: { logo: legacy, logoLight: light, logoDark: dark, logoDarkFallback: 'invert' } });
    await openGeneral();
    await expect(fallback).toHaveValue('invert');
    await expect(altField).toHaveValue(alt);
    for (const [name, source] of [['logo', legacy], ['logoLight', light], ['logoDark', dark]]) {
      await expect(imageField(name).locator('img')).toHaveAttribute('src', source);
    }
    await showSite([light, dark, alt]);
    await expectLogo(header, 'light', light, 40);
    await expectLogo(footer, 'light', light, 32);
    await page.emulateMedia({ colorScheme: 'dark' });
    await expectLogo(header, 'dark', dark, 40);
    await expectLogo(footer, 'dark', dark, 32);
  });

  await test.step('Header preset and custom height; footer minimal default and custom height', async () => {
    await openHeader();
    await size.selectOption('xl');
    await saveDocument(page);
    await expectSettings({ header: { logoSize: 'xl' } });
    await showSite(['height: 56px']);
    await expectLogo(header, 'dark', dark, 56);
    await expectLogo(footer, 'dark', dark, 32);
    await openHeader();
    const beforeInvalid = await readFile(file);
    const save = page.getByRole('button', { name: 'Save', exact: true });
    const validation = page.getByText('Enter a whole number from 16 to 160.', { exact: true });
    for (const invalid of ['15', '161', '32.5']) {
      await headerHeight.fill(invalid);
      await headerHeight.press('Tab');
      await expect(validation).toBeVisible();
      await expect(save).toBeDisabled();
      expect(await readFile(file)).toEqual(beforeInvalid);
    }
    await headerHeight.fill('64');
    await expect(validation).toBeHidden();
    await saveDocument(page);
    await expectSettings({ header: { logoSize: 'xl', logoHeight: 64 } });
    await openHeader();
    await expect(size).toHaveValue('xl');
    await expect(headerHeight).toHaveValue('64');
    await openFooter();
    await footerLayout.selectOption('minimal');
    await saveDocument(page);
    await expectSettings({ footer: { layout: 'minimal' } });
    await showSite(['height: 64px', 'height: 28px']);
    await expectLogo(header, 'dark', dark, 64);
    await expectLogo(footer, 'dark', dark, 28);
    await openFooter();
    await footerHeight.fill('36');
    await footerTheme.selectOption('light');
    await saveDocument(page);
    await expectSettings({ footer: { layout: 'minimal', logoHeight: 36, theme: 'light' } });
    await openFooter();
    await expect(footerHeight).toHaveValue('36');
    await expect(footerTheme).toHaveValue('light');
    await showSite(['height: 36px', 'data-theme="light"']);
    await expectLogo(header, 'dark', dark, 64);
    await expectLogo(footer, 'light', light, 36);
    await openFooter();
    await footerLayout.selectOption('columns');
    await footerTheme.selectOption('inherit');
    await saveDocument(page);
    await expectSettings({ footer: { layout: 'columns', logoHeight: 36, theme: 'inherit' } });
    await showSite(['height: 64px', 'height: 36px', 'data-theme="inherit"']);
    await expectLogo(header, 'dark', dark, 64);
    await expectLogo(footer, 'dark', dark, 36);
    await page.emulateMedia({ colorScheme: 'light' });
    await expectLogo(header, 'light', light, 64);
    await expectLogo(footer, 'light', light, 36);
  });

  expect(errors, 'Uncaught editor or page errors').toEqual([]);
});
