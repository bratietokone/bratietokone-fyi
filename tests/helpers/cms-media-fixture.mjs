import { crc32, deflateSync } from 'node:zlib';

// Deterministic wide PNG, generated only for disposable test workspaces.
export const mediaDimensions = Object.freeze([4096, 384]);
export const mediaName = 'cms-upload-probe.png';
export const mediaUrl = '/images/' + mediaName;
export const mediaPath = 'public' + mediaUrl;
export const mediaBytes = rgbPng(...mediaDimensions, (row) => {
  row.fill(Buffer.from([28, 91, 166]), 1, 1 + mediaDimensions[0] * 3 / 2);
  row.fill(Buffer.from([242, 123, 38]), 1 + mediaDimensions[0] * 3 / 2);
});

// Incompressible synthetic pixels exercise actual upload and response bytes.
// Dimensions alone are not a proxy for the download size.
export const transferDimensions = Object.freeze([1024, 512]);
export const transferName = 'cms-media-transfer.png';
export const transferUrl = '/images/' + transferName;
export const transferPath = 'public' + transferUrl;
export function transferPng() {
  let state = 42;
  return rgbPng(...transferDimensions, (row) => {
    for (let i = 1; i < row.length; i++) {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      row[i] = state >>> 24;
    }
  });
};

export const replacementName = 'hero-infrastructure_dark.png';
export const replacementUrl = '/images/' + replacementName;

export const recoveryMediaBytes = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAABgAAAAMCAIAAAD3UuoiAAAAHElEQVR4nGOQS9hGEH2ZbU4QMYwaNGrQqEH4EADWVayw3bMMGwAAAABJRU5ErkJggg==', 'base64');
export const recoveryMediaName = 'cms-media-recovery.png';
export const recoveryMediaUrl = '/images/' + recoveryMediaName;
export const recoveryMediaPath = 'public' + recoveryMediaUrl;
export const recoveryNewsPath = 'src/content/news/en/cms-media-recovery.md';
export const recoveryNewsUrl = '/news/cms-media-recovery/';

function rgbPng(width, height, paint) {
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
  const stride = 1 + width * 3;
  const pixels = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) paint(pixels.subarray(y * stride, (y + 1) * stride));
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(pixels)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
