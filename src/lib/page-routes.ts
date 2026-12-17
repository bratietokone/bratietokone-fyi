/** Required managed pages have dedicated Astro entrypoints. */
export const dedicatedPageSlugs = new Set(['home', 'services', 'projects', 'publications']);

// Reserve application route namespaces and generated/public root paths.
// Locale prefixes are supplied by the caller, including disabled locales.
const reservedPageSlugs = new Set([
  'admin', '_astro', 'articles', 'news', 'blog', 'images', 'licenses',
  '404', '404.html', 'robots.txt', 'favicon.ico', 'favicon-16x16.png',
  'favicon-32x32.png', 'apple-touch-icon.png', 'sitemap-index.xml',
]);

export function requirePublishedPage<T extends { data: { draft: boolean } }>(
  page: T | undefined, locale: string, slug: string,
): T {
  if (!page || page.data.draft) {
    throw new Error('Missing published ' + locale + ' page: src/content/pages/' + locale + '/' + slug + '.md');
  }
  return page;
}

/** Catch-all pages currently use a single [slug] segment, not a rest route. */
export function catchAllPageSlug(id: string, localePrefixes: readonly string[]): string | undefined {
  const [, ...parts] = id.split('/');
  const slug = parts.join('/');
  if (dedicatedPageSlugs.has(slug)) return undefined;
  if (parts.length !== 1 || !slug || slug === '.' || slug === '..') {
    throw new Error('Unsupported page route "' + id + '": ordinary pages require a single slug');
  }
  const normalized = slug.toLowerCase();
  if (reservedPageSlugs.has(normalized) || /^sitemap-\d+\.xml$/.test(normalized) ||
      localePrefixes.some((prefix) => prefix && prefix.toLowerCase() === normalized)) {
    throw new Error('Reserved page route "' + id + '": choose a different slug');
  }
  return slug;
}

export function catchAllPagePaths<T extends { id: string; data: { draft: boolean } }>(
  pages: readonly T[], locale: string, localePrefixes: readonly string[],
): { slug: string; page: T }[] {
  const seen = new Set<string>();
  const result: { slug: string; page: T }[] = [];
  for (const page of pages) {
    if (page.data.draft || !page.id.startsWith(locale + '/')) continue;
    const slug = catchAllPageSlug(page.id, localePrefixes);
    if (slug === undefined) continue;
    const normalized = slug.toLowerCase();
    if (seen.has(normalized)) throw new Error('Duplicate page route "' + page.id + '"');
    seen.add(normalized);
    result.push({ slug, page });
  }
  return result;
}
