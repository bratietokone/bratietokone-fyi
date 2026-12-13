/**
 * These routes have dedicated Astro entrypoints, but their content comes from
 * src/content/pages/{locale}/{slug}.md via ManagedPage.
 * Exclude them from catch-all static paths to avoid duplicate output routes.
 */
export const dedicatedPageSlugs = new Set(['home', 'services', 'projects', 'publications']);

export function isCatchAllPageId(id: string): boolean {
  const slug = id.split('/').slice(1).join('/');
  return !dedicatedPageSlugs.has(slug);
}
