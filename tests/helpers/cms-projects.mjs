import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const fixtures = new Map();
function project(locale, slug, title, draft = false) {
  fixtures.set('src/content/projects/' + locale + '/' + slug + '.md', [
    '---', 'title: ' + title, 'description: Synthetic mini-site', 'translationKey: ' + slug,
    'draft: ' + draft, 'status: active', 'miniSite: true',
    'blocks:', '  - _template: note', '    title: Mini-site overview block',
    '    noteDescription: Synthetic project overview content', '---', '', 'Synthetic project body.', '',
  ].join('\n'));
}
function child(locale, file, owner, path, title, extra = []) {
  fixtures.set('src/content/project-pages/' + locale + '/' + file + '.md', [
    '---', 'title: ' + title, 'translationKey: ' + file, 'project: ' + owner, 'path: ' + path,
    ...extra, '---', '', 'Synthetic child body.', '',
  ].join('\n'));
}
project('en', 'cms-mini', 'CMS mini-site');
project('ru', 'cms-russian-mini', 'Русский мини-сайт');
project('en', 'cms-draft-mini', 'CMS draft mini-site', true);
child('en', 'cms-docs', 'cms-mini', 'documentation', 'CMS documentation', ['navOrder: 1']);
child('en', 'cms-install', 'cms-mini', 'documentation/install', 'CMS installation');
child('en', 'cms-download', 'cms-mini', 'download', 'CMS downloads', ['navOrder: 2', 'showInNavigation: false']);
child('en', 'cms-draft', 'cms-mini', 'private', 'CMS draft child', ['draft: true']);
child('en', 'cms-draft-deep', 'cms-mini', 'private/deep', 'CMS draft descendant');
child('en', 'cms-draft-owner-child', 'cms-draft-mini', 'docs', 'CMS hidden owner child');
child('ru', 'cms-russian-docs', 'cms-russian-mini', 'docs', 'Русская документация');

export const projectFixturePaths = [...fixtures.keys()];
export async function installProjectFixtures(workspace) {
  for (const [path, content] of fixtures) await writeFile(join(workspace.directory, path), content, { flag: 'wx' });
}
