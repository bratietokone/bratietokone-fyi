import { readFile } from 'node:fs/promises';
import { expect, test, enterEditor, saveDocument } from '../helpers/cms-browser';
import type { APIRequestContext, Page } from '@playwright/test';

const route = '/cms-openers/';
const editor = '/admin/index.html#/collections/edit/pagesEn/cms-openers';
const file = 'src/content/pages/en/cms-openers.md';

async function openBlock(page: Page, name: string) {
  await enterEditor(page, editor, page.locator('input[name="title"]'));
  await page.locator('[data-test="list-blocks"] [aria-roledescription="sortable"]')
    .getByText('Openers — ' + name, { exact: true }).click();
}

async function savedBlock(id: string) {
  return (await readFile(file, 'utf8')).split(/^  - /m).find(block => block.includes('id: cms-opener-' + id));
}

async function waitForSaved(request: APIRequestContext, marker: string) {
  await expect.poll(async () => {
    const response = await request.get(route, { maxRedirects: 0 });
    return response.ok() && (await response.text()).includes(marker);
  }).toBe(true);
}

test('Social proof saves the badge layout and a changed rating without changing the linked image', async ({ page, request }) => {
  const block = page.locator('#cms-opener-proof');
  const layout = page.locator('select[name="blocks.0.layout"]');
  const row = page.locator('[data-test="list-blocks.0.proofItems"]').getByText('CMS Rating', { exact: true });
  const rating = page.locator('input[name="blocks.0.proofItems.0.rating"]');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(route);
  await expect(block.getByRole('list')).toHaveCSS('display', 'grid');
  await expect(block.locator('[aria-label="2 out of 5 stars"]')).toHaveCount(1);

  await openBlock(page, 'Social proof');
  await expect(layout).toHaveValue('strip');
  await layout.selectOption('badges');
  await row.click();
  await rating.fill('5');
  await saveDocument(page);
  expect(await savedBlock('proof')).toMatch(/layout: badges\b[\s\S]*rating: 5\b/);
  await openBlock(page, 'Social proof');
  await expect(layout).toHaveValue('badges');
  await row.click();
  await expect(rating).toHaveValue('5');

  await waitForSaved(request, '5 out of 5 stars');
  await page.goto(route);
  await expect(block.getByRole('list')).toHaveCSS('display', 'flex');
  const items = block.getByRole('listitem');
  await expect(items).toHaveCount(2);
  await expect(items.first().getByText('CMS Rating', { exact: true })).toBeVisible();
  await expect(items.nth(1).getByText('CMS Reference', { exact: true })).toBeVisible();
  await expect(items.first().locator('[aria-label="5 out of 5 stars"] svg[data-icon="tabler:star-filled"]')).toHaveCount(5);
  const link = items.nth(1).getByRole('link');
  await expect(link).toHaveAttribute('href', '/about/');
  await expect(link.getByRole('img', { name: 'CMS reference image' })).toBeVisible();
});

test('Quick start copies exactly the saved commands, not the prompt or comments', async ({ page, request }) => {
  const block = page.locator('#cms-opener-quick');
  const row = (text: string) => page.locator('[data-test="list-blocks.1.commands"]').getByText(text, { exact: true });
  const command = page.locator('input[name="blocks.1.commands.0.command"]');
  const updated = 'echo "CMS <saved> & verified"';
  await openBlock(page, 'Quick start');
  await row('echo first').click();
  await command.fill(updated);
  await saveDocument(page);
  expect(await savedBlock('quick')).toContain(updated);
  await openBlock(page, 'Quick start');
  await row(updated).click();
  await expect(command).toHaveValue(updated);

  await waitForSaved(request, 'CMS &lt;saved&gt; &amp; verified');
  // Replace only the clipboard boundary; don't give the test browser access to the host clipboard.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async (value: string) => { document.documentElement.dataset.cmsClipboard = value; } },
    });
  });
  await page.goto(route);
  await expect(block.locator('pre')).toContainText('# CMS first comment');
  await expect(block.locator('pre')).toContainText('> ' + updated);
  await expect(block.locator('pre').locator('saved')).toHaveCount(0);
  await block.getByRole('button', { name: 'CMS copy command' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-cms-clipboard', updated + '\necho second');
  await expect(block.locator('[data-aw-copy-status]')).toHaveText('CMS commands copied');
});

test('Countdown saves its UTC target and switches from two seconds to expired at the boundary', async ({ page, context, request }) => {
  const date = page.locator('input[name="blocks.2.date"]');
  const message = page.locator('input[name="blocks.2.expiredText"]');
  const target = '2040-01-02T03:04:05Z';
  await openBlock(page, 'Countdown');
  const original = await readFile(file);
  await date.fill('invalid-cms-countdown-date');
  await date.blur();
  await expect(page.getByText('Enter a valid date/time, for example 2040-01-02T03:04:05Z.', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeDisabled();
  expect(await readFile(file)).toEqual(original);

  await date.fill(target);
  await message.fill('CMS countdown finished');
  await saveDocument(page);
  expect(await savedBlock('clock')).toContain(target);
  await openBlock(page, 'Countdown');
  await expect(date).toHaveValue(target);
  await expect(message).toHaveValue('CMS countdown finished');
  await waitForSaved(request, '2040-01-02T03:04:05.000Z');

  const reader = await context.newPage();
  await page.close();
  const before = Date.parse(target) - 2000;
  await reader.clock.install({ time: before - 60000 });
  await reader.clock.pauseAt(before);
  await reader.goto(route);
  const clock = reader.locator('#cms-opener-clock aw-countdown');
  await expect(clock.getByRole('timer')).toBeVisible();
  await expect(clock.getByText('CMS Seconds')).toBeVisible();
  await expect(clock.locator('[data-unit="seconds"]')).toHaveText('02');
  await reader.clock.runFor(1000);
  await expect(clock.locator('[data-unit="seconds"]')).toHaveText('01');
  await reader.clock.runFor(1000);
  await expect(clock.getByRole('timer')).toBeHidden();
  await expect(clock.getByText('CMS countdown finished', { exact: true })).toBeVisible();
});
