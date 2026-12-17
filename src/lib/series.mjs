import { isTaxonomyKey, taxonomyDocumentId } from './taxonomy.mjs';
import { publicationVisible } from './publication-state.ts';

export const seriesStates = ['ongoing', 'completed'];

/** @typedef {{id:string, data:{title:string, translationKey:string, description?:string, cover?:string|null, status:string, items:readonly {publication:string}[]}}} Series */
/** @typedef {{id:string, collection:'articles'|'news', filePath?:string, data:({title:string} & import('./publication-state.ts').PublicationStateFields)}} Publication */

/** @param {Publication} entry */
export function seriesPublicationRef(entry) {
  const path = entry.filePath;
  if (typeof path !== 'string') throw new Error('Missing publication file reference: ' + entry.id);
  const match = /^src\/content\/(articles|news)\/(en|ru)\/(.+)\.(md|mdx)$/.exec(path);
  if (!match || match[1] !== entry.collection || match[2] !== entry.id.split('/')[0] ||
      match[3].split('/').some(part => !part || part === '.' || part === '..' || part.includes('\\'))) {
    throw new Error('Invalid publication file reference: ' + entry.id);
  }
  return path;
}

/** @param {readonly Series[]} series @param {readonly Publication[]} publications */
export function buildSeriesIndex(series, publications) {
  /** @type {Map<string, Publication>} */
  const byRef = new Map();
  for (const entry of publications) {
    const ref = seriesPublicationRef(entry);
    if (byRef.has(ref)) throw new Error('Duplicate publication reference: ' + ref);
    byRef.set(ref, entry);
  }
  const ids = new Set();
  const keys = new Set();
  /** @type {{series: Series, publications: Publication[]}[]} */
  const groups = [];
  for (const entry of series) {
    taxonomyDocumentId(entry.id + '.md');
    const locale = entry.id.split('/')[0];
    const key = locale + ':' + entry.data.translationKey;
    if (!entry.data.title.trim() || !isTaxonomyKey(entry.data.translationKey) || !seriesStates.includes(entry.data.status)) {
      throw new Error('Invalid series metadata: ' + entry.id);
    }
    if (ids.has(entry.id) || keys.has(key)) throw new Error('Duplicate series identity or translation key: ' + entry.id);
    ids.add(entry.id);
    keys.add(key);
    const refs = new Set();
    /** @type {Publication[]} */
    const members = [];
    for (const item of entry.data.items) {
      const ref = item.publication;
      const publication = byRef.get(ref);
      if (!publication || publication.id.split('/')[0] !== locale) throw new Error('Missing or cross-locale series reference in ' + entry.id + ': ' + ref);
      if (refs.has(ref)) throw new Error('Duplicate series reference in ' + entry.id + ': ' + ref);
      refs.add(ref);
      // Validate every member first; hidden items remain in the editor but
      // never leak into public series navigation.
      if (publicationVisible(publication.data)) members.push(publication);
    }
    groups.push({ series: entry, publications: members });
  }
  return groups.sort((a,b) => a.series.id.localeCompare(b.series.id));
}

/** @param {ReturnType<typeof buildSeriesIndex>} index @param {Publication} entry */
export function seriesMemberships(index, entry) {
  if (!publicationVisible(entry.data)) return [];
  const ref = seriesPublicationRef(entry);
  return index.flatMap(group => {
    const position = group.publications.findIndex(member => seriesPublicationRef(member) === ref);
    return position < 0 ? [] : [{
      ...group, position: position + 1, total: group.publications.length,
      previous: group.publications[position - 1], next: group.publications[position + 1],
    }];
  });
}
