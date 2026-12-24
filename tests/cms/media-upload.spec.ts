import { readFile, stat } from 'node:fs/promises';
import { enterEditor, expect, saveDocument, test } from '../helpers/cms-browser';
import { mediaBytes, mediaName, mediaPath, mediaUrl } from '../helpers/cms-media-fixture.mjs';

test('upload a local PNG once and reuse it in another publication', async ({ page, request }) => {
  test.setTimeout(150000);
  const title = page.locator('input[name="title"]');
  const picker = page.getByRole('heading', { name: 'Media Manager', exact: true });
  const tile = page.getByRole('button').filter({ has: page.locator('[title="' + mediaName + '"]') });
  const insert = page.getByRole('button', { name: 'Insert', exact: true });
  const docs = [
    { type: 'articles', slug: 'cms-older', field: 'cover' },
    { type: 'news', slug: 'cms-detail', field: 'image' },
  ] as const;

  const editorRoute = (doc: typeof docs[number]) => '/admin/index.html#/collections/edit/' + doc.type + 'En/' + doc.slug;
  const fieldFor = (name: string) => page.locator('div').filter({
    has: page.locator('label[for="' + name + '"]'),
  }).filter({ has: page.locator('input[type="file"]') }).filter({
    hasNot: page.locator('label:not([for="' + name + '"])'),
  });

  await expect(stat(mediaPath)).rejects.toMatchObject({ code: 'ENOENT' });
  for (const [index, doc] of docs.entries()) {
    await enterEditor(page, editorRoute(doc), title);
    const field = fieldFor(doc.field);
    await expect(field).toHaveCount(1);
    await field.getByRole('button', { name: /Drag 'n' drop a file here/ }).click();
    await expect(picker).toBeVisible();

    if (index === 0) {
      await expect(tile).toHaveCount(0);
      // Supply the bytes to the real Tina Media Manager file input; Tina
      // itself must persist them. Do not copy the fixture into public/images.
      const files = page.locator('#modal-root input[type="file"][multiple]');
      await expect(files).toHaveCount(1);
      await files.setInputFiles({ name: mediaName, mimeType: 'image/png', buffer: mediaBytes });
      await expect.poll(() => readFile(mediaPath).catch(() => null)).toEqual(mediaBytes);
    }

    await expect(tile).toHaveCount(1);
    if (index !== 0) await tile.click();  // Tina selects the uploaded file automatically.
    await insert.click({ timeout: 15000 });
    await expect(picker).toBeHidden();
    await expect(field.locator('img')).toHaveAttribute('src', mediaUrl);
    await saveDocument(page);
    const file = 'src/content/' + doc.type + '/en/' + doc.slug + '.md';
    await expect.poll(() => readFile(file, 'utf8')).toContain(doc.field + ': ' + mediaUrl);

    await enterEditor(page, editorRoute(doc), title);
    await expect(field.locator('img')).toHaveAttribute('src', mediaUrl);
    await expect.poll(async () => {
      const res = await request.get('/' + doc.type + '/' + doc.slug + '/');
      return res.ok() && (await res.text()).includes('src="' + mediaUrl + '"');
    }).toBe(true);
    await page.goto('/' + doc.type + '/' + doc.slug + '/');
    const pageImage = page.locator('main article img[src="' + mediaUrl + '"]');
    await expect(pageImage).toBeVisible();
    await expect.poll(() => pageImage.evaluate((el: HTMLImageElement) => [el.naturalWidth, el.naturalHeight])).toEqual([24, 12]);
  }

  // Both documents share one backing file. The editor did not rewrite or
  // transcode the upload between selections.
  expect(await readFile(mediaPath)).toEqual(mediaBytes);
  const publicFile = await request.get(mediaUrl);
  expect(publicFile.ok()).toBe(true);
  expect(await publicFile.body()).toEqual(mediaBytes);
});
