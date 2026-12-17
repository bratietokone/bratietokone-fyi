// Pure publication taxonomy contract, shared by Astro and Node tests.
// Tina stores repository-relative Markdown references. The filename is the
// stable, locale-local slug; the editable label is never used as an identity.
const localePattern = '(en|ru)';
const slugPattern = '[a-z0-9]+(?:-[a-z0-9]+)*';
const idPattern = new RegExp('^' + localePattern + '/' + slugPattern + '$');
const refPattern = new RegExp('^src/content/(categories|tags)/' + localePattern + '/(' + slugPattern + ')\\.md$');

/** @typedef {{id: string, data: {title: string, translationKey: string, description?: string, icon?: string | null, order?: number | null}}} TermEntry */
/** @typedef {{id: string, data: {category?: string | null, tags?: readonly {tag: string}[] | null}}} Publication */
/** @typedef {{categories: Map<string, TermEntry>, tags: Map<string, TermEntry>}} TaxonomyIndex */

/** @param {string} value */
export function isTaxonomyKey(value) {
  return typeof value === 'string' && new RegExp('^' + slugPattern + '$').test(value);
}

/** @param {string} path */
export function taxonomyDocumentId(path) {
  const id = path.replace(/\.md$/, '');
  if (!path.endsWith('.md') || !idPattern.test(id)) {
    throw new Error('Invalid taxonomy filename: ' + path + ' (use locale/lowercase-ascii-slug.md)');
  }
  return id;
}

/** @param {string} value */
function normalizedLabel(value) {
  return value.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
}

/** @param {'categories'|'tags'} kind @param {readonly TermEntry[]} entries */
function indexTerms(kind, entries) {
  /** @type {Map<string, TermEntry>} */
  const result = new Map();
  const labels = new Set();
  const translations = new Set();
  for (const entry of entries) {
    if (!idPattern.test(entry.id)) throw new Error('Invalid ' + kind + ' ID: ' + entry.id);
    const locale = entry.id.split('/')[0];
    const ref = 'src/content/' + kind + '/' + entry.id + '.md';
    const label = normalizedLabel(entry.data.title);
    const labelKey = locale + ':' + label;
    const translationKey = locale + ':' + entry.data.translationKey;
    if (!label || !isTaxonomyKey(entry.data.translationKey)) throw new Error('Invalid taxonomy label or translation key: ' + ref);
    if (result.has(ref)) throw new Error('Duplicate taxonomy reference: ' + ref);
    if (labels.has(labelKey)) throw new Error('Duplicate taxonomy label: ' + ref);
    if (translations.has(translationKey)) throw new Error('Duplicate taxonomy translation key: ' + ref);
    labels.add(labelKey);
    translations.add(translationKey);
    result.set(ref, entry);
  }
  return result;
}

/** @param {readonly TermEntry[]} categories @param {readonly TermEntry[]} tags @returns {TaxonomyIndex} */
export function createTaxonomyIndex(categories, tags) {
  return { categories: indexTerms('categories', categories), tags: indexTerms('tags', tags) };
}

/** @param {TaxonomyIndex} index @param {Publication} entry @param {'categories'|'tags'} kind @param {string} ref */
function resolveTerm(index, entry, kind, ref) {
  const match = typeof ref === 'string' ? refPattern.exec(ref) : null;
  if (!match || match[1] !== kind || match[2] !== entry.id.split('/')[0]) {
    throw new Error('Invalid or cross-locale ' + kind + ' reference in ' + entry.id + ': ' + ref);
  }
  const term = index[kind].get(ref);
  if (!term) throw new Error('Missing ' + kind + ' reference in ' + entry.id + ': ' + ref);
  return term;
}

/** @param {TaxonomyIndex} index @param {Publication} entry */
export function resolveTaxonomy(index, entry) {
  const category = entry.data.category ? resolveTerm(index, entry, 'categories', entry.data.category) : undefined;
  const seen = new Set();
  const tags = (entry.data.tags ?? []).map(({ tag }) => {
    const term = resolveTerm(index, entry, 'tags', tag);
    if (seen.has(tag)) throw new Error('Duplicate tag reference in ' + entry.id + ': ' + tag);
    seen.add(tag);
    return term;
  });
  return { category, tags };
}
