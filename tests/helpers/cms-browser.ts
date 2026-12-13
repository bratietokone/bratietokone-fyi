import { expect, test as base, type Page } from '@playwright/test';

const allowedPorts = new Set(['4329', '4401']);

function localEndpoint(raw: string) {
  const url = new URL(raw);
  return ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) &&
    allowedPorts.has(url.port);
}

export const test = base.extend<{ localBrowser: void }>({
  localBrowser: [async ({ context }, use) => {
    await context.route('**/*', (route) => {
      const url = new URL(route.request().url());
      return localEndpoint(url.href) || ['data:', 'blob:'].includes(url.protocol)
        ? route.continue() : route.abort();
    });
    await context.routeWebSocket('**/*', (socket) => {
      if (localEndpoint(socket.url())) socket.connectToServer();
      else socket.close();
    });
    await use();
  }, { auto: true }],
});

export async function enterEditor(page: Page, route: string, ready: ReturnType<Page['locator']>) {
  const current = new URL(page.url());
  if (current.pathname + current.hash === route) {
    await page.reload({ waitUntil: 'domcontentloaded' });
  } else {
    await page.goto(route, { waitUntil: 'domcontentloaded' });
  }
  const enter = page.locator('button[data-test="enter-edit-mode"]');
  await expect(ready.or(enter).first()).toBeVisible({ timeout: 60000 });
  if (await enter.isVisible()) await enter.click();
  await expect(ready).toBeVisible({ timeout: 60000 });
}

export async function saveDocument(page: Page) {
  const save = page.getByRole('button', { name: 'Save', exact: true });
  await expect(save).toBeEnabled();
  const mutation = page.waitForResponse((response) => {
    if (!localEndpoint(response.url()) || new URL(response.url()).pathname !== '/graphql' ||
        response.request().method() !== 'POST') return false;
    try {
      return /\bmutation\b/i.test(response.request().postDataJSON().query ?? '');
    } catch {
      return false;
    }
  }, { timeout: 30000 });
  await save.click();
  const response = await mutation;
  expect(response.ok(), 'GraphQL save HTTP status').toBe(true);
  const result = await response.json();
  expect(result.errors ?? [], 'GraphQL save errors').toEqual([]);
  expect(result.data).toBeTruthy();
}

export { expect };
