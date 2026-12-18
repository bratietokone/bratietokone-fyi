import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { expect, test, enterEditor } from '../helpers/cms-browser';
import { recoveryArticlePath as file } from '../helpers/cms-collections.mjs';

const listRoute = '/admin/index.html#/collections/articlesEn/~';
const editRoute = '/admin/index.html#/collections/edit/articlesEn/cms-recovery-probe';
const publicPath = '/articles/cms-recovery-probe/';
const fixtureTitle = 'CMS recovery probe article';

test('cancel deletion, then delete and restore a synthetic article from Git', async ({ page, request }) => {
  const git = (args: string[]) => execFileSync('git', args, { stdio: ['ignore', 'pipe', 'pipe'] });
  // This test must never delete or restore a real document. The test runner
  // commits all fixtures in a new disposable repository without remotes.
  expect(git(['remote']).toString().trim()).toBe('');
  expect(git(['log', '-1', '--format=%s']).toString().trim()).toBe('Isolated CMS test baseline');
  const original = git(['show', 'HEAD:' + file]);
  expect(original.toString()).toContain(fixtureTitle);
  expect(await readFile(file)).toEqual(original);

  const table = page.locator('table');
  const row = table.getByRole('row').filter({ hasText: /CMS recovery probe article|cms-recovery-probe/ });
  const confirmation = page.getByText(/^Are you sure you want to delete cms-recovery-probe(?:\.md)?\?/);
  const openDeleteDialog = async () => {
    await expect(row).toHaveCount(1);
    await row.locator('button[aria-haspopup="dialog"]').click();
    await page.locator('[data-test="deleteOverflowButton"]').click();
    await expect(confirmation).toBeVisible();
  };
  const pageStatus = async () => (await request.get(publicPath, { maxRedirects: 0 })).status();

  await enterEditor(page, listRoute, table);
  expect(await pageStatus()).toBe(200);
  await openDeleteDialog();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(confirmation).toBeHidden();
  await expect(row).toBeVisible();
  expect(await readFile(file)).toEqual(original);
  expect(await pageStatus()).toBe(200);

  await openDeleteDialog();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(confirmation).toBeHidden();
  await expect(row).toHaveCount(0);
  await expect.poll(async () => readFile(file).then(() => 'exists', error => error.code)).toBe('ENOENT');
  await expect.poll(pageStatus).toBe(404);

  git(['restore', '--source=HEAD', '--', file]);
  expect(await readFile(file)).toEqual(original);
  await expect.poll(pageStatus).toBe(200);
  const title = page.locator('input[name="title"]');
  await enterEditor(page, editRoute, title);
  await expect(title).toHaveValue(fixtureTitle);
  await expect(page.locator('select[name="editorialState"]')).toHaveValue('archived');
  await expect(page.locator('[contenteditable="true"]').filter({ hasText: 'CMS recovery body must survive intact.' })).toBeVisible();
  // The article form can be dirty on load (field normalization). Check the
  // durable result rather than treating button state as a recovery invariant.
  expect(await readFile(file)).toEqual(original);

  // The required-title validator should surface feedback without changing
  // either the restored file or its editor identity.
  await title.fill('');
  await title.blur();
  await expect(page.getByText('Required', { exact: true })).toBeVisible();
  expect(await readFile(file)).toEqual(original);
  await enterEditor(page, editRoute, title);
  await expect(title).toHaveValue(fixtureTitle);
});
