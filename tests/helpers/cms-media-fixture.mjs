import { crc32, deflateSync } from 'node:zlib';

// Deterministic wide PNG, generated only for disposable test workspaces.
export const mediaDimensions = Object.freeze([4096, 384]);
export const mediaName = 'cms-upload-probe.png';
export const mediaUrl = '/images/' + mediaName;
export const mediaPath = 'public' + mediaUrl;
export const mediaBytes = widePng(...mediaDimensions);

export const replacementName = 'hero-infrastructure_dark.png';
export const replacementUrl = '/images/' + replacementName;

export const recoveryMediaBytes = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAABgAAAAMCAIAAAD3UuoiAAAAHElEQVR4nGOQS9hGEH2ZbU4QMYwaNGrQqEH4EADWVayw3bMMGwAAAABJRU5ErkJggg==', 'base64');
export const recoveryMediaName = 'cms-media-recovery.png';
export const recoveryMediaUrl = '/images/' + recoveryMediaName;
export const recoveryMediaPath = 'public' + recoveryMediaUrl;
export const recoveryNewsPath = 'src/content/news/en/cms-media-recovery.md';
export const recoveryNewsUrl = '/news/cms-media-recovery/';

function widePng(width, height) {
  function chunk(name, data) {
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(name, 'ascii'), data]);
    const checksum = Buffer.alloc(4);
    checksum.writeUInt32BE(crc32(body));
    return Buffer.concat([length, body, checksum]);
  }

  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8; // Eight bits per channel.
  header[9] = 2; // RGB.
  const scanline = Buffer.alloc(1 + width * 3);
  scanline.fill(Buffer.from([28, 91, 166]), 1, 1 + width * 3 / 2);
  scanline.fill(Buffer.from([242, 123, 38]), 1 + width * 3 / 2);
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(Buffer.concat(Array(height).fill(scanline)))),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
