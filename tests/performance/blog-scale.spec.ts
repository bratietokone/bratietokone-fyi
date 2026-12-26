import { availableParallelism, cpus, platform, release, arch } from 'node:os';
import type { Locator, Page } from '@playwright/test';
import { expect, test } from '../helpers/public-browser';
import { scales, scaleSlug } from './scale-fixture.mjs';

function selectedScale() {
  const scale = scales.find(({ articles }) => String(articles) === process.env.BLOG_SCALE_ARTICLES);
  if (!scale) throw new Error('Missing valid isolated Blog scale');
  return scale;
}
const counts = selectedScale();

type Mark = 'ready' | 'search' | 'noMatches' | 'reset';
declare global {
  interface Window {
    blogScaleMarks: Partial<Record<Mark, number>>;
  }
}

async function afterAction(page: Page, target: Locator, event: 'input' | 'click', mark: Mark, action: () => Promise<void>) {
  await target.evaluate((element, { event, mark }) => {
    element.addEventListener(event, () => {
      const start = performance.now();
      requestAnimationFrame(() => requestAnimationFrame(() => {
        window.blogScaleMarks[mark] = performance.now() - start;
      }));
    }, { capture: true, once: true });
  }, { event, mark });
  await action();
  const result = await page.waitForFunction((mark) => window.blogScaleMarks[mark], mark);
  return await result.jsonValue() as number;
}

async function sample(page: Page, expectedRows: number) {
  await page.addInitScript(() => {
    window.blogScaleMarks = {};
    const inspect = () => {
      const controls = document.querySelector<HTMLElement>('[data-blog-controls]');
      if (!controls || controls.hidden) {
        requestAnimationFrame(inspect);
      } else {
        requestAnimationFrame(() => requestAnimationFrame(() => {
          window.blogScaleMarks.ready = performance.now();
        }));
      }
    };
    requestAnimationFrame(inspect);
  });
  const response = await page.goto('/blog/', { waitUntil: 'load' });
  expect(response?.status()).toBe(200);
  const controls = page.locator('[data-blog-controls]');
  const query = controls.getByRole('searchbox');
  const reset = controls.getByRole('button', { name: 'Clear filters' });
  const rows = page.locator('[data-blog-entries] [data-blog-kind]');
  const visible = rows.filter({ visible: true });
  const status = page.locator('[data-blog-no-matches]');
  await expect(query).toBeVisible();
  await expect(rows).toHaveCount(expectedRows);
  await expect(visible).toHaveCount(expectedRows);
  const startup = await page.waitForFunction(() => {
    const ready = window.blogScaleMarks.ready;
    const paint = performance.getEntriesByName('first-contentful-paint')[0]?.startTime;
    return ready !== undefined && paint !== undefined && { ready, paint };
  });
  const { ready, paint } = await startup.jsonValue() as { ready: number; paint: number };

  // The ten 0010–0019 rows share this prefix before the final key.
  const slug = scaleSlug('articles', 13);
  await query.pressSequentially(slug.slice(0, -1));
  await expect(visible).toHaveCount(10);
  const search = await afterAction(page, query, 'input', 'search', () => query.press(slug.slice(-1)));
  await expect(visible).toHaveCount(1);
  await expect(visible.getByRole('link')).toHaveAttribute('href', '/articles/' + slug + '/');
  const noMatches = await afterAction(page, query, 'input', 'noMatches', () => query.press('z'));
  await expect(visible).toHaveCount(0);
  await expect(status).toBeVisible();
  const resetMs = await afterAction(page, reset, 'click', 'reset', () => reset.click());
  await expect(query).toHaveValue('');
  await expect(visible).toHaveCount(expectedRows);
  await expect(status).toBeHidden();
  return { fcpMs: paint, controlsMs: ready, searchMs: search, noMatchesMs: noMatches, resetMs };
}

function summarize(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  const round = (n: number) => +n.toFixed(1);
  return { median: round(sorted[Math.floor(sorted.length / 2)]), min: round(sorted[0]!), max: round(sorted.at(-1)!) };
}

// Each test gets a fresh context. Keep all samples for one scale in one worker.
test.describe.configure({ mode: 'serial' });
const results: Awaited<ReturnType<typeof sample>>[] = [];
for (const run of [1, 2, 3]) {
  test('cold Blog visit and search sample ' + run, async ({ page, browser }, testInfo) => {
    const current = await sample(page, counts.articles + counts.news);
    results.push(current);
    console.log('[blog scale] sample ' + run + ' ' + JSON.stringify(current));
    if (run === 3) {
      expect(results).toHaveLength(3);
      console.log('[blog scale] ' + JSON.stringify({
        ...counts, rows: counts.articles + counts.news, node: process.version,
        browser: browser.version(), os: platform() + ' ' + release() + ' ' + arch(),
        cpu: cpus()[0]?.model, availableParallelism: availableParallelism(),
        viewport: testInfo.project.use.viewport, samples: results.length,
        ms: Object.fromEntries(Object.keys(current).map((metric) => [
          metric, summarize(results.map((result) => result[metric as keyof typeof current])),
        ])),
      }));
    }
  });
}
