import { readFile, stat } from 'node:fs/promises';
import { enterEditor, expect, saveDocument, test } from '../helpers/cms-browser';
import { mediaBytes, mediaDimensions, mediaName, mediaPath, mediaUrl, replacementName, replacementUrl } from '../helpers/cms-media-fixture.mjs';

test("upload and reuse a wide PNG, then change only one publication's image", async ({ page, request }) => {
  test.setTimeout(180000);
  const title = page.locator('input[name="title"]');
  const picker = page.getByRole('heading', { name: 'Media Manager', exact: true });
  const tileFor = (name: string) => page.getByRole('button').filter({ has: page.locator('[title="' + name + '"]') });
  const tile = tileFor(mediaName);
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

  const sourceFor = (doc: typeof docs[number]) => 'src/content/' + doc.type + '/en/' + doc.slug + '.md';
  const routeFor = (doc: typeof docs[number]) => '/' + doc.type + '/' + doc.slug + '/';
  const imageIn = (src: string) => page.locator('main article img[src="' + src + '"]');

  async function showPreview(doc: typeof docs[number], src: string) {
    await expect.poll(async () => {
      const res = await request.get(routeFor(doc));
      return res.ok() && (await res.text()).includes('src="' + src + '"');
    }).toBe(true);
    await page.goto(routeFor(doc), { waitUntil: 'domcontentloaded' });
    const image = imageIn(src);
    await expect(image).toBeVisible();
    await expect.poll(() => image.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);
  }

  const originalReplacement = await readFile('public' + replacementUrl);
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
    await expect.poll(() => readFile(sourceFor(doc), 'utf8')).toContain(doc.field + ': ' + mediaUrl);

    await enterEditor(page, editorRoute(doc), title);
    await expect(field.locator('img')).toHaveAttribute('src', mediaUrl);
    await showPreview(doc, mediaUrl);
    const pageImage = imageIn(mediaUrl);
    await expect.poll(() => pageImage.evaluate((el: HTMLImageElement) => [el.naturalWidth, el.naturalHeight])).toEqual(mediaDimensions);
    for (const width of [1440, 340]) {
      await page.setViewportSize({ width, height: 900 });
      await expect.poll(() => pageImage.evaluate((el: HTMLImageElement) => {
        const image = el.getBoundingClientRect();
        const article = el.closest('article')!.getBoundingClientRect();
        return {
          fits: image.width > 0 && image.left >= Math.max(0, article.left) - 1 &&
            image.right <= Math.min(document.documentElement.clientWidth, article.right) + 1,
          preservesRatio: image.height > 0 &&
            Math.abs(image.height - image.width * el.naturalHeight / el.naturalWidth) < 1,
        };
      }), { message: doc.slug + ' cover layout at viewport ' + width }).toEqual({ fits: true, preservesRatio: true });
    }
    await page.setViewportSize({ width: 1440, height: 900 });
  }

  // Change the selected file on the article, not the shared file itself.
  const [article, news] = docs;
  const newsBefore = await readFile(sourceFor(news));
  await enterEditor(page, editorRoute(article), title);
  const cover = fieldFor(article.field);
  await cover.getByRole('button').filter({ has: page.locator('img[src="' + mediaUrl + '"]') }).click();
  await expect(picker).toBeVisible();
  await tileFor(replacementName).click();
  await insert.click({ timeout: 15000 });
  await expect(picker).toBeHidden();
  await expect(cover.locator('img')).toHaveAttribute('src', replacementUrl);
  await saveDocument(page);
  await expect.poll(() => readFile(sourceFor(article), 'utf8')).toContain('cover: ' + replacementUrl);

  await enterEditor(page, editorRoute(article), title);
  await expect(cover.locator('img')).toHaveAttribute('src', replacementUrl);
  await showPreview(article, replacementUrl);
  await expect(imageIn(mediaUrl)).toHaveCount(0);
  await showPreview(news, mediaUrl);
  await expect(imageIn(replacementUrl)).toHaveCount(0);

  expect(await readFile(sourceFor(news))).toEqual(newsBefore);
  expect(await readFile('public' + replacementUrl)).toEqual(originalReplacement);
  expect(await readFile(mediaPath)).toEqual(mediaBytes);
  const publicFile = await request.get(mediaUrl);
  expect(publicFile.ok()).toBe(true);
  expect(await publicFile.body()).toEqual(mediaBytes);
});
