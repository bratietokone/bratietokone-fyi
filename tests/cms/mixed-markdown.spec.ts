import { readFile } from 'node:fs/promises';
import { expect, test, enterEditor, saveDocument } from '../helpers/cms-browser';
import { mixedMarkdownPath } from '../helpers/cms-collections.mjs';

const route = '/admin/index.html#/collections/edit/articlesEn/cms-mixed-markdown';
const publicPath = '/articles/cms-mixed-markdown/';
const editTarget = 'CMS mixed text edit target.';

test('mixed Markdown survives two native editor saves and fresh opens', async ({ page }) => {
  const title = page.locator('input[name="title"]');
  const editable = page.locator('[contenteditable="true"]').filter({ hasText: editTarget });
  const paragraph = editable.getByText(editTarget, { exact: false });
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  const open = async () => {
    await enterEditor(page, route, title);
    await expect(editable).toHaveCount(1);
    await expect(editable).toBeVisible();
  };

  let expected = editTarget;
  for (const suffix of [' First edit.', ' Second edit.']) {
    await open();
    await expect(paragraph).toHaveText(expected);
    // Browser input at the caret exercises Tina's rich-text form, not a
    // mutation written directly to GraphQL or to the fixture file.
    await paragraph.click();
    await page.keyboard.press('End');
    await page.keyboard.insertText(suffix);
    expected += suffix;
    await expect(paragraph).toHaveText(expected);
    await title.click();
    await saveDocument(page);
    await expect.poll(() => readFile(mixedMarkdownPath, 'utf8')).toContain(expected);
    const saved = await readFile(mixedMarkdownPath, 'utf8');
    expect(saved).toMatch(/^## CMS mixed-format heading$/m);
    expect(saved).toMatch(/(?:\*\*|__)bold sample(?:\*\*|__)/);
    expect(saved).toMatch(/(?:\*|_)italic sample(?:\*|_)/);
    expect(saved).toContain('`inline sample`');
    expect(saved).toMatch(/^[-*+] Parent item\n[ \t]+[-*+] Nested item$/m);
    expect(saved).toMatch(/^\|\s*Fixture row\s*\|\s*Table value\s*\|$/m);
    expect(saved).toMatch(/^>\s+Quoted sample\.$/m);
    expect(saved).toMatch(/^```js\nconst example = 42;\n```$/m);
  }

  await open();
  await expect(paragraph).toHaveText(expected);
  const response = await page.goto(publicPath);
  expect(response?.ok()).toBe(true);
  const main = page.locator('main');
  await expect(main.getByText(expected, { exact: true })).toBeVisible();
  await expect(main.getByRole('heading', { name: 'CMS mixed-format heading' })).toBeVisible();
  await expect(main.locator('li ul li').filter({ hasText: 'Nested item' })).toBeVisible();
  await expect(main.getByRole('cell', { name: 'Table value' })).toBeVisible();
  await expect(main.locator('blockquote')).toContainText('Quoted sample.');
  await expect(main.locator('pre')).toContainText('const example = 42;');
  expect(errors, 'Uncaught editor or public page errors').toEqual([]);
});
