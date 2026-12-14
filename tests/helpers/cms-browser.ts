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
  // Tear down the previous document (including its HMR connection and Tina
  // hash router) before entering another editor route. A fragment-only goto
  // may otherwise retain an in-flight transition or a stale form.
  const navigation = { waitUntil: 'domcontentloaded' as const, timeout: 30000 };
  try {
    await page.goto('about:blank', { waitUntil: 'commit', timeout: 15000 });
    const response = await page.goto(route, navigation);
    expect(response?.ok(), 'Editor document HTTP status').toBe(true);
    const enter = page.locator('button[data-test="enter-edit-mode"]');
    await expect(ready.or(enter).first()).toBeVisible({ timeout: 60000 });
    if (await enter.isVisible()) await enter.click({ timeout: 15000 });
    await expect(ready).toBeVisible({ timeout: 60000 });
    await page.waitForURL((url) => url.pathname + url.hash === route,
      { waitUntil: 'domcontentloaded', timeout: 15000 });
  } catch (error) {
    const current = new URL(page.url());
    console.error('[cms] Editor navigation failed:', JSON.stringify({
      expected: route, actual: current.pathname + current.hash,
    }));
    throw error;
  }
}

// Tina's create form schedules navigation to the collection after the
// GraphQL mutation succeeds. Wait for that navigation before opening the
// new record, otherwise the delayed redirect can replace the edit route.
export async function waitForCreatedDocumentList(page: Page, collection: string) {
  await page.waitForURL((url) => url.hash === '#/collections/' + collection, { timeout: 15000 });
}

export async function saveDocument(page: Page) {
  const save = page.getByRole('button', { name: 'Save', exact: true });
  await expect(save).toBeEnabled();
  // Report only request types/status and UI state, not payloads or headers.
  const traffic: Array<{ phase: string; detail: string }> = [];
  const isGraphQL = (url: string) => localEndpoint(url) && new URL(url).pathname === '/graphql';
  const onRequest = (request: import('@playwright/test').Request) => {
    if (isGraphQL(request.url())) traffic.push({ phase: 'request', detail: request.method() });
  };
  const onResponse = (response: import('@playwright/test').Response) => {
    if (isGraphQL(response.url())) traffic.push({ phase: 'response', detail: String(response.status()) });
  };
  const onFailure = (request: import('@playwright/test').Request) => {
    if (isGraphQL(request.url())) traffic.push({ phase: 'failed', detail: request.failure()?.errorText ?? 'unknown' });
  };
  page.on('request', onRequest);
  page.on('response', onResponse);
  page.on('requestfailed', onFailure);
  try {
    const [response] = await Promise.all([
      page.waitForResponse((response) => {
        if (!isGraphQL(response.url()) || response.request().method() !== 'POST') return false;
        try {
          return /\bmutation\b/i.test(response.request().postDataJSON().query ?? '');
        } catch {
          return false;
        }
      }, { timeout: 30000 }),
      save.click(),
    ]);
    expect(response.ok(), 'GraphQL save HTTP status').toBe(true);
    const result = await response.json();
    expect(result.errors ?? [], 'GraphQL save errors').toEqual([]);
    expect(result.data).toBeTruthy();
  } catch (error) {
    const ui = await page.evaluate(() => ({
      alerts: Array.from(document.querySelectorAll('[role="alert"], [aria-invalid="true"]'))
        .filter((element) => element.getBoundingClientRect().width > 0)
        .map((element) => ({
          tag: element.tagName,
          role: element.getAttribute('role'),
          name: element.getAttribute('name'),
          invalid: element.getAttribute('aria-invalid'),
        })),
      activeDrag: document.querySelectorAll('[aria-roledescription="sortable"][aria-pressed="true"]').length,
      saveButtons: Array.from(document.querySelectorAll('button'))
        .filter((button) => button.textContent?.trim() === 'Save')
        .map((button) => ({ disabled: button.disabled, ariaDisabled: button.getAttribute('aria-disabled') })),
    })).catch(() => null);
    console.error('[cms] Save diagnostics:', JSON.stringify({ traffic, ui }));
    throw error;
  } finally {
    page.off('request', onRequest);
    page.off('response', onResponse);
    page.off('requestfailed', onFailure);
  }
}

export { expect };
