import { expect, test } from '../helpers/cms-browser';

test('long card titles and visible URLs stay readable in a mixed composition', async ({ page }) => {
  const cases = [
    { id: 'cms-narrow-features', heading: /^CMSFeatureWithAnUnbrokenTechnicalIdentifier/, link: '/about/', neighbor: 'CMS normal feature' },
    { id: 'cms-narrow-projects', heading: /^CMSProjectWithAnUnbrokenTechnicalIdentifier/, link: '/publications/', neighbor: 'CMS normal project' },
  ] as const;

  for (const [width, colorScheme] of [[340, 'light'], [768, 'dark'], [1440, 'light']] as const) {
    await page.emulateMedia({ colorScheme });
    await page.setViewportSize({ width, height: 900 });
    expect((await page.goto('/cms-home-narrow/'))?.ok()).toBe(true);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    for (const fixture of cases) {
      const section = page.locator('#' + fixture.id);
      const link = section.locator('a[href="' + fixture.link + '"]');
      const heading = section.getByRole('heading', { name: fixture.heading });
      await expect(heading).toBeVisible();
      await expect(section.getByRole('heading', { name: fixture.neighbor })).toBeVisible();
      await expect(link).toBeVisible();

      // Text can be clipped by an overflow-hidden ancestor even if the body
      // itself has no horizontal scrollbar. Measure the actual rendered lines.
      const description = section.getByText(/^https:\/\/example\.invalid\/releases\/download\//);
      await expect(description).toBeVisible();
      for (const field of [heading, description]) {
        const layout = await field.evaluate((element) => {
          const box = element.getBoundingClientRect();
          const range = document.createRange();
          range.selectNodeContents(element);
          const lines = Array.from(range.getClientRects());
          return {
            lines: lines.length,
            overflow: Math.max(0, ...lines.map(line => Math.max(box.left - line.left, line.right - box.right))),
            viewportOverflow: Math.max(0, ...lines.map(line => Math.max(-line.left, line.right - document.documentElement.clientWidth))),
          };
        });
        expect(layout.lines, fixture.id + ' text lines at ' + width).toBeGreaterThan(0);
        expect(layout.overflow, fixture.id + ' text overflow at ' + width).toBeLessThanOrEqual(1);
        expect(layout.viewportOverflow, fixture.id + ' viewport overflow at ' + width).toBeLessThanOrEqual(1);
      }
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
});
