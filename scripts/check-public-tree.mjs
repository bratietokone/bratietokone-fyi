import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';

const tracked = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' })
  .split('\0').filter(Boolean);
const issues = [];

const sensitiveName = /(?:^|\/)(?:\.ssh\/|docs\/private\/|\.local\/|id_rsa(?:\.pub)?$|id_ed25519(?:\.pub)?$|known_hosts$|authorized_keys$)|\.(?:pem|key|p12|pfx|kdbx)$/i;
const secretPatterns = [
  ['private key', /-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----/],
  ['GitHub token', /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,})\b/],
  ['AWS access key', /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/],
  ['npm token', /\bnpm_[A-Za-z0-9]{30,}\b/],
  ['Slack token', /\bxox[baprs]-[A-Za-z0-9-]{15,}\b/],
  ['API key', /\bsk-[A-Za-z0-9_-]{24,}\b/],
];

function isExampleAddress(address) {
  const [a, b, c] = address.split('.').map(Number);
  return a === 127 || address === '0.0.0.0' ||
    (a === 192 && b === 0 && c === 2) ||
    (a === 198 && b === 51 && c === 100) ||
    (a === 203 && b === 0 && c === 113);
}

for (const path of tracked) {
  const basename = path.split('/').at(-1);
  if (sensitiveName.test(path) ||
      (basename.startsWith('.env') && basename !== '.env.example') ||
      (path.startsWith('public/admin/') && basename !== '.gitignore')) {
    issues.push([path, 'sensitive or generated filename']);
    continue;
  }

  const bytes = await readFile(path);
  if (bytes.includes(0)) continue; // Binary assets require separate review.
  const text = bytes.toString('utf8');
  for (const [label, pattern] of secretPatterns) {
    if (pattern.test(text)) issues.push([path, label]);
  }

  // Infrastructure documentation and workflow files must use placeholders.
  // Editorial networking articles are not subject to this address rule.
  if (path === 'docs/vps-deploy.md' || path.startsWith('.github/workflows/')) {
    for (const address of text.match(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g) ?? []) {
      if (address.split('.').every(part => Number(part) <= 255) && !isExampleAddress(address)) {
        issues.push([path, 'non-example IPv4 address']);
        break;
      }
    }
  }
}

if (issues.length) {
  for (const [path, reason] of issues) console.error('[public-tree] ' + path + ': ' + reason);
  process.exitCode = 1;
} else {
  console.log('[public-tree] checked ' + tracked.length + ' tracked paths; no configured patterns matched');
}
