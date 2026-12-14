import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const fixtures = new Map();
function project(locale, slug, title, draft = false, extra = []) {
  fixtures.set('src/content/projects/' + locale + '/' + slug + '.md', [
    '---', 'title: ' + title, 'description: Synthetic mini-site', 'translationKey: ' + slug,
    'draft: ' + draft, 'status: active', 'miniSite: true', ...extra,
    'blocks:', '  - _template: note', '    title: Mini-site overview block',
    '    noteDescription: Synthetic project overview content',
    '  - _template: support', '    enabled: true', '    placement: blocks', '    title: Project support fixture',
    '---', '', 'Synthetic project body.', '',
  ].join('\n'));
}
function child(locale, file, owner, path, title, extra = []) {
  fixtures.set('src/content/project-pages/' + locale + '/' + file + '.md', [
    '---', 'title: ' + title, 'translationKey: ' + file, 'project: ' + owner, 'path: ' + path,
    ...extra, '---', '', 'Synthetic child body.', '',
  ].join('\n'));
}
project('en', 'cms-mini', 'CMS mini-site');
project('ru', 'cms-russian-mini', 'Русский мини-сайт', false, [
  'releaseSettings:', '  repository: example/cms-tool', '  showVersion: true',
]);
project('en', 'cms-draft-mini', 'CMS draft mini-site', true);
child('en', 'cms-docs', 'cms-mini', 'documentation', 'CMS documentation', ['navOrder: 1']);
child('en', 'cms-install', 'cms-mini', 'documentation/install', 'CMS installation', ['blocks:', '  - _template: support', '    enabled: true', '    placement: blocks', '    title: Project support fixture']);
child('en', 'cms-download', 'cms-mini', 'download', 'CMS downloads', ['navOrder: 2', 'showInNavigation: false']);
child('en', 'cms-draft', 'cms-mini', 'private', 'CMS draft child', ['draft: true']);
child('en', 'cms-draft-deep', 'cms-mini', 'private/deep', 'CMS draft descendant');
child('en', 'cms-draft-owner-child', 'cms-draft-mini', 'docs', 'CMS hidden owner child');
child('ru', 'cms-russian-docs', 'cms-russian-mini', 'docs', 'Русская документация', ['blocks:', '  - _template: support', '    enabled: true', '    placement: blocks']);

fixtures.set('src/content/pages/en/cms-project-catalog.md', [
  '---', 'title: CMS isolated project catalog', 'translationKey: cms-project-catalog',
  'draft: false', 'blocks:', '  - _template: projects', '    enabled: true',
  '    title: CMS isolated project catalog', '    source:', '      type: projects',
  '      featuredOnly: false', '      limit: 24', '---', '',
].join('\n'));

export const projectFixturePaths = [...fixtures.keys()];
export const projectCreatedPaths = [
  'src/content/projects/en/cms-browser-mini.md',
  ...['cms-browser-docs', 'cms-browser-install', 'cms-browser-download']
    .map(name => 'src/content/project-pages/en/' + name + '.md'),
];
export async function installProjectFixtures(workspace) {
  for (const [path, content] of fixtures) await writeFile(join(workspace.directory, path), content, { flag: 'wx' });
}
