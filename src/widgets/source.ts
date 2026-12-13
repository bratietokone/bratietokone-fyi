import type { Locale } from '../i18n/config';
import { localePath } from '../i18n/paths';
import { getArticles, getNews, getProjects, getServices } from '../lib/content';

const slugFromId = (id: string) => id.split('/').slice(1).join('/');

export async function resolveWidgetSource(source: any, locale: Locale): Promise<any[]> {
  if (!source || source.type === 'manual') return [];
  const limit = Math.max(1, Math.min(source.limit ?? 6, 24));
  let entries: any[] = [];

  if (source.type === 'services') entries = await getServices(locale);
  if (source.type === 'projects') entries = await getProjects(locale);
  if (source.type === 'articles') entries = await getArticles(locale);
  if (source.type === 'news') entries = await getNews(locale);

  if (source.featuredOnly) entries = entries.filter((entry) => entry.data.featured === true);

  return entries.slice(0, limit).map((entry) => {
    const slug = slugFromId(entry.id);
    const data = entry.data;
    const base = source.type === 'services' ? '/services/' : source.type === 'projects' ? '/projects/' : source.type === 'articles' ? '/articles/' : '/news/';
    // There is no per-service route yet; keep service cards non-clickable.
    // For projects, use a real configured website or GitHub URL when available.
    const href = source.type === 'services'
      ? undefined
      : source.type === 'projects'
        ? (data.links?.website || data.links?.github || undefined)
        : localePath(locale, `${base}${slug}/`);
    return {
      title: data.title,
      description: data.description,
      icon: data.icon,
      href,
      image: data.cover || data.image,
      tags: data.tags ?? data.stack ?? [],
    };
  });
}
