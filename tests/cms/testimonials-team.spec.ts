import { readFile } from 'node:fs/promises';
import { expect, test, enterEditor, saveDocument } from '../helpers/cms-browser';
import type { APIRequestContext, Locator, Page } from '@playwright/test';

const publicRoute = '/cms-widget-settings/';
const editRoute = '/admin/index.html#/collections/edit/pagesEn/cms-widget-settings';
const file = 'src/content/pages/en/cms-widget-settings.md';

async function openBlock(page: Page, label: string) {
  await enterEditor(page, editRoute, page.locator('input[name="title"]'));
  await page.locator('[data-test="list-blocks"] [aria-roledescription="sortable"]')
    .getByText('Proof — ' + label, { exact: true }).click();
}

async function savedBlock(id: string) {
  const saved = await readFile(file, 'utf8');
  return saved.split(/^  - /m).find(block => block.includes('id: ' + id));
}

async function showSaved(page: Page, request: APIRequestContext, text: string) {
  await expect.poll(async () => {
    const response = await request.get(publicRoute, { maxRedirects: 0 });
    return response.ok() && (await response.text()).includes(text);
  }, { timeout: 30000 }).toBe(true);
  expect((await page.goto(publicRoute, { waitUntil: 'domcontentloaded' }))?.ok()).toBe(true);
}

// Astro can reload the preview while Tina's saved file is being reindexed.
// Use a browser assertion that can resolve the locator across that reload
// while still checking the exact number of computed tracks.
function expectGridColumns(grid: Locator, count: number) {
  const track = String.raw`[0-9]+(?:\.[0-9]+)?px`;
  return expect(grid).toHaveCSS('grid-template-columns',
    new RegExp('^' + Array(count).fill(track).join(String.raw`\s+`) + '$'));
}

test('Testimonials switches grid to masonry and preserves nested review changes', async ({ page, request }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  const testimonials = page.locator('#cms-widget-testimonials');
  const layout = page.locator('select[name="blocks.13.layout"]');
  const columns = page.locator('input[name="blocks.13.columns"]');
  const review = page.locator('textarea[name="blocks.13.testimonialItems.0.testimonial"]');
  const rating = page.locator('input[name="blocks.13.testimonialItems.0.rating"]');
  const row = page.locator('[data-test="list-blocks.13.testimonialItems"]')
    .getByText('CMS first reviewer', { exact: true });
  const nextReview = 'CMS saved review.';

  await page.goto(publicRoute);
  await expectGridColumns(testimonials.locator('.grid'), 3);
  await expect(testimonials.getByRole('img', { name: '2 out of 5 stars' })).toBeVisible();
  await openBlock(page, 'Testimonials');
  await expect(layout).toHaveValue('grid');
  await layout.selectOption('masonry');
  await columns.fill('4');
  await row.click();
  await review.fill(nextReview);
  await rating.fill('4');
  await saveDocument(page);
  const saved = await savedBlock('cms-widget-testimonials');
  expect(saved).toMatch(/layout: masonry\b/);
  expect(saved).toMatch(/rating: 4\b/);
  expect(saved).toContain(nextReview);
  await openBlock(page, 'Testimonials');
  await expect(layout).toHaveValue('masonry');
  await expect(columns).toHaveValue('4');
  await row.click();
  await expect(review).toHaveValue(nextReview);
  await expect(rating).toHaveValue('4');

  await showSaved(page, request, nextReview);
  const masonry = testimonials.locator('.columns-1');
  await expect(masonry).toHaveCSS('column-count', '4');
  await expect(masonry.locator('blockquote')).toHaveText([nextReview, 'CMS longer review with several additional words.']);
  await expect(masonry.getByRole('img', { name: '4 out of 5 stars' })).toBeVisible();
  await expect(masonry.locator('svg[data-icon="tabler:server"]')).toHaveCount(1);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(masonry).toHaveCSS('column-count', '1');
});

test('Team saves a nested social link and image alt without changing the other member', async ({ page, request }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  const team = page.locator('#cms-widget-team');
  const grid = team.getByRole('list').first();
  const columns = page.locator('input[name="blocks.14.columns"]');
  const imageAlt = page.locator('input[name="blocks.14.members.0.imageAlt"]');
  const href = page.locator('input[name="blocks.14.members.0.socials.0.href"]');
  const label = page.locator('input[name="blocks.14.members.0.socials.0.ariaLabel"]');
  const person = page.locator('[data-test="list-blocks.14.members"]')
    .getByText('CMS example contributor', { exact: true });
  const social = page.locator('[data-test="list-blocks.14.members.0.socials"]');
  const nextLabel = 'CMS contributor profile';
  const nextAlt = 'CMS saved team image';

  await page.goto(publicRoute);
  await expectGridColumns(grid, 3);
  await expect(team.getByRole('link', { name: 'CMS contributor blog' })).toHaveAttribute('href', '/blog/');
  await openBlock(page, 'Team');
  await columns.fill('4');
  await person.click();
  await imageAlt.fill(nextAlt);
  await social.getByText('CMS contributor blog', { exact: true }).click();
  await href.fill('/about/');
  await label.fill(nextLabel);
  await saveDocument(page);
  const saved = await savedBlock('cms-widget-team');
  expect(saved).toMatch(/columns: 4\b/);
  expect(saved).toContain('ariaLabel: ' + nextLabel);
  expect(saved).toContain('href: /about/');
  await openBlock(page, 'Team');
  await expect(columns).toHaveValue('4');
  await person.click();
  await expect(imageAlt).toHaveValue(nextAlt);
  await social.getByText(nextLabel, { exact: true }).click();
  await expect(label).toHaveValue(nextLabel);
  await expect(href).toHaveValue('/about/');

  await showSaved(page, request, nextLabel);
  const link = team.getByRole('link', { name: nextLabel });
  await expect(link).toHaveAttribute('href', '/about/');
  await expectGridColumns(grid, 4);
  await expect(link).toHaveAttribute('target', '_blank');
  await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  await expect(team.getByRole('img', { name: nextAlt })).toBeVisible();
  await expect(team.getByRole('heading', { name: 'CMS example collaborator' })).toBeVisible();
  await expect(team.getByText('CMS reviewer', { exact: true })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expectGridColumns(grid, 1);
});
