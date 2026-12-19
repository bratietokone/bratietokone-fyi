import { readFile } from 'node:fs/promises';
import { expect, test, enterEditor, saveDocument } from '../helpers/cms-browser';
import { mixedMarkdownPath } from '../helpers/cms-collections.mjs';

const route = '/admin/index.html#/collections/edit/articlesEn/cms-mixed-markdown';
const publicPath = '/articles/cms-mixed-markdown/';
const editTarget = 'CMS mixed text edit target.';
const imageFile = 'hero-infrastructure_dark.png';
const imagePath = '/images/' + imageFile;
const imageAlt = 'CMS infrastructure illustration';
const insertedQuote = 'CMS quote created in the editor.';

test('mixed Markdown survives clipboard, undo, redo and native quote and image insertion', async ({ page, context }) => {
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
    const paste = expected === editTarget;
    if (paste) {
      // Use the browser clipboard on the isolated editor origin, then exercise
      // the native paste and history shortcuts rather than dispatching events.
      await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(page.url()).origin });
      await page.evaluate(text => navigator.clipboard.writeText(text), suffix);
    }
    // Click the end of the fixture's single-line text span. An End key
    // immediately after a center click can race Slate's selection update.
    await paragraph.scrollIntoViewIfNeeded();
    const box = await paragraph.boundingBox();
    if (!box) throw new Error('Editor paragraph has no layout box');
    await paragraph.click({ position: { x: box.width - 1, y: box.height / 2 } });
    await expect.poll(() => paragraph.evaluate(element => {
      const selection = document.getSelection();
      const anchor = selection?.anchorNode;
      return Boolean(anchor && element.contains(anchor) && selection.isCollapsed
        && selection.anchorOffset === anchor.textContent?.length);
    }), { message: 'Caret is at the end of the fixture paragraph', timeout: 5000 }).toBe(true);
    if (paste) {
      await page.keyboard.press('Control+v');
      await expect(paragraph).toHaveText(expected + suffix);
      await page.keyboard.press('Control+z');
      await expect(paragraph).toHaveText(expected);
      await page.keyboard.press('Control+Shift+z');
    } else {
      await page.keyboard.insertText(suffix);
      // Tina autoformats a typed Markdown quote marker in a new block.
      await page.keyboard.press('Enter');
      await page.keyboard.press('>');
      await page.keyboard.press('Space');
      await page.keyboard.insertText(insertedQuote);
      await expect(editable.locator('blockquote').filter({ hasText: insertedQuote })).toBeVisible();
    }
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
  expect(await readFile(mixedMarkdownPath, 'utf8')).toMatch(/^> CMS quote created in the editor\.$/m);
  await expect(editable.locator('blockquote').filter({ hasText: insertedQuote })).toBeVisible();
  // Reuse a local image already supplied by the isolated fixture. The
  // native toolbar preserves Slate's selection when it opens Media Manager.
  await paragraph.scrollIntoViewIfNeeded();
  const box = await paragraph.boundingBox();
  if (!box) throw new Error('Editor paragraph has no layout box');
  await paragraph.click({ position: { x: box.width - 1, y: box.height / 2 } });
  const imageTool = page.getByRole('toolbar').getByRole('radio', { name: 'image', exact: true });
  await imageTool.click({ timeout: 10000 });
  const mediaManager = page.getByRole('heading', { name: 'Media Manager', exact: true });
  await expect(mediaManager).toBeVisible();
  await page.locator('button').filter({ has: page.locator('[title="' + imageFile + '"]') }).click();
  await page.getByRole('button', { name: 'Insert', exact: true }).click();
  await expect(mediaManager).toBeHidden();
  const editorImage = editable.locator('img[src="' + imagePath + '"]');
  await expect(editorImage).toBeVisible();
  await editorImage.click();
  const altField = page.locator('input[name$=".alt"]');
  await expect(altField).toBeVisible();
  await altField.fill(imageAlt);
  await saveDocument(page);
  await expect.poll(() => readFile(mixedMarkdownPath, 'utf8')).toContain('![' + imageAlt + '](' + imagePath + ')');

  await open();
  await expect(editorImage).toBeVisible();
  await editorImage.click();
  await expect(altField).toHaveValue(imageAlt);
  const response = await page.goto(publicPath);
  expect(response?.ok()).toBe(true);
  const main = page.locator('main');
  await expect(main.getByText(expected, { exact: true })).toBeVisible();
  await expect(main.getByRole('heading', { name: 'CMS mixed-format heading' })).toBeVisible();
  await expect(main.locator('li ul li').filter({ hasText: 'Nested item' })).toBeVisible();
  await expect(main.getByRole('cell', { name: 'Table value' })).toBeVisible();
  await expect(main.locator('blockquote').filter({ hasText: 'Quoted sample.' })).toBeVisible();
  await expect(main.locator('blockquote').filter({ hasText: insertedQuote })).toBeVisible();
  const image = main.getByRole('img', { name: imageAlt });
  await expect(image).toHaveAttribute('src', imagePath);
  await expect.poll(() => image.evaluate(img => (img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  await expect(main.locator('pre')).toContainText('const example = 42;');
  expect(errors, 'Uncaught editor or public page errors').toEqual([]);
});
