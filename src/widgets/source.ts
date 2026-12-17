import type { Locale } from '../i18n/config';
import { publicationHref } from '../lib/publications';
import { getTaxonomyIndex } from '../lib/publication-taxonomy';
import { resolveTaxonomy } from '../lib/taxonomy.mjs';
import { projectHref } from '../lib/projects';
import { getArticles, getNews, getProjects, getServices } from '../lib/content';

export async function resolveWidgetSource(source: any, locale: Locale): Promise<any[]> {
  if (!source || source.type === 'manual') return [];
  const limit = Math.max(1, Math.min(source.limit ?? 6, 24));
  let entries: any[] = [];

  if (source.type === 'services') entries = await getServices(locale);
  if (source.type === 'projects') entries = await getProjects(locale);
  if (source.type === 'articles') entries = await getArticles(locale);
  if (source.type === 'news') entries = await getNews(locale);

  if (source.featuredOnly) entries = entries.filter((entry) => entry.data.featured === true);

  const taxonomy = source.type === 'articles' || source.type === 'news' ? await getTaxonomyIndex() : undefined;
  return entries.slice(0, limit).map((entry) => {
    const data = entry.data;
    // There is no per-service route yet; keep service cards non-clickable.
    // Enabled project mini-sites take priority; legacy external cards remain supported.
    const href = source.type === 'services'
      ? undefined
      : source.type === 'projects'
        ? projectHref(locale, entry)
        : publicationHref(locale, source.type, entry.id);
    return {
      title: data.title,
      description: data.description,
      icon: data.icon,
      href,
      image: data.cover || data.image,
      tags: taxonomy ? resolveTaxonomy(taxonomy, entry).tags.map(tag => tag.data.title) : data.tags ?? data.stack ?? [],
    };
  });
}
