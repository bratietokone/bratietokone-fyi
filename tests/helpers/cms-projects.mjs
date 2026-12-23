import { mkdir, writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { serializeSnapshot } from '../../src/lib/releases/snapshot.mjs';

const fixtures = new Map();
function project(locale, slug, title, draft = false, extra = []) {
  fixtures.set('src/content/projects/' + locale + '/' + slug + '.md', [
    '---', 'title: ' + title, 'description: Synthetic mini-site', 'translationKey: ' + slug,
    'draft: ' + draft, 'status: active', 'miniSite: true', ...extra,
    'blocks:', '  - _template: note', '    title: Mini-site overview block',
    '    noteDescription: Synthetic project overview content',
    '  - _template: support', '    enabled: true', '    placement: blocks', '    title: Project support fixture',
    '  - _template: releaseLatest', '    enabled: true', '  - _template: releaseDownloads', '    enabled: true', '  - _template: releaseChangelog', '    enabled: true', '  - _template: releaseHistory', '    enabled: true',
    '---', '', 'Synthetic project body.', '',
  ].join('\n'));
}
function child(locale, file, owner, path, title, extra = []) {
  fixtures.set('src/content/project-pages/' + locale + '/' + file + '.md', [
    '---', 'title: ' + title, 'translationKey: ' + file, 'project: ' + owner, 'path: ' + path,
    ...extra, '---', '', 'Synthetic child body.', '',
  ].join('\n'));
}
project('en', 'cms-mini', 'CMS mini-site', false, [
  'links:', '  website: https://example.invalid/cms-mini-fallback',
]);
project('ru', 'cms-russian-mini', 'Русский мини-сайт', false, [
  'releaseSettings:', '  repository: example/cms-tool', '  showVersion: true',
]);
project('en', 'cms-draft-mini', 'CMS draft mini-site', true);
export const releaseBuilderSlug = 'cms-release-builder';
export const releaseBuilderFile = 'src/content/projects/en/' + releaseBuilderSlug + '.md';
fixtures.set(releaseBuilderFile, [
  '---', 'title: CMS isolated release builder', 'description: Synthetic release builder',
  'translationKey: ' + releaseBuilderSlug, 'draft: false', 'status: active', 'miniSite: true',
  'releaseSettings:', '  repository: example/cms-tool', '  showDownloads: true',
  '  showNotes: true', '  showHistory: true', '  assetFilters:', '    - suffix: .rpm',
  'blocks:', '  - _template: note', '    title: CMS release builder anchor',
  '    noteDescription: Synthetic baseline block', '---', '',
].join('\n'));

child('en', 'cms-docs', 'cms-mini', 'documentation', 'CMS documentation', ['navOrder: 1']);
child('en', 'cms-install', 'cms-mini', 'documentation/install', 'CMS installation', ['blocks:', '  - _template: support', '    enabled: true', '    placement: blocks', '    title: Project support fixture', '  - _template: releaseLatest', '    enabled: true', '  - _template: releaseDownloads', '    enabled: true', '  - _template: releaseChangelog', '    enabled: true', '  - _template: releaseHistory', '    enabled: true']);
child('en', 'cms-download', 'cms-mini', 'download', 'CMS downloads', ['navOrder: 2', 'showInNavigation: false']);
child('en', 'cms-draft', 'cms-mini', 'private', 'CMS draft child', ['draft: true']);
child('en', 'cms-draft-deep', 'cms-mini', 'private/deep', 'CMS draft descendant');
child('en', 'cms-draft-owner-child', 'cms-draft-mini', 'docs', 'CMS hidden owner child');
child('ru', 'cms-russian-docs', 'cms-russian-mini', 'docs', 'Русская документация', ['blocks:', '  - _template: support', '    enabled: true', '    placement: blocks', '  - _template: releaseLatest', '    enabled: true', '  - _template: releaseDownloads', '    enabled: true', '  - _template: releaseChangelog', '    enabled: true', '  - _template: releaseHistory', '    enabled: true']);

export const projectRecovery = {
  slug: 'cms-recovery-mini',
  title: 'CMS recovery mini-site',
  file: 'src/content/projects/en/cms-recovery-mini.md',
  url: '/projects/cms-recovery-mini/',
  parentFile: 'src/content/project-pages/en/cms-recovery-docs.md',
  child: {
    slug: 'cms-recovery-install',
    title: 'CMS recovery installation',
    file: 'src/content/project-pages/en/cms-recovery-install.md',
    url: '/projects/cms-recovery-mini/docs/install/',
    path: 'docs/install',
  },
};
project('en', projectRecovery.slug, projectRecovery.title);
child('en', 'cms-recovery-docs', projectRecovery.slug, 'docs', 'CMS recovery documentation');
child('en', projectRecovery.child.slug, projectRecovery.slug, projectRecovery.child.path, projectRecovery.child.title);

fixtures.set('src/content/pages/en/cms-project-catalog.md', [
  '---', 'title: CMS isolated project catalog', 'translationKey: cms-project-catalog',
  'draft: false', 'blocks:', '  - _template: projects', '    enabled: true',
  '    title: CMS isolated project catalog', '    source:', '      type: projects',
  '      featuredOnly: false', '      limit: 24', '---', '',
].join('\n'));

const snapshotRepository = 'example/cms-tool';
const releaseBase = 'https://github.com/' + snapshotRepository;
const release = (id, tag, prerelease, publishedAt) => ({
  id, tag, title: tag, prerelease, publishedAt, url: releaseBase + '/releases/tag/' + tag,
  notes: 'Fixture notes ' + tag + ' <script>release-probe</script>',
  assets: ['cms-tool.rpm', 'cms-tool-linux.tar.gz', 'cms-tool.zip'].map((name, index) => ({
    id: id * 10 + index, name, size: 1024, url: releaseBase + '/releases/download/' + tag + '/' + name,
  })),
});
fixtures.set('src/config/releases/example/cms-tool.json', serializeSnapshot({
  schemaVersion: 1, repository: snapshotRepository, releases: [
    release(3, 'v2-preview', true, '2024-03-01T00:00:00Z'),
    release(2, 'v1-stable', false, '2024-02-01T00:00:00Z'),
    release(1, 'v0-old', false, '2024-01-01T00:00:00Z'),
  ],
}));

export const projectFixturePaths = [...fixtures.keys()];
export const projectCreatedPaths = [
  'src/content/projects/en/cms-browser-mini.md',
  ...['cms-browser-docs', 'cms-browser-install', 'cms-browser-download']
    .map(name => 'src/content/project-pages/en/' + name + '.md'),
];
export async function installProjectFixtures(workspace) {
  for (const [path, content] of fixtures) {
    const destination = join(workspace.directory, path);
    await mkdir(dirname(destination), { recursive: true });
    await writeFile(destination, content, { flag: 'wx' });
  }
}
