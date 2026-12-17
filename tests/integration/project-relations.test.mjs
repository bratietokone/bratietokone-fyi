import assert from 'node:assert/strict';
import test from 'node:test';
import { buildProjectRelations, isRelatedProjectRef } from '../../src/lib/project-relations.mjs';

const project = (id, draft = false, extension = 'md') => ({
  id, filePath: 'src/content/projects/' + id + '.' + extension, data: { draft },
});
const publication = (id, collection, projects, options = {}) => ({
  id, collection, data: { relatedProjects: projects.map(project => ({ project })), ...options },
});

test('one project link list derives both directions, sorted by publication date', () => {
  const app = project('en/app');
  const cli = project('en/tool/cli', false, 'mdx');
  const news = publication('en/item', 'news', [app.filePath], { publishedAt: new Date('2026-03-01') });
  const article = publication('en/item', 'articles', [cli.filePath, app.filePath], { publishedAt: new Date('2026-01-02') });
  const archived = publication('en/old', 'articles', [app.filePath], { editorialState: 'archived' });
  const draft = publication('en/draft', 'news', [app.filePath], { draft: true, editorialState: 'published' });
  const ru = project('ru/app');
  const translated = publication('ru/item', 'articles', [ru.filePath]);
  const index = buildProjectRelations([app, cli, ru], [article, draft, archived, news, translated]);
  assert.deepEqual(index.projectsByPublication.get('articles:en/item'), [cli, app]);
  assert.deepEqual(index.publicationsByProject.get(app.id), [news, article]);
  assert.deepEqual(index.publicationsByProject.get(ru.id), [translated]);
  assert.equal(index.projectsByPublication.has('articles:en/old'), false);
  assert.equal(index.projectsByPublication.has('news:en/draft'), false);
  assert.equal(buildProjectRelations([app], [publication('en/none', 'news', [])]).publicationsByProject.size, 0);
});

test('reject invalid, missing, duplicate and cross-locale references before filtering', () => {
  const app = project('en/app');
  const ru = project('ru/app');
  const draft = project('en/draft', true);
  const link = (refs, state) => publication('en/item', 'articles', refs, { editorialState: state });
  for (const ref of [ru.filePath, 'src/content/projects/en/missing.md', 'src/content/news/en/item.md']) {
    assert.throws(() => buildProjectRelations([app, ru], [link([ref], 'archived')]), /Missing or cross-locale/);
  }
  assert.throws(() => buildProjectRelations([app], [link([app.filePath, app.filePath], 'draft')]), /Duplicate related project/);
  assert.throws(() => buildProjectRelations([draft], [link([draft.filePath], 'published')]), /references a draft project/);
  assert.equal(buildProjectRelations([draft], [link([draft.filePath], 'draft')]).publicationsByProject.size, 0);
  assert.equal(isRelatedProjectRef('src/content/projects/en/tools/app.mdx'), true);
  for (const ref of ['/projects/app/', 'src/content/projects/en/../ru/app.md', 'src/content/projects/en/a//b.md', 'src/content/projects/en/app.json']) {
    assert.equal(isRelatedProjectRef(ref), false);
  }
});
