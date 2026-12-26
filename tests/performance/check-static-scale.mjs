import assert from 'node:assert/strict';
import { readFile, readdir, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { createCmsWorkspace } from '../helpers/cms-workspace.mjs';
import { createProcessGroup } from '../helpers/cms-processes.mjs';
import { installVisualFixture } from '../helpers/visual-fixture.mjs';
import { scaleSlug, scales, writeScaleFixture } from './scale-fixture.mjs';

// On Linux ru_maxrss for RUSAGE_CHILDREN is the largest child's high-water
// RSS in KiB, not the sum of concurrent processes. A fresh process measures each build.
const measure = `
import resource, subprocess, sys
result = subprocess.run(sys.argv[2:])
if result.returncode == 0:
    with open(sys.argv[1], 'w', encoding='utf-8') as output:
        print(resource.getrusage(resource.RUSAGE_CHILDREN).ru_maxrss, file=output)
sys.exit(result.returncode if result.returncode >= 0 else 128 - result.returncode)
`;

async function outputStats(directory) {
  const result = { htmlPages: 0, outputBytes: 0, assetBytes: 0 };
  for (const entry of await readdir(directory, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const file = join(entry.parentPath, entry.name);
    const { size } = await stat(file);
    if (entry.name === 'index.html') result.htmlPages++;
    if (file.startsWith(join(directory, '_astro') + '/')) result.assetBytes += size;
    result.outputBytes += size;
  }
  return result;
}

assert.equal(process.platform, 'linux', 'Static scale benchmark requires Linux and Python 3');
const workspace = await createCmsWorkspace();
const group = createProcessGroup(workspace);
const interrupt = () => group.interrupt();
process.on('SIGINT', interrupt);
process.on('SIGTERM', interrupt);
try {
  const env = { ASTRO_TELEMETRY_DISABLED: '1' };
  const dist = join(workspace.directory, 'dist');
  const rss = join(workspace.root, 'build-rss-kib');
  await group.run('python3', ['--version']);
  await group.run('npm', ['ci', '--no-audit', '--no-fund'], env);
  await group.run('npm', ['run', 'ensure:astrowind'], env);
  await installVisualFixture(workspace);

  const rows = [];
  for (const counts of scales) {
    await writeScaleFixture(workspace, counts);
    for (const path of ['dist', '.astro', 'node_modules/.astro', 'node_modules/.vite']) {
      await rm(join(workspace.directory, path), { recursive: true, force: true });
    }
    await rm(rss, { force: true });
    const start = performance.now();
    await group.run('python3', ['-c', measure, rss, 'npm', 'run', 'build'], env);
    const seconds = +((performance.now() - start) / 1000).toFixed(2);
    const rssKiB = Number((await readFile(rss, 'utf8')).trim());
    assert.ok(Number.isSafeInteger(rssKiB) && rssKiB > 0, 'Missing peak RSS measurement');
    const blog = await readFile(join(dist, 'blog/index.html'));
    const html = blog.toString('utf8');
    const expectedRows = counts.articles + counts.news;
    assert.equal([...html.matchAll(/ data-blog-search="/g)].length, expectedRows, 'Missing search rows');
    for (const [kind, count] of Object.entries(counts)) {
      const id = scaleSlug(kind, count);
      const sample = await readFile(join(dist, kind, id, 'index.html'), 'utf8');
      assert.ok(sample.includes('Fixture ' + id), 'Missing fixture content: ' + id);
      if (kind !== 'projects') assert.ok(html.includes('/' + kind + '/' + id + '/'), 'Missing Blog link: ' + id);
    }
    const stats = await outputStats(dist);
    assert.equal(stats.htmlPages, 6 + counts.projects + expectedRows, 'Unexpected number of published HTML pages');
    rows.push({ ...counts, seconds, rssKiB, ...stats, blogBytes: blog.length, blogGzipBytes: gzipSync(blog).length });
  }
  console.log(JSON.stringify({ node: process.version, revision: workspace.revision, rows }, null, 2));
} finally {
  try {
    await group.cleanup();
  } finally {
    process.removeListener('SIGINT', interrupt);
    process.removeListener('SIGTERM', interrupt);
    await workspace.cleanup();
  }
}
