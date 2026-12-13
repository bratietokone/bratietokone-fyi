import { test as base, expect } from '@playwright/test';

export const publishedRoutes = ['/', '/projects/', '/publications/', '/services/', '/about/'] as const;

// Apply the same network and runtime checks to every browser scenario.
export const test = base.extend<{ browserGuard: void }>({
  browserGuard: [async ({ context, page, baseURL }, use) => {
    if (!baseURL) throw new Error('A loopback test baseURL is required');
    const origin = new URL(baseURL).origin;
    if (new URL(origin).hostname !== '127.0.0.1') {
      throw new Error('Public browser tests require the local test server');
    }
    const errors: string[] = [];
    await context.route('**/*', (route) =>
      new URL(route.request().url()).origin === origin
        ? route.continue()
        : route.abort(),
    );
    page.on('pageerror', (error) => errors.push('Uncaught browser error: ' + error.message));
    page.on('response', (response) => {
      if (new URL(response.url()).origin === origin && response.status() >= 400) {
        errors.push('Local HTTP ' + response.status() + ': ' + new URL(response.url()).pathname);
      }
    });

    await use();

    expect(errors, 'Unexpected browser errors or local HTTP failures').toEqual([]);
  }, { auto: true }],
});

export { expect };
