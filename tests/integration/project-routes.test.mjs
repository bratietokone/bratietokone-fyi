import assert from 'node:assert/strict';
import { test } from 'node:test';
import { projectRoutes, projectSlug } from '../../src/lib/project-routes.ts';
const project = (id, fields = {}) => ({ id, data: { title: id, draft: false, miniSite: true, ...fields } });
const page = (id, owner, path, fields = {}) => ({ id, data: { title: id, draft: false, project: owner, path, ...fields } });

test('mini-sites preserve locale independence and legacy external projects', () => {
  const projects = [project('en/tool'), project('ru/other'), project('en/legacy', { miniSite: false })];
  const pages = [page('en/docs', 'tool', 'documentation'), page('en/install', 'tool', 'documentation/install'), page('ru/download', 'other', 'download')];
  assert.deepEqual(projectRoutes(projects, pages, 'en').map(x => x.path), ['tool', 'tool/documentation', 'tool/documentation/install']);
  assert.deepEqual(projectRoutes(projects, pages, 'ru').map(x => x.path), ['other', 'other/download']);
  assert.equal(projectRoutes(projects, pages, 'en')[2].project.id, 'en/tool');
});
test('draft owners and draft intermediate pages hide descendants', () => {
  const projects = [project('en/hidden', { draft: true }), project('en/tool')];
  const pages = [page('en/hidden-doc', 'hidden', 'docs'), page('en/docs', 'tool', 'docs', { draft: true }), page('en/install', 'tool', 'docs/install')];
  assert.deepEqual(projectRoutes(projects, pages, 'en').map(x => x.path), ['tool']);
});
test('navigation order is independent of route visibility and groups descendants', () => {
  const pages = [
    page('en/z', 'tool', 'download', { navOrder: 2 }),
    page('en/a', 'tool', 'docs', { navOrder: 1, navLabel: 'Documentation' }),
    page('en/b', 'tool', 'docs/install'),
    page('en/c', 'tool', 'hidden', { showInNavigation: false }),
  ];
  const routes = projectRoutes([project('en/tool')], pages, 'en');
  assert.deepEqual(routes[0].navigation.map(x => [x.path, x.depth]), [['tool/docs', 0], ['tool/docs/install', 1], ['tool/download', 0]]);
  assert.equal(routes[0].navigation[0].label, 'Documentation');
  assert.ok(routes.some(x => x.path === 'tool/hidden'));
});
test('invalid, duplicate, orphan and reserved paths fail explicitly', () => {
  const projects = [project('en/tool')];
  for (const id of ['en/Bad', 'en/a/b', 'en/..', 'en/index', 'en/']) assert.throws(() => projectSlug(id), /Invalid project slug/);
  for (const path of ['../other', 'docs//install', '/docs', 'docs/', 'docs/index', 'docs/%2e', 'Docs']) {
    assert.throws(() => projectRoutes(projects, [page('en/bad', 'tool', path)], 'en'), /Invalid project page path/);
  }
  assert.throws(() => projectRoutes(projects, [page('en/a', 'tool', 'docs'), page('en/b', 'tool', 'docs')], 'en'), /Duplicate project page route/);
  assert.throws(() => projectRoutes(projects, [page('en/a', 'other', 'docs')], 'en'), /Missing enabled project owner/);
  assert.throws(() => projectRoutes(projects, [page('en/a', 'tool', 'docs/install')], 'en'), /Missing intermediate project page/);
  assert.throws(() => projectRoutes([project('en/tool', { miniSite: false })], [page('en/a', 'tool', 'docs')], 'en'), /Missing enabled project owner/);
  assert.deepEqual(projectRoutes(projects, [page('en/a', 'other', 'docs', { draft: true })], 'en').map(x => x.path), ['tool']);
});
