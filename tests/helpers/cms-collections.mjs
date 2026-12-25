import { mkdir, realpath, writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { recoveryMediaBytes, recoveryMediaPath, recoveryMediaUrl, recoveryNewsPath as mediaRecoveryNewsPath } from './cms-media-fixture.mjs';

export const collectionPagePaths = Object.freeze({
  en: 'src/content/pages/en/cms-collection-sources.md',
  ru: 'src/content/pages/ru/cms-collection-sources.md',
});
const types = ['projects', 'services', 'articles', 'news'];
const singular = { projects: 'project', services: 'service', articles: 'article', news: 'news' };
export const collectionCreatedPaths = Object.freeze(types.map((type) =>
  'src/content/' + type + '/en/cms-created.md'));

function page(locale) {
  return [
    '---',
    'title: CMS collection sources ' + locale,
    'description: Synthetic widget-source page.',
    'translationKey: cms-collection-sources',
    'draft: false',
    'blocks:',
    '  - _template: projects',
    '    enabled: true',
    '    id: cms-projects',
    '    title: CMS project cards',
    '    emptyMessage: CMS project source is empty',
    '    source:',
    '      type: projects',
    '      featuredOnly: true',
    '      limit: 6',
    '    projectItems:',
    '      - title: CMS manual project',
    '        description: Manual project card',
    '  - _template: features',
    '    enabled: true',
    '    id: cms-services',
    '    title: CMS service cards',
    '    preset: cards',
    '    source:',
    '      type: services',
    '      featuredOnly: false',
    '      limit: 24',
    '  - _template: publications',
    '    enabled: true',
    '    id: cms-recent',
    '    title: CMS recent publications',
    '    publicationSource: all',
    '    featuredOnly: false',
    '    limit: 2',
    '    emptyMessage: CMS publication source is empty',
    '  - _template: publications',
    '    enabled: true',
    '    id: cms-featured-articles',
    '    title: CMS featured articles',
    '    publicationSource: articles',
    '    featuredOnly: true',
    '    limit: 24',
    '    emptyMessage: CMS featured article source is empty',
    '  - _template: publications',
    '    enabled: true',
    '    id: cms-news',
    '    title: CMS news cards',
    '    publicationSource: news',
    '    featuredOnly: false',
    '    limit: 24',
    '    emptyMessage: CMS news source is empty',
    '  - _template: features',
    '    enabled: true',
    '    id: cms-home-topics',
    '    title: CMS blog topics',
    '    preset: cards',
    '    source:',
    '      type: blogCategories',
    '      limit: 1',
    '---',
    '',
  ].join('\n');
}

function record(type, slug, title, { draft = false, featured = false, date = '2024-06-01T00:00:00.000Z', externalTarget, locale = 'en' } = {}) {
  const lines = [
    '---',
    'title: ' + title,
    'description: Synthetic collection record.',
    'translationKey: ' + slug,
    'draft: ' + draft,
  ];
  if (type !== 'news') lines.push('featured: ' + featured);
  if (type === 'projects') lines.push('status: active');
  if (type === 'services') lines.push('icon: tabler:server');
  if (type === 'articles' || type === 'news') lines.push('publishedAt: ' + date);
  if (type === 'news' && title === 'CMS Russian news') {
    lines.push('target:', '  type: article', '  reference: cms-created');
  }
  if (type === 'news' && externalTarget) {
    lines.push('target:', '  type: external', '  url: ' + externalTarget);
  }
  if (type === 'articles') {
    lines.push('author: CMS test author', 'category: src/content/categories/' + locale + '/engineering.md', 'tags:', '  - tag: src/content/tags/' + locale + '/test.md', 'seo:', '  title: ' + title + ' SEO', '  description: Synthetic article SEO description');
  }
  return [...lines, '---', '', ...(type === 'articles' ? ['## CMS article body', '', 'Synthetic **formatted** article text.', ''] : [])].join('\n');
}

const fixtures = new Map([
  [collectionPagePaths.en, page('en')],
  [collectionPagePaths.ru, page('ru')],
]);
for (const type of types) {
  fixtures.set('src/content/' + type + '/en/cms-excluded-draft.md',
    record(type, 'cms-excluded-draft', 'CMS excluded draft ' + singular[type], { draft: true, featured: true, date: '2024-06-30T00:00:00.000Z' }));
  fixtures.set('src/content/' + type + '/ru/cms-created.md',
    record(type, 'cms-created', 'CMS Russian ' + singular[type], { featured: true, locale: 'ru' }));
}
fixtures.set('src/content/projects/en/cms-regular.md',
  record('projects', 'cms-regular', 'CMS regular project')
    .replace('\n---\n', '\nlinks:\n  website: https://example.invalid/cms-legacy-project\n---\n'));
fixtures.set('src/content/articles/en/cms-older.md',
  record('articles', 'cms-older', 'CMS older article') + [
    '', '[CMS jump to this article section](#cms-nested-heading)',
    '', '### CMS nested heading', '', 'A technical example.', '', '## CMS second section', '',
    '```js', "const value = '<example>';",
    'console.log(value);', '```', '',
    '| Name | Value |', '| --- | --- |', '| Test | Example |', '',
  ].join('\n'));
// Keep the inline-video feed fixture separate from the primary-video editor scenario.
fixtures.set('src/content/articles/en/cms-blog-inline.md',
  record('articles', 'cms-blog-inline', 'CMS blog inline article') +
  '\n[YouTube: CMS blog inline video](https://youtu.be/ExampleID05)\n');
// A published English news fixture independent of editor-created records.
fixtures.set('src/content/news/en/cms-detail.md',
  record('news', 'cms-detail', 'CMS reference news', {
    date: '2024-05-01T00:00:00.000Z', externalTarget: 'https://example.invalid/cms-reference-news',
  }).replace('\n---\n', '\nblocks:\n  - _template: note\n    enabled: true\n    title: CMS news note\n    noteDescription: CMS news supplemental content\n---\n') +
  '\nCMS news Markdown body.\n\n[CMS jump from news to the article section](/articles/cms-older/#cms-nested-heading)\n');
const quotedNewsPath = 'src/content/news/ru/cms-created.md';
fixtures.set(quotedNewsPath, fixtures.get(quotedNewsPath) + '\n> [YouTube: Quoted reference](https://youtu.be/ExampleID05)\n');
for (const kind of ['articles', 'news']) {
  for (const locale of ['en', 'ru']) {
    fixtures.set('src/content/' + kind + '/' + locale + '/cms-archived.md', [
      '---', 'title: CMS archived ' + locale + ' ' + kind,
      'translationKey: cms-archived', 'editorialState: archived', 'featured: true',
      'createdAt: 2024-01-01T00:00:00.000Z', 'publishedAt: 2024-06-29T00:00:00.000Z',
      'updatedAt: 2024-07-01T00:00:00.000Z',
      ...(locale === 'en' && kind === 'news' ? ['relatedProjects:', '  - project: src/content/projects/en/cms-mini.md'] : []),
      '---', '',
    ].join('\n'));
    fixtures.set('src/content/' + kind + '/' + locale + '/cms-undated-draft.md', [
      '---', 'title: CMS undated draft ' + locale + ' ' + kind,
      'translationKey: cms-undated-draft', 'editorialState: draft', 'featured: true', '---', '',
    ].join('\n'));
  }
}
// A standalone archived article with no incoming references can be deleted
// and restored without affecting other fixture routes or publication lists.
export const recoveryArticlePath = 'src/content/articles/en/cms-recovery-probe.md';
fixtures.set(recoveryArticlePath, [
  '---',
  'title: CMS recovery probe article',
  'description: Synthetic document for deletion and restoration.',
  'translationKey: cms-recovery-probe',
  'editorialState: archived',
  'publishedAt: 2024-06-01T00:00:00.000Z',
  '---', '',
  'CMS recovery body must survive intact.', '',
].join('\n'));
export const recoveryPagePath = 'src/content/pages/en/cms-page-recovery.md';
fixtures.set(recoveryPagePath, [
  '---',
  'title: CMS recovery probe page',
  'description: Synthetic standalone Page Builder document.',
  'translationKey: cms-page-recovery',
  'draft: false',
  'blocks:',
  '  - _template: hero',
  '    enabled: true',
  '    preset: text',
  '    title: CMS restored page hero',
  '  - _template: content',
  '    enabled: true',
  '    title: CMS restored page section',
  '    content: CMS restored page body.',
  '---', '',
].join('\n'));
export const recoveryServicePath = 'src/content/services/en/cms-service-recovery.md';
fixtures.set(recoveryServicePath, record('services', 'cms-service-recovery', 'CMS recovery probe service'));
export const recoveryNewsPath = 'src/content/news/en/cms-news-recovery.md';
fixtures.set(recoveryNewsPath, [
  '---',
  'title: CMS recovery probe news',
  'description: Synthetic archived news for deletion and restoration.',
  'translationKey: cms-news-recovery',
  'editorialState: archived',
  'publishedAt: 2024-05-01T00:00:00.000Z',
  'target:', '  type: external', '  url: https://example.invalid/cms-recovery-news',
  '---', '',
  'CMS recovery news body.', '',
].join('\n'));
// A separate archived article keeps search, feeds and existing editor fixtures stable.
export const mixedMarkdownPath = 'src/content/articles/en/cms-mixed-markdown.md';
fixtures.set(mixedMarkdownPath, [
  '---',
  'title: CMS mixed Markdown fixture',
  'description: Synthetic document for rich-text round trips.',
  'translationKey: cms-mixed-markdown',
  'editorialState: archived',
  'publishedAt: 2024-06-01T00:00:00.000Z',
  '---', '',
  '## CMS mixed-format heading', '',
  'Keep **bold sample**, *italic sample* and `inline sample`.', '',
  '- Parent item', '  - Nested item', '- Sibling item', '',
  '| Fixture column | Fixture value |',
  '| --- | --- |',
  '| Fixture row | Table value |', '',
  '> Quoted sample.', '',
  '```js', 'const example = 42;', '```', '',
  'CMS mixed text edit target.', '',
].join('\n'));
// Ordinary rich-text link editing, independent of the YouTube feature.
// The archived news fixture does not affect active publication listings.
const linkProbePath = 'src/content/news/en/cms-archived.md';
fixtures.set(linkProbePath, fixtures.get(linkProbePath) + [
  '', 'CMS rich-text control paragraph.', '',
  '[CMS existing link](https://example.invalid/existing)', '',
  'CMS link slot one.', '', 'CMS link slot two.', '', 'CMS link slot three.', '',
].join('\n'));
// Archived fixtures keep the active publication listing tests independent.
const inlineArticlePath = 'src/content/articles/en/cms-archived.md';
fixtures.set(inlineArticlePath, fixtures.get(inlineArticlePath) + [
  '', 'CMS inline video introduction.', '',
  '[YouTube: CMS first inline video](https://youtu.be/ExampleID05?t=12)', '',
  'CMS inline video middle.', '',
  '[YouTube: CMS second inline video](https://www.youtube.com/live/ExampleID06?t=1m5s)', '',
  '[CMS ordinary YouTube link](https://youtu.be/ExampleID07)', '',
  'See [YouTube: CMS mixed link](https://youtu.be/ExampleID08) for details.', '',
  '[YouTube: CMS invalid host](https://example.invalid/watch?v=ExampleID09)', '',
  '> [YouTube: CMS quoted link](https://youtu.be/ExampleID09)', '',
  '```md', '[YouTube: CMS code example](https://youtu.be/ExampleID10)', '```', '',
  'CMS inline video conclusion.', '',
  'CMS video slot.', '',
].join('\n'));
const inlineNewsPath = 'src/content/news/ru/cms-archived.md';
fixtures.set(inlineNewsPath, fixtures.get(inlineNewsPath) +
  '\n[YouTube: Запись трансляции](https://youtu.be/ExampleID11)\n');
// The news fixture has one preinstalled attachment; the article editor
// scenario adds and removes links to the same reviewed public files.
const newsPath = 'src/content/news/en/cms-detail.md';
fixtures.set(newsPath, fixtures.get(newsPath).replace('\n---\n', '\nattachments:\n  - path: /downloads/cms-fixture/example.txt\n    label: CMS news attachment\n---\n'));
// A regular page uses the existing Video widget; synthetic IDs never
// contact YouTube during tests. A second video is deliberately disabled.
const videoPage = 'src/content/pages/en/cms-video-fixture.md';
fixtures.set(videoPage, [
  '---', 'title: CMS video fixture', 'translationKey: cms-video-fixture', 'draft: false',
  'blocks:', '  - _template: video', '    enabled: true', '    id: cms-video',
  '    title: CMS Page Builder video', '    youtube: https://www.youtube.com/live/ExampleID02?t=1m5s',
  '    videoTitle: CMS recorded stream', '    caption: CMS video caption',
  '    videoLanguage: English',
  '  - _template: video', '    enabled: false', '    youtube: ExampleID03',
  '---', '',
].join('\n'));
fixtures.set(newsPath, fixtures.get(newsPath).replace('\n---\n', '\nprimaryVideo:\n  url: https://youtu.be/ExampleID04\n  title: CMS news video\n---\n'));
const russianArticlePath = 'src/content/articles/ru/cms-created.md';
fixtures.set(russianArticlePath, fixtures.get(russianArticlePath).replace('\n---\n', '\nattachments:\n  - path: /downloads/cms-fixture/example.txt\n    label: Пример файла\n---\n'));
fixtures.set('public/downloads/cms-fixture/example.txt', 'Synthetic public attachment.\n');
fixtures.set('public/downloads/cms-fixture/config.toml', 'enabled = true\n');
// Synthetic taxonomy, deliberately different labels in each locale.
for (const [locale, category, tag] of [['en', 'Engineering', 'Test'], ['ru', 'Инженерия', 'Тест']]) {
  fixtures.set('src/content/categories/' + locale + '/engineering.md',
    ['---', 'title: ' + category, 'translationKey: engineering', 'description: Synthetic category.', 'order: 10', '---', ''].join('\n'));
  fixtures.set('src/content/tags/' + locale + '/test.md',
    ['---', 'title: ' + tag, 'translationKey: test', '---', ''].join('\n'));
}
// This topic must not get a public feed from an archived or draft entry.
fixtures.set('src/content/categories/en/cms-hidden-topic.md',
  '---\ntitle: CMS hidden topic\ntranslationKey: cms-hidden-topic\n---\n');
for (const slug of ['cms-archived', 'cms-undated-draft']) {
  const hiddenNews = 'src/content/news/en/' + slug + '.md';
  fixtures.set(hiddenNews, fixtures.get(hiddenNews).replace('\n---\n',
    '\ncategory: src/content/categories/en/cms-hidden-topic.md\n---\n'));
}
// Unreferenced by any publication: editor lifecycle, not orphan policy.
export const recoveryTopics = Object.freeze(['category', 'tag'].map((kind) => {
  const slug = 'cms-' + kind + '-recovery';
  const file = 'src/content/' + (kind === 'category' ? 'categories' : 'tags') + '/en/' + slug + '.md';
  const fixtureTitle = 'CMS recovery ' + kind;
  fixtures.set(file, ['---', 'title: ' + fixtureTitle, 'translationKey: ' + slug,
    'description: Synthetic unused taxonomy term.', '---', ''].join('\n'));
  return { kind, slug, file, fixtureTitle, publicPath: '/blog/', collection: kind === 'category' ? 'categoriesEn' : 'tagsEn' };
}));
// Dedicated archived taxonomy publications leave all active-listing and
// rich-text scenarios independent of taxonomy editor changes.
for (const kind of ['articles', 'news']) {
  fixtures.set('src/content/' + kind + '/en/cms-taxonomy.md', [
    '---', 'title: CMS taxonomy ' + kind, 'translationKey: cms-taxonomy',
    'editorialState: archived', 'publishedAt: 2024-06-01T00:00:00.000Z',
    ...(kind === 'articles' ? ['category: src/content/categories/en/engineering.md',
      'tags:', '  - tag: src/content/tags/en/test.md'] : []),
    '---', '', 'Synthetic taxonomy test publication.', '',
  ].join('\n'));
}
export const taxonomyEditedPaths = Object.freeze([
  'src/content/articles/en/cms-taxonomy.md', 'src/content/news/en/cms-taxonomy.md',
]);
export const taxonomyCreatedPaths = Object.freeze([
  'src/content/categories/en/cms-taxonomy-category.md',
  'src/content/tags/en/cms-taxonomy-tag.md',
]);
// Stable published fixtures already used by other editor scenarios. Series
// membership is stored only here; changing series never mutates publications.
for (const [locale, title, members] of [
  ['en', 'CMS secondary series', ['articles/en/cms-older.md', 'news/en/cms-detail.md']],
  ['ru', 'Русская серия', ['news/ru/cms-created.md', 'articles/ru/cms-created.md']],
]) {
  fixtures.set('src/content/series/' + locale + '/cms-secondary.md', [
    '---', 'title: ' + title, 'translationKey: cms-secondary', 'status: ongoing', 'items:',
    ...members.map(member => '  - publication: src/content/' + member),
    '---', '',
  ].join('\n'));
}
fixtures.set('src/content/series/en/cms-hidden-series.md', [
  '---', 'title: CMS hidden series', 'translationKey: cms-hidden-series', 'status: completed', 'items:',
  '  - publication: src/content/articles/en/cms-undated-draft.md',
  '  - publication: src/content/news/en/cms-archived.md',
  '---', '',
].join('\n'));
// Keep the media recovery document out of active listings and track the
// asset in the disposable Git baseline so a path-only restore is possible.
fixtures.set(recoveryMediaPath, recoveryMediaBytes);
fixtures.set(mediaRecoveryNewsPath, [
  '---', 'title: CMS media recovery news', 'translationKey: cms-media-recovery',
  'editorialState: archived', 'publishedAt: 2024-06-01T00:00:00.000Z',
  'image: ' + recoveryMediaUrl, '---', '', 'Synthetic media recovery content.', '',
].join('\n'));

export const seriesCreatedPath = 'src/content/series/en/cms-series.md';
export const collectionFixturePaths = Object.freeze([...fixtures.keys()]);

// Fixed paths, exclusive creation, no writes into the active checkout.
// All destination directories already exist in the committed export.
export async function installCmsCollectionFixtures(workspace) {
  const directory = await realpath(workspace.directory);
  if (directory !== await realpath(join(workspace.root, 'source'))) {
    throw new Error('Expected the exported CMS collection workspace');
  }
  await mkdir(join(directory, 'public/downloads/cms-fixture'));
  for (const [path, content] of fixtures) {
    const destination = join(directory, path);
    if (await realpath(dirname(destination)) !== dirname(destination)) {
      throw new Error('Expected a regular exported collection directory');
    }
    await writeFile(destination, content, { flag: 'wx' });
  }
}
