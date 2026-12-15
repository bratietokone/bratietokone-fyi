// Shared by Tina, Astro and the offline asset check. No filesystem access.
export const attachmentSuffixes = Object.freeze([
  '.txt', '.md', '.csv', '.json', '.toml', '.yaml', '.yml', '.ini', '.conf',
  '.sh', '.py', '.rs', '.patch', '.diff', '.pdf', '.zip', '.tar.gz',
]);

/** @param {unknown} value @returns {value is string} */
export function isAttachmentPath(value) {
  if (typeof value !== 'string' || value.length > 240 || !value.startsWith('/downloads/')) return false;
  const parts = value.slice('/downloads/'.length).split('/');
  const name = parts.pop() ?? '';
  // Literal ASCII paths; no decoding, hidden files, dot directories,
  // query strings, escaping, whitespace, or remote URLs.
  return parts.every(part => /^[a-zA-Z0-9][a-zA-Z0-9_-]*$/.test(part)) &&
    /^[a-zA-Z0-9][a-zA-Z0-9._-]*[a-zA-Z0-9]$/.test(name) &&
    !name.includes('..') &&
    attachmentSuffixes.some(suffix => name.toLowerCase().endsWith(suffix));
}
