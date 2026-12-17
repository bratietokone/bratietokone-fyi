import { publicationVisible } from './publication-state.ts';

/** @param {string} ref */
export function isRelatedProjectRef(ref) {
  if (typeof ref !== 'string') return false;
  const match = /^src\/content\/projects\/(en|ru)\/(.+)\.mdx?$/.exec(ref);
  return !!match && match[2].split('/').every(part => part && part !== '.' && part !== '..' && !part.includes('\\'));
}

/** @typedef {{id:string, filePath?:string, data:{draft?:boolean}}} Project */
/** @typedef {{id:string, collection:'articles'|'news', data:{publishedAt?:Date|null, relatedProjects?:readonly {project:string}[]} & import('./publication-state.ts').PublicationStateFields}} Publication */

/**
 * @template {Project} P
 * @template {Publication} A
 * @param {readonly P[]} projects
 * @param {readonly A[]} publications
 */
export function buildProjectRelations(projects, publications) {
  /** @type {Map<string, P>} */
  const byRef = new Map();
  for (const project of projects) {
    if (!project.filePath || !isRelatedProjectRef(project.filePath) ||
        project.filePath.split('/')[3] !== project.id.split('/')[0] || byRef.has(project.filePath)) {
      throw new Error('Invalid or duplicate project reference: ' + project.id);
    }
    byRef.set(project.filePath, project);
  }

  /** @type {Map<string, P[]>} */
  const projectsByPublication = new Map();
  /** @type {Map<string, A[]>} */
  const publicationsByProject = new Map();
  for (const publication of publications) {
    const key = publication.collection + ':' + publication.id;
    const active = publicationVisible(publication.data);
    const seen = new Set();
    for (const { project: ref } of publication.data.relatedProjects ?? []) {
      const match = byRef.get(ref);
      if (!match || match.id.split('/')[0] !== publication.id.split('/')[0]) {
        throw new Error('Missing or cross-locale related project in ' + key + ': ' + ref);
      }
      if (seen.has(ref)) throw new Error('Duplicate related project in ' + key + ': ' + ref);
      seen.add(ref);
      if (!active) continue;
      if (match.data.draft) throw new Error('Published material references a draft project in ' + key + ': ' + ref);

      const outgoing = projectsByPublication.get(key) ?? [];
      outgoing.push(match);
      projectsByPublication.set(key, outgoing);
      const incoming = publicationsByProject.get(match.id) ?? [];
      incoming.push(publication);
      publicationsByProject.set(match.id, incoming);
    }
  }
  for (const incoming of publicationsByProject.values()) {
    incoming.sort((a, b) => (b.data.publishedAt?.getTime() ?? 0) - (a.data.publishedAt?.getTime() ?? 0) ||
      a.collection.localeCompare(b.collection) || a.id.localeCompare(b.id));
  }
  return { projectsByPublication, publicationsByProject };
}
