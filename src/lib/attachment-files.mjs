import { lstat, realpath, readdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { isAttachmentPath } from './attachment-path.mjs';

/** @typedef {{path: string, label?: string | null, description?: string | null}} Attachment */
/** @typedef {{href: string, name: string, label: string, description: string, size: number}} ResolvedAttachment */

/** @param {string} path @param {boolean} directory */
async function regular(path, directory) {
  const info = await lstat(path);
  if (!(directory ? info.isDirectory() : info.isFile()) || await realpath(path) !== path) {
    throw new Error('Unexpected attachment path type: ' + path);
  }
  return info;
}

/** @param {string} root */
async function downloadRoot(root) {
  const canonical = await realpath(resolve(root));
  const publicDir = join(canonical, 'public');
  await regular(publicDir, true);
  const downloads = join(publicDir, 'downloads');
  await regular(downloads, true);
  return downloads;
}

/** @param {string} root @param {readonly Attachment[]} attachments @returns {Promise<ResolvedAttachment[]>} */
export async function resolveAttachments(root, attachments) {
  if (!attachments.length) return [];
  const downloads = await downloadRoot(root);
  const seen = new Set();
  const results = [];
  for (const attachment of attachments) {
    const href = attachment.path;
    if (!isAttachmentPath(href) || seen.has(href)) throw new Error('Invalid or duplicate attachment path: ' + href);
    seen.add(href);
    const parts = href.slice('/downloads/'.length).split('/');
    const name = parts.pop() ?? '';
    let directory = downloads;
    for (const part of parts) {
      directory = join(directory, part);
      await regular(directory, true);
    }
    const info = await regular(join(directory, name), false);
    results.push({ href, name, label: attachment.label?.trim() || name,
      description: attachment.description?.trim() || '', size: info.size });
  }
  return results;
}

/** Validate every public download, including unreferenced files.
 * @param {string} root @returns {Promise<number>}
 */
export async function checkAttachmentTree(root) {
  const downloads = await downloadRoot(root);
  let count = 0;
  /** @param {string} directory @param {string} relative */
  async function walk(directory, relative) {
    for (const name of await readdir(directory)) {
      const file = join(directory, name);
      const info = await lstat(file);
      if (relative === '' && name === '.gitkeep' && info.isFile() && info.size === 0) continue;
      const path = relative + '/' + name;
      if (info.isDirectory()) {
        if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/.test(name)) throw new Error('Invalid attachment directory: ' + path);
        await regular(file, true);
        await walk(file, path);
      } else {
        if (!isAttachmentPath('/downloads' + path)) throw new Error('Invalid public attachment: ' + path);
        await regular(file, false);
        count++;
      }
    }
  }
  await walk(downloads, '');
  return count;
}
