import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { expect, test, enterEditor } from '../helpers/cms-browser';
import { recoveryArticlePath, recoveryPagePath } from '../helpers/cms-collections.mjs';

const admin = '/admin/index.html#/collections';
const cases = [
  { kind: 'article', collection: 'articlesEn', slug: 'cms-recovery-probe',
    file: recoveryArticlePath, publicPath: '/articles/cms-recovery-probe/',
    fixtureTitle: 'CMS recovery probe article' },
  { kind: 'page', collection: 'pagesEn', slug: 'cms-page-recovery',
    file: recoveryPagePath, publicPath: '/cms-page-recovery/',
    fixtureTitle: 'CMS recovery probe page' },
] as const;

for (const { kind, collection, slug, file, publicPath, fixtureTitle } of cases) {
  test('cancel deletion, then delete and restore a synthetic ' + kind + ' from Git', async ({ page, request }) => {
    const listRoute = admin + '/' + collection + '/~';
    const editRoute = admin + '/edit/' + collection + '/' + slug;
    const git = (args: string[]) => execFileSync('git', args, { stdio: ['ignore', 'pipe', 'pipe'] });
    // This test must never delete or restore a real document. The test runner
    // commits all fixtures in a new disposable repository without remotes.
    expect(git(['remote']).toString().trim()).toBe('');
    expect(git(['log', '-1', '--format=%s']).toString().trim()).toBe('Isolated CMS test baseline');
    const original = git(['show', 'HEAD:' + file]);
    expect(original.toString()).toContain(fixtureTitle);
    expect(await readFile(file)).toEqual(original);

    const table = page.locator('table');
    const row = table.getByRole('row').filter({ hasText: new RegExp(fixtureTitle + '|' + slug) });
    const confirmation = page.getByText(new RegExp('^Are you sure you want to delete ' + slug + '(?:\\.md)?\\?'));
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
    await expect(page.locator('input[name="translationKey"]')).toHaveValue(slug);
    if (kind === 'article') {
      await expect(page.locator('select[name="editorialState"]')).toHaveValue('archived');
      await expect(page.locator('[contenteditable="true"]').filter({ hasText: 'CMS recovery body must survive intact.' })).toBeVisible();
    } else {
      const restored = await request.get(publicPath, { maxRedirects: 0 });
      const markup = await restored.text();
      expect(markup).toContain('CMS restored page hero');
      expect(markup).toContain('CMS restored page section');
      expect(markup).toContain('CMS restored page body.');
    }
    // Button state is not a recovery invariant; compare the durable result.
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
}
