import { expect, test } from '../helpers/cms-browser';

const editions = [
  { prefix: '', lead: 'Synthetic author blog', project: 'CMS mini-site', projectSlug: 'cms-mini',
    active: 'CMS older article', topic: 'Engineering', tone: 'light', width: 1440 },
  { prefix: '/ru', lead: 'Тестовый авторский блог', project: 'Русский мини-сайт', projectSlug: 'cms-russian-mini',
    active: 'CMS Russian article', topic: 'Инженерия', tone: 'dark', width: 390 },
] as const;

for (const edition of editions) {
  test('synthetic homepage composition works end to end: ' + edition.lead, async ({ page, request }) => {
    await page.emulateMedia({ colorScheme: edition.tone });
    await page.setViewportSize({ width: edition.width, height: 900 });
    const path = edition.prefix + '/cms-home-composition/';
    const response = await page.goto(path);
    expect(response?.ok()).toBe(true);
    const main = page.locator('main');
    const hero = main.getByRole('heading', { name: edition.lead, exact: true });
    const projects = main.locator('#cms-home-projects');
    const publications = main.locator('#cms-home-publications');
    const topics = main.locator('#cms-home-categories');
    const support = main.locator('#cms-home-support');

    await expect(hero).toBeVisible();
    await expect(projects.locator('a[href="' + edition.prefix + '/projects/' + edition.projectSlug + '/"]')).toBeVisible();
    await expect(publications.getByRole('link', { name: edition.active })).toBeVisible();
    await expect(publications).not.toContainText(/CMS.*(archive|draft|taxonomy)/i);
    const topic = topics.getByRole('link', { name: new RegExp(edition.topic) });
    await expect(topic).toHaveAttribute('href', edition.prefix + '/blog/category/engineering/');
    await expect(topics).not.toContainText('CMS hidden topic');
    if (edition.prefix) {
      // The fixture only enables block placement in English; footer
      // availability must not create an empty/foreign-language block here.
      await expect(support).toHaveCount(0);
    } else {
      await expect(support.locator('a[href="https://example.invalid/support-shared"]')).toBeVisible();
      await expect(support.locator('a[href="https://example.invalid/support-disabled"]')).toHaveCount(0);
    }
    const ids = await main.locator('section[id^="cms-home-"]').evaluateAll(sections => sections.map(section => section.id));
    expect(ids).toEqual(['cms-home-projects', 'cms-home-publications', 'cms-home-categories', ...(!edition.prefix ? ['cms-home-support'] : [])]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(edition.width);
    for (const link of [projects.locator('a[href="' + edition.prefix + '/projects/' + edition.projectSlug + '/"]'),
      publications.getByRole('link', { name: edition.active }), topic]) {
      const href = await link.getAttribute('href');
      expect(href).toBeTruthy();
      expect((await request.get(href!)).ok()).toBe(true);
    }
  });
}
