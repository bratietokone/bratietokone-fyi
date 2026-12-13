import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { preparePublicBuild } from './public-build.mjs';

const host = '127.0.0.1';
const port = 41731;
const { root, cleanup } = await preparePublicBuild();
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.xml': 'application/xml',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};
const status = (res, code) => { res.writeHead(code); res.end(); };

async function serve(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return status(res, 405);
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url ?? '/', 'http://' + host).pathname);
  } catch {
    return status(res, 400);
  }
  if (pathname === '/__test_ready__') return status(res, 200);
  if (pathname.includes(String.fromCharCode(0)) || pathname.includes(String.fromCharCode(92))) {
    return status(res, 400);
  }

  let file = resolve(root, '.' + pathname);
  const rel = relative(root, file);
  if (rel === '..' || rel.startsWith('..' + sep) || isAbsolute(rel)) return status(res, 403);
  try {
    let info = await stat(file);
    if (info.isDirectory()) {
      file = join(file, 'index.html');
      info = await stat(file);
    }
    if (!info.isFile()) return status(res, 404);
    res.writeHead(200, {
      'Content-Type': mime[extname(file).toLowerCase()] ?? 'application/octet-stream',
      'Content-Length': info.size,
      'Cache-Control': 'no-store',
    });
    if (req.method === 'HEAD') return res.end();
    createReadStream(file).on('error', () => res.destroy()).pipe(res);
  } catch (error) {
    if (res.headersSent) return res.destroy();
    return status(res, ['ENOENT', 'ENOTDIR'].includes(error.code) ? 404 : 500);
  }
}

const server = createServer((req, res) => {
  serve(req, res).catch(() => {
    if (res.headersSent) res.destroy();
    else status(res, 500);
  });
});

try {
  await new Promise((done, reject) => {
    server.once('error', reject);
    server.listen(port, host, done);
  });
} catch (error) {
  await cleanup();
  throw error;
}

let stopping = false;
function shutdown() {
  if (stopping) return;
  stopping = true;
  server.close(() => {
    cleanup().catch((error) => {
      console.error(error.message);
      process.exitCode = 1;
    });
  });
  server.closeAllConnections();
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
console.log('Public build test server ready on http://' + host + ':' + port);
