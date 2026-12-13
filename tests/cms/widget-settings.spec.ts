import { readFile } from 'node:fs/promises';
import { expect, test, enterEditor, saveDocument } from '../helpers/cms-browser';

const editRoute = '/admin/index.html#/collections/edit/pagesEn/cms-widget-settings';
const publicRoute = '/cms-widget-settings/';
const file = 'src/content/pages/en/cms-widget-settings.md';
const title = 'CMS widget settings hero';

test('Hero preset and inherited/overridden spacing survive editor save and rendering', async ({ page }) => {
  test.setTimeout(120000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const hero = page.locator('[data-test="list-blocks"] [aria-roledescription="sortable"]')
    .filter({ has: page.getByText('Openers — Hero', { exact: true }) });
  const preset = page.locator('select[name="blocks.0.preset"]');
  const spacing = page.locator('select[name="blocks.0.spacing"]');

  async function openHero() {
    await enterEditor(page, editRoute, page.locator('input[name="title"]'));
    await hero.getByText('Openers — Hero', { exact: true }).click();
    await expect(preset).toBeVisible();
    await expect(spacing).toBeVisible();
  }

  await test.step('Verify the text preset inherits compact page spacing', async () => {
    await page.goto(publicRoute);
    const inherited = page.locator('.site-hero-spacing[data-spacing="compact"]');
    await expect(inherited.getByText(title, { exact: true })).toBeVisible();
    await expect(page.locator('#cms-widget-hero')).toHaveCount(0);
    await openHero();
    await expect(preset).toHaveValue('text');
    await expect(spacing).toHaveValue('inherit');
  });

  await test.step('Change preset and override page spacing', async () => {
    await preset.selectOption('centered');
    await spacing.selectOption('spacious');
    await saveDocument(page);
    await expect.poll(async () => {
      const markdown = await readFile(file, 'utf8');
      return /preset:\s+centered\b/.test(markdown) &&
        /spacing:\s+spacious\b/.test(markdown) &&
        /spacing:\s+compact\b/.test(markdown);
    }).toBe(true);
    await openHero();
    await expect(preset).toHaveValue('centered');
    await expect(spacing).toHaveValue('spacious');
  });

  await test.step('Verify the centered hero and override in the served page', async () => {
    await page.goto(publicRoute);
    const overridden = page.locator('.site-hero-spacing[data-spacing="spacious"]');
    await expect(overridden.locator('#cms-widget-hero').getByText(title, { exact: true })).toBeVisible();
    await expect(page.locator('.site-hero-spacing[data-spacing="compact"]')).toHaveCount(0);
  });

  expect(errors, 'Uncaught editor or page errors').toEqual([]);
});
