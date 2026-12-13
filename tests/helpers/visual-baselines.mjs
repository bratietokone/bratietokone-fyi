import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { lstat, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { platform, arch, release } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const approved = join(root, 'tests/visual-baselines');
const candidates = join(root, 'test-results/visual-candidates');
const scenarios = JSON.parse(await readFile(join(root, 'tests/visual/scenarios.json'), 'utf8'));
const names = scenarios.viewports.flatMap(({ name: size }) =>
  scenarios.themes.flatMap((theme) =>
    scenarios.routes.map(({ name }) => [name, size, theme].join('-') + '.png')));
names.push(...scenarios.themes.map((theme) => 'home-mobile-' + theme + '-menu-open.png'));
names.sort();
assert.equal(new Set(names).size, names.length);

const action = process.argv[2];
if (['clean-candidates', 'seal-candidates', 'verify-approved'].includes(action)) {
  const marker = JSON.parse(await readFile(join(root, 'dist/.visual-fixture.json'), 'utf8'));
  assert.equal(marker.kind, 'fixed-visual-fixture', 'Build the isolated visual fixture first');
  assert.match(marker.sourceCommit, /^[0-9a-f]{40}$/);
}

async function hashes(directory) {
  const actual = (await readdir(directory)).filter((name) => name.endsWith('.png')).sort();
  assert.deepEqual(actual, names, 'Missing or unexpected visual baseline PNGs');
  const files = {};
  for (const name of names) {
    const path = join(directory, name);
    assert.ok((await lstat(path)).isFile(), 'Expected a regular PNG file: ' + name);
    const bytes = await readFile(path);
    assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', 'Invalid PNG: ' + name);
    files[name] = createHash('sha256').update(bytes).digest('hex');
  }
  return files;
}

async function browserProvenance() {
  const pkg = JSON.parse(await readFile(join(root, 'node_modules/@playwright/test/package.json'), 'utf8'));
  const browsers = JSON.parse(await readFile(join(root, 'node_modules/playwright-core/browsers.json'), 'utf8'));
  const chromium = browsers.browsers.filter(({ name }) => name === 'chromium' || name === 'chromium-headless-shell');
  return { playwright: pkg.version, chromium };
}

switch (action) {
  case 'clean-candidates':
    // This is the only recursive removal; never remove approved images.
    await rm(candidates, { recursive: true, force: true });
    break;
  case 'seal-candidates': {
    const files = await hashes(candidates);
    const provenance = {
      schema: 1,
      sourceCommit: JSON.parse(await readFile(join(root, 'dist/.visual-fixture.json'), 'utf8')).sourceCommit,
      ...await browserProvenance(),
      platform: platform(),
      arch: arch(),
      kernel: release(),
      osRelease: await readFile('/etc/os-release', 'utf8').catch(() => ''),
      runnerImage: process.env.ImageOS ?? '',
      runnerImageVersion: process.env.ImageVersion ?? '',
      files,
    };
    await writeFile(join(candidates, 'manifest.json'), JSON.stringify(provenance, null, 2) + '\n');
    console.log('[visual] ' + names.length + ' repeatable candidate PNGs sealed; human review required');
    break;
  }
  case 'verify-approved': {
    const manifest = JSON.parse(await readFile(join(approved, 'manifest.json'), 'utf8'));
    assert.equal(manifest.schema, 1);
    assert.match(manifest.sourceCommit, /^[0-9a-f]{40}$/);
    assert.equal(manifest.platform, platform(), 'Approved baseline OS differs');
    assert.equal(manifest.arch, arch(), 'Approved baseline architecture differs');
    const current = await browserProvenance();
    assert.equal(manifest.playwright, current.playwright, 'Review baselines after Playwright update');
    assert.deepEqual(manifest.chromium, current.chromium, 'Review baselines after Chromium update');
    assert.deepEqual(manifest.files, await hashes(approved), 'Approved baseline hashes do not match');
    console.log('[visual] ' + names.length + ' approved baseline PNGs verified');
    break;
  }
  default:
    throw new Error('Expected clean-candidates, seal-candidates or verify-approved');
}
