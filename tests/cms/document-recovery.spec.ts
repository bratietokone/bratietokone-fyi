import { execFileSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { expect, test, enterEditor, saveDocument } from '../helpers/cms-browser';
import { recoveryArticlePath, recoveryPagePath, recoveryServicePath, recoveryNewsPath, recoveryTopics } from '../helpers/cms-collections.mjs';
import { projectRecovery } from '../helpers/cms-projects.mjs';

const admin = '/admin/index.html#/collections';
const cases = [
  ...recoveryTopics,
  { kind: 'linked category', collection: 'categoriesEn', slug: 'engineering',
    file: 'src/content/categories/en/engineering.md', publicPath: '/articles/cms-older/',
    fixtureTitle: 'Engineering' },
  { kind: 'linked tag', collection: 'tagsEn', slug: 'test',
    file: 'src/content/tags/en/test.md', publicPath: '/articles/cms-older/',
    fixtureTitle: 'Test' },
  { kind: 'article', collection: 'articlesEn', slug: 'cms-recovery-probe',
    file: recoveryArticlePath, publicPath: '/articles/cms-recovery-probe/',
    fixtureTitle: 'CMS recovery probe article' },
  { kind: 'page', collection: 'pagesEn', slug: 'cms-page-recovery',
    file: recoveryPagePath, publicPath: '/cms-page-recovery/',
    fixtureTitle: 'CMS recovery probe page' },
  { kind: 'service', collection: 'servicesEn', slug: 'cms-service-recovery',
    file: recoveryServicePath, publicPath: '/cms-collection-sources/',
    fixtureTitle: 'CMS recovery probe service' },
  { kind: 'news', collection: 'newsEn', slug: 'cms-news-recovery',
    file: recoveryNewsPath, publicPath: '/news/cms-news-recovery/',
    fixtureTitle: 'CMS recovery probe news' },
  { kind: 'project', collection: 'projectsEn', slug: projectRecovery.slug,
    file: projectRecovery.file, publicPath: projectRecovery.url,
    fixtureTitle: projectRecovery.title },
  { kind: 'project page', collection: 'projectPagesEn', slug: projectRecovery.child.slug,
    file: projectRecovery.child.file, publicPath: projectRecovery.child.url,
    fixtureTitle: projectRecovery.child.title },
] as const;

for (const { kind, collection, slug, file, publicPath, fixtureTitle } of cases) {
  test('cancel deletion, then delete and restore a synthetic ' + kind + ' from Git', async ({ page, request }) => {
    const listRoute = admin + '/' + collection + '/~';
    const editRoute = admin + '/edit/' + collection + '/' + slug;
    const git = (args: string[]) => execFileSync('git', args, { stdio: ['ignore', 'pipe', 'pipe'] });
    // This test must never delete or restore a real document. The test runner
    // commits all fixtures in a new disposable repository without remotes.
    expect(git(['remote']).toString().trim()).toBe('');
    expect(git(['log', '-1', '--format=%s']).toString().trim()).toBe('Isolated CMS test baseline');
    const original = git(['show', 'HEAD:' + file]);
    expect(original.toString()).toContain(fixtureTitle);
    expect(await readFile(file)).toEqual(original);
    const linkedKind = kind === 'linked category' ? 'category' : kind === 'linked tag' ? 'tag' : null;
    const isTopic = kind === 'category' || kind === 'tag';
    const linkedRoute = linkedKind === 'category' ? '/blog/category/engineering/' : '/blog/tag/test/';
    const linkedLabel = linkedKind === 'category' ? /<span\b[^>]*>\s*Engineering\s*<\/span>/ : />\s*Test\s*<\/li>/;
    const linkedFiles = linkedKind ? git(['grep', '--untracked', '--exclude-standard', '-l', '-F', file, '--',
      'src/content/articles/en', 'src/content/news/en']).toString().trim().split('\n') : [];
    const linkedBefore = await Promise.all(linkedFiles.map(path => readFile(path)));
    const localeFiles = linkedKind ? ['src/content/articles/ru/cms-created.md', file.replace('/en/', '/ru/')] : [];
    const localeBefore = await Promise.all(localeFiles.map(path => readFile(path)));
    if (linkedKind) expect(linkedFiles).toContain('src/content/articles/en/cms-older.md');
    const isProject = kind === 'project' || kind === 'project page';
    const dependentFiles = kind === 'project' ? [projectRecovery.parentFile, projectRecovery.child.file]
      : kind === 'project page' ? [projectRecovery.file, projectRecovery.parentFile] : [];
    async function expectDependentsUnchanged() {
      for (const path of dependentFiles) expect(await readFile(path)).toEqual(git(['show', 'HEAD:' + path]));
      for (const [index, path] of localeFiles.entries()) expect(await readFile(path)).toEqual(localeBefore[index]);
    }

    const table = page.locator('table');
    const row = table.getByRole('row').filter(linkedKind
      ? { has: page.getByText(fixtureTitle, { exact: true }) }
      : { hasText: new RegExp(fixtureTitle + '|' + slug) });
    const confirmation = page.getByText(new RegExp('^Are you sure you want to delete ' + slug + '(?:\\.md)?\\?'));
    const openDeleteDialog = async () => {
      await expect(row).toHaveCount(1);
      await row.locator('button[aria-haspopup="dialog"]').click();
      await page.locator('[data-test="deleteOverflowButton"]').click();
      await expect(confirmation).toBeVisible();
    };
    const fetchRoute = (url: string) => request.get(url, { maxRedirects: 0 });
    const pageStatus = async () => (await fetchRoute(publicPath)).status();
    const ownerShowsChild = async () => {
      const owner = await fetchRoute(projectRecovery.url);
      expect(owner.status()).toBe(200);
      return (await owner.text()).includes('href="' + projectRecovery.child.url + '"');
    };

    const serviceListed = async () => {
      const listing = await fetchRoute(publicPath);
      expect(listing.status()).toBe(200);
      return (await listing.text()).includes(fixtureTitle);
    };

    await enterEditor(page, listRoute, table);
    expect(await pageStatus()).toBe(200);
    if (kind === 'service') expect(await serviceListed()).toBe(true);
    if (isProject) expect(await ownerShowsChild()).toBe(true);
    await openDeleteDialog();
    await page.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(confirmation).toBeHidden();
    await expect(row).toBeVisible();
    expect(await readFile(file)).toEqual(original);
    expect(await pageStatus()).toBe(200);
    if (kind === 'service') expect(await serviceListed()).toBe(true);

    await openDeleteDialog();
    await page.getByRole('button', { name: 'Delete', exact: true }).click();
    await expect(confirmation).toBeHidden();
    await expect(row).toHaveCount(0);
    await expect.poll(async () => readFile(file).then(() => 'exists', error => error.code)).toBe('ENOENT');
    if (linkedKind) {
      // Native deletion also rewrites referring publications, including
      // unpublished ones; keeping only the term is not a recovery backup.
      await expect.poll(async () => Promise.all(linkedFiles.map(async path =>
        !(await readFile(path, 'utf8')).includes(file)))).toEqual(linkedFiles.map(() => true));
      const rewritten = await readFile('src/content/articles/en/cms-older.md', 'utf8');
      if (linkedKind === 'tag') {
        expect(rewritten).toMatch(/tag: null/);
        await expect.poll(pageStatus).toBe(500);
      } else {
        expect(rewritten).toMatch(/^category: null$/m);
        await expect.poll(async () => {
          const article = await fetchRoute(publicPath);
          return [article.status(), linkedLabel.test(await article.text())];
        }).toEqual([200, false]);
      }
    } else if (kind === 'project') {
      // Existing route guards fail explicitly while two published pages have
      // no owner. Tina must not silently delete their files as a cascade.
      await expect.poll(async () => (await fetchRoute(projectRecovery.child.url)).status()).toBe(500);
    } else if (kind === 'service') {
      await expect.poll(serviceListed).toBe(false);
    } else if (isTopic) {
      expect(await pageStatus()).toBe(200);
    } else {
      await expect.poll(pageStatus).toBe(404);
      if (kind === 'project page') await expect.poll(ownerShowsChild).toBe(false);
    }
    await expectDependentsUnchanged();

    git(['restore', '--source=HEAD', '--', file]);
    expect(await readFile(file)).toEqual(original);
    if (linkedKind) {
      // Restoring the term alone does not recreate references.
      expect(await readFile('src/content/articles/en/cms-older.md', 'utf8')).not.toContain(file);
      for (const [index, path] of linkedFiles.entries()) {
        await writeFile(path, linkedBefore[index]);
        expect(await readFile(path)).toEqual(linkedBefore[index]);
      }
    }
    await expect.poll(pageStatus).toBe(200);
    const title = page.locator('input[name="title"]');
    await enterEditor(page, editRoute, title);
    await expect(title).toHaveValue(fixtureTitle);
    await expect(page.locator('input[name="translationKey"]')).toHaveValue(slug);
    if (linkedKind) {
      await expect.poll(async () => (await fetchRoute(publicPath)).text()).toMatch(linkedLabel);
      const topic = await fetchRoute(linkedRoute);
      expect(topic.status()).toBe(200);
      expect(await topic.text()).toContain('href="' + publicPath + '"');
      await expectDependentsUnchanged();
    } else if (isTopic) {
      await expect(page.locator('textarea[name="description"]')).toHaveValue('Synthetic unused taxonomy term.');
      expect((await fetchRoute('/blog/' + kind + '/' + slug + '/')).status()).toBe(404);
    } else if (kind === 'article') {
      await expect(page.locator('select[name="editorialState"]')).toHaveValue('archived');
      await expect(page.locator('[contenteditable="true"]').filter({ hasText: 'CMS recovery body must survive intact.' })).toBeVisible();
    } else if (kind === 'page') {
      const restored = await request.get(publicPath, { maxRedirects: 0 });
      const markup = await restored.text();
      expect(markup).toContain('CMS restored page hero');
      expect(markup).toContain('CMS restored page section');
      expect(markup).toContain('CMS restored page body.');
    } else if (kind === 'service') {
      await expect.poll(serviceListed).toBe(true);
      await expect(page.locator('textarea[name="description"]')).toHaveValue('Synthetic collection record.');
      await expect(page.locator('input[name="draft"]')).not.toBeChecked();
      const otherLocale = await fetchRoute('/ru/cms-collection-sources/');
      expect(otherLocale.status()).toBe(200);
      expect(await otherLocale.text()).not.toContain(fixtureTitle);
    } else if (kind === 'news') {
      await expect(page.locator('select[name="editorialState"]')).toHaveValue('archived');
      await expect(page.locator('[contenteditable="true"]').filter({ hasText: 'CMS recovery news body.' })).toBeVisible();
      const detail = await fetchRoute(publicPath);
      expect(detail.status()).toBe(200);
      const html = await detail.text();
      expect(html).toContain('data-publication-archived');
      expect(html).toContain('CMS recovery news body.');
      expect(html).toContain('href="https://example.invalid/cms-recovery-news"');
      const listing = await fetchRoute('/cms-collection-sources/');
      expect(listing.status()).toBe(200);
      expect(await listing.text()).not.toContain(fixtureTitle);
    } else {
      await expect.poll(ownerShowsChild).toBe(true);
      const child = await fetchRoute(projectRecovery.child.url);
      expect(child.status()).toBe(200);
      expect(await child.text()).toContain(projectRecovery.child.title);
      await expectDependentsUnchanged();
      if (kind === 'project') {
        await expect(page.locator('input[name="miniSite"]')).toBeChecked();
      } else {
        const owner = page.locator('input[name="project"]');
        const route = page.locator('input[name="path"]');
        await expect(owner).toHaveValue(projectRecovery.slug);
        await expect(route).toHaveValue(projectRecovery.child.path);
        const renamed = fixtureTitle + ' renamed';
        await title.fill(renamed);
        await title.blur();
        await saveDocument(page);
        await expect.poll(async () => {
          const child = await fetchRoute(publicPath);
          return child.status() === 200 && (await child.text()).includes(renamed);
        }).toBe(true);
        await enterEditor(page, editRoute, title);
        await expect(title).toHaveValue(renamed);
        await expect(owner).toHaveValue(projectRecovery.slug);
        await expect(route).toHaveValue(projectRecovery.child.path);
        await expect(page.locator('input[name="translationKey"]')).toHaveValue(slug);
        expect(await ownerShowsChild()).toBe(true);
        await expectDependentsUnchanged();
        git(['restore', '--source=HEAD', '--', file]);
        await expect.poll(async () => {
          const child = await fetchRoute(publicPath);
          const html = await child.text();
          return child.status() === 200 && html.includes(fixtureTitle) && !html.includes(renamed);
        }).toBe(true);
        await enterEditor(page, editRoute, title);
        await expect(title).toHaveValue(fixtureTitle);
      }
    }
    // Button state is not a recovery invariant; compare the durable result.
    expect(await readFile(file)).toEqual(original);

    // The required-title validator should surface feedback without changing
    // either the restored file or its editor identity.
    await title.fill('');
    await title.blur();
    await expect(page.getByText('Required', { exact: true })).toBeVisible();
    expect(await readFile(file)).toEqual(original);
    await enterEditor(page, editRoute, title);
    await expect(title).toHaveValue(fixtureTitle);
  });
}
