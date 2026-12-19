import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { expect, test, enterEditor, saveDocument } from '../helpers/cms-browser';
import { projectRecovery } from '../helpers/cms-projects.mjs';

const admin = '/admin/index.html#/collections';
const collection = 'projectPagesEn';
const renamedSlug = 'cms-recovery-install-renamed';
const newTranslationKey = 'cms-recovery-install-editor-key';

test('nested project identity survives filename changes and translation key edits', async ({ page, request }) => {
  const { child, parentFile, file: ownerFile } = projectRecovery;
  const renamedFile = child.file.replace(/\.md$/, '-renamed.md');
  const occupiedSlug = 'cms-recovery-docs';
  const git = (args: string[]) => execFileSync('git', args, { stdio: ['ignore', 'pipe', 'pipe'] });
  // Restrict both renames to the synthetic document in a remote-free export.
  expect(git(['remote']).toString().trim()).toBe('');
  expect(git(['log', '-1', '--format=%s']).toString().trim()).toBe('Isolated CMS test baseline');
  // The pinned Tina serializer adds a blank line after the closing YAML
  // fence on rename. Ignore only those separator lines, not body whitespace.
  const canonicalMarkdown = (bytes: Buffer) => bytes.toString().replace(/^(---\n[\s\S]*?\n---\n)\n+/, '$1');
  const original = git(['show', 'HEAD:' + child.file]);
  expect(original.toString()).toContain(child.title);
  expect(await readFile(child.file)).toEqual(original);

  const table = page.locator('table');
  const title = page.locator('input[name="title"]');
  const rename = page.getByRole('button', { name: 'Rename', exact: true });
  const filename = page.getByPlaceholder("Enter a new name for the document's file");
  const openList = () => enterEditor(page, admin + '/' + collection + '/~', table);
  const absent = (path: string) => expect.poll(() => readFile(path).then(() => 'exists', error => error.code)).toBe('ENOENT');
  const expectUntouched = async () => {
    for (const path of [ownerFile, parentFile]) expect(await readFile(path)).toEqual(git(['show', 'HEAD:' + path]));
  };

  async function propose(from: string, to: string) {
    await openList();
    const row = table.getByRole('row').filter({ has: page.getByText(from, { exact: true }) });
    await expect(row).toHaveCount(1);
    await row.locator('button[aria-haspopup="dialog"]').click();
    await page.locator('[data-test="renameOverflowButton"]').click();
    await expect(filename).toBeVisible();
    await filename.fill(to);
    await rename.click();
  }

  async function verifyDocument(slug: string, key = child.slug) {
    await enterEditor(page, admin + '/edit/' + collection + '/' + slug, title);
    await expect(title).toHaveValue(child.title);
    await expect(page.locator('input[name="project"]')).toHaveValue(projectRecovery.slug);
    await expect(page.locator('input[name="path"]')).toHaveValue(child.path);
    await expect(page.locator('input[name="translationKey"]')).toHaveValue(key);
    await expect(page.locator('[contenteditable="true"]').filter({ hasText: 'Synthetic child body.' })).toBeVisible();
    await expectUntouched();
  }

  async function verifyRoutes() {
    await expect.poll(async () => {
      const response = await request.get(child.url, { maxRedirects: 0 });
      return response.status() === 200 && (await response.text()).includes(child.title);
    }).toBe(true);
    const owner = await request.get(projectRecovery.url, { maxRedirects: 0 });
    expect(owner.status()).toBe(200);
    expect(await owner.text()).toContain('href="' + child.url + '"');
  }

  await propose(child.slug, occupiedSlug);
  await expect(page.getByText(/already used by another document/i)).toBeVisible();
  expect(await readFile(child.file)).toEqual(original);
  await expectUntouched();
  await verifyRoutes();

  await absent(renamedFile);
  await propose(child.slug, renamedSlug);
  await expect(filename).toBeHidden();
  await absent(child.file);
  expect(canonicalMarkdown(await readFile(renamedFile))).toBe(canonicalMarkdown(original));
  await verifyDocument(renamedSlug);
  await verifyRoutes();

  await propose(renamedSlug, child.slug);
  await expect(filename).toBeHidden();
  await absent(renamedFile);
  expect(canonicalMarkdown(await readFile(child.file))).toBe(canonicalMarkdown(original));
  await verifyDocument(child.slug);
  await verifyRoutes();

  // A translation key is not a filename or a route. Change only the
  // editor field, then confirm that reopening uses the new persisted key.
  const keyField = page.locator('input[name="translationKey"]');
  await keyField.fill(newTranslationKey);
  await saveDocument(page);
  const oldKeyLine = new RegExp('^translationKey: ' + child.slug + '$', 'm');
  const originalMarkdown = canonicalMarkdown(original);
  expect(originalMarkdown).toMatch(oldKeyLine);
  expect(canonicalMarkdown(await readFile(child.file))).toBe(
    originalMarkdown.replace(oldKeyLine, 'translationKey: ' + newTranslationKey),
  );
  await absent(renamedFile);
  await verifyDocument(child.slug, newTranslationKey);
  await verifyRoutes();

  git(['restore', '--source=HEAD', '--', child.file]);
  expect(await readFile(child.file)).toEqual(original);
});
