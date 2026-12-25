import { execFileSync } from 'node:child_process';
import { readFile, stat } from 'node:fs/promises';
import { enterEditor, expect, test } from '../helpers/cms-browser';
import {
  recoveryMediaBytes, recoveryMediaName, recoveryMediaPath, recoveryMediaUrl, recoveryNewsPath, recoveryNewsUrl,
} from '../helpers/cms-media-fixture.mjs';

test('restore only the image after native deletion leaves a published reference', async ({ page, request }) => {
  test.setTimeout(150000);
  const bytes = await readFile(recoveryMediaPath);
  const news = await readFile(recoveryNewsPath);
  expect(bytes).toEqual(recoveryMediaBytes);
  expect(news.toString()).toContain('image: ' + recoveryMediaUrl);
  expect(execFileSync('git', ['show', 'HEAD:' + recoveryMediaPath])).toEqual(bytes);
  expect(execFileSync('git', ['remote'], { encoding: 'utf8' })).toBe('');

  const asset = () => request.get(recoveryMediaUrl, { maxRedirects: 0 });
  async function expectLiveImage() {
    await expect.poll(async () => (await asset()).status()).toBe(200);
    expect(await (await asset()).body()).toEqual(bytes);
    const response = await page.goto(recoveryNewsUrl, { waitUntil: 'domcontentloaded' });
    expect(response?.status()).toBe(200);
    const image = page.locator('main article img[src="' + recoveryMediaUrl + '"]');
    await expect(image).toBeVisible();
    await expect.poll(() => image.evaluate((img: HTMLImageElement) => [img.naturalWidth, img.naturalHeight])).toEqual([24, 12]);
  }

  const tile = page.getByRole('button').filter({ has: page.locator('[title="' + recoveryMediaName + '"]') });
  const openLibrary = () => enterEditor(page, '/admin/index.html#/screens/media_manager', tile);
  const remove = page.getByRole('button', { name: 'Delete', exact: true });
  const modal = page.locator('#modal-root');
  const prompt = modal.getByText('Are you sure you want to delete ' + recoveryMediaName + '?', { exact: true });

  await expectLiveImage();
  await openLibrary();
  await tile.click();
  await remove.click({ timeout: 15000 });
  await expect(prompt).toBeVisible();
  await modal.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(prompt).toBeHidden();
  expect(await readFile(recoveryMediaPath)).toEqual(bytes);

  await remove.click({ timeout: 15000 });
  await expect(prompt).toBeVisible();
  await modal.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(prompt).toBeHidden();
  await expect(stat(recoveryMediaPath)).rejects.toMatchObject({ code: 'ENOENT' });

  try {
    await expect.poll(async () => (await asset()).status()).toBe(404);
    const response = await request.get(recoveryNewsUrl, { maxRedirects: 0 });
    expect(response.status()).toBe(200);
    expect(await response.text()).toContain('src="' + recoveryMediaUrl + '"');
    expect(await readFile(recoveryNewsPath)).toEqual(news);
  } finally {
    // Restore only the missing synthetic asset from the test checkout's
    // baseline. Never reset a publication or replace a competing file.
    await expect(stat(recoveryMediaPath)).rejects.toMatchObject({ code: 'ENOENT' });
    execFileSync('git', ['restore', '--source=HEAD', '--worktree', '--', recoveryMediaPath]);
  }

  expect(await readFile(recoveryMediaPath)).toEqual(bytes);
  expect(await readFile(recoveryNewsPath)).toEqual(news);
  await expectLiveImage();
  await openLibrary();
  await expect(tile).toBeVisible();
});
