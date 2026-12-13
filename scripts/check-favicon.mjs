import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';

const pngSignature = [137, 80, 78, 71, 13, 10, 26, 10];
async function png(filename, expectedSize) {
  const bytes = await readFile(new URL('../public/' + filename, import.meta.url));
  assert.ok(pngSignature.every((byte, i) => bytes[i] === byte), filename + ' is not a PNG');
  assert.equal(bytes.readUInt32BE(16), expectedSize, filename + ' has wrong width');
  assert.equal(bytes.readUInt32BE(20), expectedSize, filename + ' has wrong height');
  assert.ok(bytes.length < 100_000, filename + ' is unexpectedly large');
  return bytes;
}

const source = await readFile(new URL('../public/images/bratietokone_logo_micro.png', import.meta.url));
assert.ok(pngSignature.every((byte, i) => source[i] === byte), 'Original brand micro logo must remain a PNG');

await Promise.all([
  png('favicon-16x16.png', 16),
  png('favicon-32x32.png', 32),
  png('apple-touch-icon.png', 180),
]);

const ico = await readFile(new URL('../public/favicon.ico', import.meta.url));
assert.equal(ico.readUInt16LE(0), 0);
assert.equal(ico.readUInt16LE(2), 1);
assert.equal(ico.readUInt16LE(4), 3);
for (const [i, size] of [16, 32, 48].entries()) {
  const start = 6 + i * 16;
  assert.equal(ico.readUInt8(start), size);
  assert.equal(ico.readUInt8(start + 1), size);
  const length = ico.readUInt32LE(start + 8);
  const offset = ico.readUInt32LE(start + 12);
  assert.ok(offset + length <= ico.length && length > 0, 'ICO frame must lie within file');
  assert.ok(pngSignature.every((byte, n) => ico[offset + n] === byte), 'ICO frame is not PNG encoded');
}
assert.ok((await stat(new URL('../public/favicon.ico', import.meta.url))).size < 100_000);

const layout = await readFile(new URL('../src/layouts/BaseLayout.astro', import.meta.url), 'utf8');
for (const filename of ['favicon.ico', 'favicon-16x16.png', 'favicon-32x32.png', 'apple-touch-icon.png']) {
  assert.ok(layout.includes('href="/' + filename + '"'), filename + ' is not linked in BaseLayout');
}
assert.ok(layout.includes('rel="apple-touch-icon"'));
console.log('Favicon checks: optimized square PNGs, 3-frame ICO and global head links OK');
