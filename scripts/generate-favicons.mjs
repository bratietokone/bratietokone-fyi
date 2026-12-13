/**
 * Generate consistently sized favicon assets from the existing brand micro logo.
 *
 * Runs before dev, checks and builds; generated files are intentionally ignored
 * in Git. Editing the source PNG updates all favicon sizes automatically.
 */
import { readFile, writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const inputPath = new URL('../public/images/bratietokone_logo_micro.png', import.meta.url);
const input = await readFile(inputPath);
const meta = await sharp(input).metadata();
if (meta.format !== 'png' || !meta.width || !meta.height) {
  throw new Error('Expected public/images/bratietokone_logo_micro.png to be a valid PNG.');
}

let source = input;
if (meta.hasAlpha) {
  try {
    // Transparent margins are common in logo exports; remove only empty space.
    source = await sharp(input)
      .trim({ background: '#00000000', threshold: 8 })
      .png()
      .toBuffer();
  } catch (error) {
    // A logo without any trimmable area is still valid: keep its original bounds.
    console.warn('[favicon] trim not applicable, using original image:', String(error));
  }
}

async function render(size) {
  const padding = Math.max(1, Math.round(size * 0.06));
  const inner = size - padding * 2;
  return sharp(source)
    .resize(inner, inner, {
      fit: 'contain',
      kernel: 'lanczos3',
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .extend({
      top: padding, bottom: padding, left: padding, right: padding,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png({ compressionLevel: 9 })
    .toBuffer();
}

const sizes = [16, 32, 48, 180];
const pngs = new Map(await Promise.all(sizes.map(async (size) => [size, await render(size)])));
const out = (name) => new URL('../public/' + name, import.meta.url);

await Promise.all([
  writeFile(out('favicon-16x16.png'), pngs.get(16)),
  writeFile(out('favicon-32x32.png'), pngs.get(32)),
  writeFile(out('apple-touch-icon.png'), pngs.get(180)),
]);

// ICO format allows PNG-compressed frames. Include 16, 32 and 48px frames
// for desktop browsers, without introducing additional conversion dependencies.
const icoSizes = [16, 32, 48];
const headerSize = 6 + icoSizes.length * 16;
const header = Buffer.alloc(headerSize);
header.writeUInt16LE(0, 0); // reserved
header.writeUInt16LE(1, 2); // icon
header.writeUInt16LE(icoSizes.length, 4);
let offset = headerSize;
for (const [i, size] of icoSizes.entries()) {
  const frame = pngs.get(size);
  const p = 6 + 16 * i;
  header.writeUInt8(size, p);
  header.writeUInt8(size, p + 1);
  header.writeUInt16LE(1, p + 4); // color planes
  header.writeUInt16LE(32, p + 6); // bits per pixel
  header.writeUInt32LE(frame.length, p + 8);
  header.writeUInt32LE(offset, p + 12);
  offset += frame.length;
}
await writeFile(out('favicon.ico'), Buffer.concat([header, ...icoSizes.map((size) => pngs.get(size))]));
console.log('[favicon] Generated 16, 32, 48, 180px icons from existing micro logo.');
