/** @param {string} text */
export function normalizeSearch(text) {
  return text.normalize('NFKC').toLowerCase().replaceAll('ё', 'е').replace(/\s+/gu, ' ').trim();
}

/** @param {string} query */
export function blogSearchTerms(query) {
  return [...new Set(normalizeSearch(query).split(' ').filter(Boolean))];
}

/** @param {string} document @param {readonly string[]} terms */
export function matchesBlogSearch(document, terms) {
  return terms.every(term => document.includes(term));
}
