import { readFile } from 'node:fs/promises';
import { expect, test, enterEditor, saveDocument } from '../helpers/cms-browser';
import type { Locator } from '@playwright/test';

const settingsRoute = '/admin/index.html#/collections/edit/siteSettingsEn/en';
const pageRoute = '/admin/index.html#/collections/edit/pagesEn/cms-chrome-settings';
const publicRoute = '/cms-chrome-settings/';
const inheritedRoute = '/cms-test-page/';
const settingsFile = 'src/content/settings/en.json';
const pageFile = 'src/content/pages/en/cms-chrome-settings.md';
const savedFooter = 'CMS saved footer text';

test('Header and Footer global settings and page overrides persist and render', async ({ page, request }) => {
  test.setTimeout(240000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));

  const headerEnabled = page.locator('input[name="header.enabled"]');
  const footerEnabled = page.locator('input[name="footer.enabled"]');
  const headerStyle = page.locator('select[name="header.style"]');
  const footerText = page.locator('textarea[name="footer.footerText"]');
  const headerOverride = page.locator('select[name="layout.header"]');
  const footerOverride = page.locator('select[name="layout.footer"]');

  async function openObject(route: string, root: Locator, label: string, field: Locator) {
    await enterEditor(page, route, root);
    if (!(await field.isVisible())) await page.getByText(label, { exact: true }).click();
    await expect(field).toBeVisible();
  }
  const openHeader = () => openObject(settingsRoute, page.locator('input[name="languageLabel"]'), 'Header', headerEnabled);
  const openFooter = () => openObject(settingsRoute, page.locator('input[name="languageLabel"]'), 'Footer', footerEnabled);
  const openLayout = () => openObject(pageRoute, page.locator('input[name="title"]'), 'Page layout', headerOverride);

  async function expectGlobal(header: boolean, footer: boolean, style: string, text: string) {
    await expect.poll(async () => {
      const data = JSON.parse(await readFile(settingsFile, 'utf8'));
      return [data.header.enabled, data.footer.enabled, data.header.style, data.footer.footerText];
    }).toEqual([header, footer, style, text]);
  }

  async function expectVisibility(route: string, header: boolean, footer: boolean) {
    // Wait for Astro's content store to consume the saved settings or page.
    await expect.poll(async () => {
      const response = await request.get(route, { maxRedirects: 0 });
      if (!response.ok()) return null;
      const html = await response.text();
      return [/<header\b[^>]*\bid="header"/.test(html), /<footer\b[^>]*\bdata-theme=/.test(html)];
    }).toEqual([header, footer]);
    await page.goto(route);
    await expect(page.locator('main')).toBeVisible();
    if (header) await expect(page.locator('#header')).toBeVisible();
    else await expect(page.locator('#header')).toHaveCount(0);
    if (footer) await expect(page.locator('body > footer')).toBeVisible();
    else await expect(page.locator('body > footer')).toHaveCount(0);
  }

  async function setOverrides(value: 'show' | 'hide') {
    await openLayout();
    await headerOverride.selectOption(value);
    await footerOverride.selectOption(value);
    await saveDocument(page);
    await expect.poll(async () => {
      const markdown = await readFile(pageFile, 'utf8');
      return new RegExp('^  header: ' + value + '$', 'm').test(markdown) &&
        new RegExp('^  footer: ' + value + '$', 'm').test(markdown);
    }).toBe(true);
    await openLayout();
    await expect(headerOverride).toHaveValue(value);
    await expect(footerOverride).toHaveValue(value);
  }

  await test.step('Inherited sections initially render', async () => {
    await expectGlobal(true, true, 'glass', 'CMS initial footer text');
    await expectVisibility(publicRoute, true, true);
    await expect(page.locator('#header')).toHaveAttribute('data-style', 'glass');
    await expect(page.locator('body > footer')).toContainText('CMS initial footer text');
    await openLayout();
    await expect(headerOverride).toHaveValue('inherit');
    await expect(footerOverride).toHaveValue('inherit');
  });

  await test.step('Disable each global section and persist style and footer text', async () => {
    await openHeader();
    await expect(headerEnabled).toBeChecked();
    await headerEnabled.uncheck();
    await headerStyle.selectOption('solid');
    await saveDocument(page);
    await expectGlobal(false, true, 'solid', 'CMS initial footer text');
    await expectVisibility(publicRoute, false, true);

    await openFooter();
    await expect(footerEnabled).toBeChecked();
    await footerEnabled.uncheck();
    await footerText.fill(savedFooter);
    await saveDocument(page);
    await expectGlobal(false, false, 'solid', savedFooter);
    await openHeader();
    await expect(headerEnabled).not.toBeChecked();
    await expect(headerStyle).toHaveValue('solid');
    await openFooter();
    await expect(footerEnabled).not.toBeChecked();
    await expect(footerText).toHaveValue(savedFooter);
    await expectVisibility(publicRoute, false, false);
    await expectVisibility(inheritedRoute, false, false);
  });

  await test.step('Force both sections visible on one page only', async () => {
    await setOverrides('show');
    await expectVisibility(publicRoute, true, true);
    await expect(page.locator('#header')).toHaveAttribute('data-style', 'solid');
    await expect(page.locator('body > footer')).toContainText(savedFooter);
    await expectVisibility(inheritedRoute, false, false);
  });

  await test.step('Re-enable global sections and explicitly hide them on the override page', async () => {
    await openHeader();
    await headerEnabled.check();
    await saveDocument(page);
    await expectGlobal(true, false, 'solid', savedFooter);
    await openFooter();
    await footerEnabled.check();
    await saveDocument(page);
    await expectGlobal(true, true, 'solid', savedFooter);
    await setOverrides('hide');
    await expectVisibility(publicRoute, false, false);
    await expectVisibility(inheritedRoute, true, true);
    await expect(page.locator('#header')).toHaveAttribute('data-style', 'solid');
    await expect(page.locator('body > footer')).toContainText(savedFooter);
  });

  expect(errors, 'Uncaught editor or page errors').toEqual([]);
});
