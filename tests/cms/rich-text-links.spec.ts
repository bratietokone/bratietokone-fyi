import { readFile } from 'node:fs/promises';
import { expect, test, enterEditor, saveDocument } from '../helpers/cms-browser';

const route = '/admin/index.html#/collections/edit/newsEn/cms-archived';
const source = 'src/content/news/en/cms-archived.md';
const publicPath = '/news/cms-archived/';

test('ordinary rich-text links survive three independent edit, save and reopen cycles', async ({ page, request }) => {
  test.setTimeout(180000);
  const errors: string[] = [];
  let phase = 'initial editor';
  page.on('pageerror', error => {
    const message = phase + ': ' + error.message.slice(0, 250);
    errors.push(message);
    console.error('[rich-text] ' + message + '\n' + (error.stack ?? '').split('\n').slice(1, 6).map(line => line.slice(0, 250)).join('\n'));
  });
  const title = page.locator('input[name="title"]');
  const editable = page.locator('[contenteditable="true"]').filter({ hasText: 'CMS rich-text control paragraph.' });
  const open = async () => {
    await enterEditor(page, route, title);
    await expect(editable).toHaveCount(1);
    await expect(editable).toBeVisible();
    await expect(editable.getByRole('link', { name: 'CMS existing link' })).toHaveAttribute('href', 'https://example.invalid/existing');
  };
  await open();
  for (const word of ['one', 'two', 'three']) {
    await test.step('Insert and persist ordinary link ' + word, async () => {
      const placeholder = 'CMS link slot ' + word + '.';
      const label = 'CMS saved link ' + word;
      const href = 'https://example.invalid/link-' + word;
      phase = word + ' select paragraph';
      const slot = editable.getByText(placeholder, { exact: true });
      await expect(slot).toBeVisible();
      await slot.click();
      await page.keyboard.press('Home');
      await page.keyboard.press('Shift+End');
      await expect.poll(() => page.evaluate(() => window.getSelection()?.toString())).toBe(placeholder);
      phase = word + ' insert link';
      await page.keyboard.press('Control+k');
      const url = page.locator('input[placeholder="Paste link"]:visible');
      const display = page.locator('input[placeholder="Text to display"]:visible');
      await expect(url).toBeVisible();
      await expect(display).toBeVisible();
      // Match the successful manual interaction: send actual keyboard
      // events to Plate's floating link inputs rather than fill(), which
      // replaces the value without the per-character keyboard lifecycle.
      await url.click();
      await url.press('Control+a');
      await url.pressSequentially(href);
      await display.click();
      await display.press('Control+a');
      await display.pressSequentially(label);
      await expect(url).toHaveValue(href);
      await expect(display).toHaveValue(label);
      await page.getByRole('button', { name: 'OK', exact: true }).filter({ visible: true }).click({ timeout: 15000 });
      const link = editable.getByRole('link', { name: label, exact: true });
      try {
        await expect(link).toHaveAttribute('href', href);
      } catch (error) {
        console.error('[rich-text] visible editor anchors: ' + JSON.stringify(await editable.locator('a').evaluateAll(nodes =>
          nodes.map(node => ({ text: node.textContent, href: node.getAttribute('href') })))));
        throw error;
      }
      phase = word + ' finish editing';
      await title.click();
      await expect(title).toBeFocused();
      await expect(url).toBeHidden();
      await expect(display).toBeHidden();
      phase = word + ' save';
      await saveDocument(page);
      await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeDisabled();
      await expect.poll(() => readFile(source, 'utf8')).toContain('\n\n[' + label + '](' + href + ')');
      expect(await readFile(source, 'utf8')).not.toContain(placeholder);
      phase = word + ' reopen';
      await open();
      await expect(link).toHaveAttribute('href', href);
      phase = word + ' public HTML';
      await expect.poll(async () => {
        const response = await request.get(publicPath, { maxRedirects: 0 });
        return response.ok() ? response.text() : '';
      }).toContain('href="' + href + '"');
      expect(errors, 'Uncaught rich-text errors').toEqual([]);
    });
  }
  const response = await page.goto(publicPath, { waitUntil: 'domcontentloaded' });
  expect(response?.ok()).toBe(true);
  for (const word of ['one', 'two', 'three']) {
    await expect(page.locator('main').getByRole('link', { name: 'CMS saved link ' + word })).toHaveAttribute('href', 'https://example.invalid/link-' + word);
  }
  expect(errors, 'Uncaught editor or public page errors').toEqual([]);
});
