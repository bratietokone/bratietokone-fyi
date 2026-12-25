import assert from 'node:assert/strict';

const projectKey = 'cms-mini-translation';
const projects = [
  {
    locale: 'en', slug: 'cms-mini-handbook', title: 'English Workshop',
    pages: [
      ['cms-en-guide-source', 'handbook', 'guide', 'Workshop Guide'],
      ['cms-en-setup-source', 'handbook/setup', 'setup', 'Workshop Setup'],
      ['cms-en-history-source', 'handbook/history', 'history', 'Workshop History'],
      ['cms-en-reference-source', 'handbook/reference', 'reference', 'Workshop Reference'],
    ],
  },
  {
    locale: 'ru', slug: 'cms-mini-masterskaya', title: 'Русская Мастерская',
    pages: [
      ['cms-ru-guide-source', 'rukovodstvo', 'guide', 'Руководство мастерской'],
      ['cms-ru-setup-source', 'rukovodstvo/nastroika', 'setup', 'Настройка мастерской'],
      ['cms-ru-history-source', 'rukovodstvo/istoriya', 'history', 'История мастерской', true],
    ],
  },
];
const frontmatter = (title, key, fields) => [
  '---', 'title: ' + title, 'translationKey: ' + key, ...fields,
  '---', '', 'Synthetic project body: ' + title, '',
].join('\n');
const route = ({ locale, slug }, path = '') =>
  (locale === 'ru' ? '/ru' : '') + '/projects/' + slug + '/' + (path ? path + '/' : '');

export const localizedProjectSources = projects.flatMap(({ locale, slug, title, pages }) => [
  [`src/content/projects/${locale}/${slug}.md`, frontmatter(title, projectKey, ['status: active', 'miniSite: true'])],
  ...pages.map(([file, path, key, title, draft]) => [
    `src/content/project-pages/${locale}/${file}.md`,
    frontmatter(title, projectKey + '-' + key, ['project: ' + slug, 'path: ' + path, 'draft: ' + Boolean(draft)]),
  ]),
]);

export async function verifyLocalizedProjectOutput({ output, origin, sitemap, russianEnabled }) {
  for (const project of projects) {
    const { locale, slug, title, pages } = project;
    const foreign = projects.find(other => other !== project);
    const enabled = locale !== 'ru' || russianEnabled;
    const working = [['', title], ...pages.filter(([, , , , draft]) => !draft)
      .map(([, path, , label]) => [path, label])];
    const expectedNav = working.map(([path]) => route(project, path)).sort();
    const unavailable = [
      ...pages.filter(([, , , , draft]) => draft).map(([, path]) => route(project, path)),
      ...pages.map(([file]) => route(project, file)),
      ...foreign.pages.map(([, path]) => route(project, path)),
      ...(locale === 'ru' ? [route(project, 'rukovodstvo/reference')] : []),
      route({ ...project, slug: foreign.slug }),
      route({ ...project, slug: projectKey }),
    ];
    // Both fixture locales intentionally use disjoint configured child paths.
    for (const href of [...unavailable, ...(!enabled ? expectedNav : [])]) {
      await assert.rejects(output(href), { code: 'ENOENT' });
      assert.ok(!sitemap.includes('<loc>' + origin + href + '</loc>'), 'Unexpected mini-site route in sitemap: ' + href);
    }
    if (!enabled) continue;

    for (const [path, label] of working) {
      const href = route(project, path);
      const html = await output(href);
      assert.ok(html.includes('lang="' + locale + '"'), 'Wrong mini-site language: ' + href);
      assert.ok(html.includes('data-project-site="' + slug + '"'), 'Wrong mini-site owner: ' + href);
      assert.ok(html.includes('Synthetic project body: ' + label), 'Wrong mini-site content: ' + href);
      assert.ok(!html.includes(foreign.title), 'Unexpected other-language content: ' + href);
      assert.ok(html.includes('rel="canonical" href="' + origin + href + '"'), 'Wrong mini-site canonical: ' + href);
      assert.ok(sitemap.includes('<loc>' + origin + href + '</loc>'), 'Missing mini-site sitemap entry: ' + href);
      const nav = html.match(/<nav\b[^>]*\bdata-project-navigation\b[^>]*>([\s\S]*?)<\/nav>/)?.[1];
      assert.ok(nav, 'Missing project navigation: ' + href);
      const links = [...nav.matchAll(/<a\b[^>]*\bhref="([^"]*)"[^>]*>/g)];
      assert.deepEqual(links.map(([, link]) => link).sort(), expectedNav, 'Wrong project navigation: ' + href);
      assert.deepEqual(links.filter(([tag]) => tag.includes('aria-current="page"')).map(([, link]) => link), [href],
        'Wrong current page in project navigation: ' + href);
    }
  }
}
