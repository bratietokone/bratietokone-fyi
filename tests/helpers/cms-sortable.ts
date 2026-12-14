import { expect, type Page, type Locator } from '@playwright/test';

// The pinned Tina version attaches its DnD listeners to the grab handle,
// with a 100 ms activation delay. Wait for actual drag activation.
// @dnd-kit/core 6.3.1 also keeps its document-level click suppression
// listener for 50 ms after detach(). A human cannot normally hit Save
// that quickly, but Playwright can. Allow that documented cooldown before
// the next interaction, not a generic application-readiness sleep.
export async function moveBefore(page: Page, item: Locator, target: Locator) {
  const handle = item.locator('[class*="cursor-[grab]"]');
  await handle.scrollIntoViewIfNeeded();
  await target.scrollIntoViewIfNeeded();
  const from = await handle.boundingBox();
  const to = await target.boundingBox();
  expect(from).not.toBeNull();
  expect(to).not.toBeNull();
  await page.mouse.move(from!.x + from!.width / 2, from!.y + from!.height / 2);
  await page.mouse.down();
  try {
    await expect(item).toHaveAttribute('aria-pressed', 'true');
    await page.mouse.move(from!.x + from!.width / 2, to!.y + to!.height / 4, { steps: 15 });
  } finally {
    await page.mouse.up();
  }
  await expect(page.locator('[aria-roledescription="sortable"][aria-pressed="true"]')).toHaveCount(0);
  // Source: @dnd-kit/core@6.3.1, AbstractPointerSensor.detach().
  // Run the timer in the browser, after pointerup has been dispatched.
  await page.evaluate(() => new Promise<void>((resolve) => setTimeout(resolve, 75)));
}
