import type { CollectionEntry } from 'astro:content';
import { getArticles, getNews, getProjects, getServices } from './content';
import { isLocaleEnabled, type Locale } from '../i18n/config';
import { localePath } from '../i18n/paths';
import { projectHref } from './projects';
import { validatePublicationTaxonomy } from './publication-taxonomy';
import { getSeriesIndex } from './publication-series';
import { getProjectRelations } from './publication-projects';

export type PublicationKind = 'articles' | 'news';
export type PublicationEntry = CollectionEntry<'articles'> | CollectionEntry<'news'>;

export function publicationSlug(id: string): string {
  return id.split('/').slice(1).join('/');
}

export function publicationHref(locale: Locale, kind: PublicationKind, id: string): string {
  return localePath(locale, '/' + kind + '/' + publicationSlug(id) + '/');
}

export async function publicationPaths(kind: PublicationKind, locales: Locale[]) {
  await Promise.all([validatePublicationTaxonomy(), getSeriesIndex(), getProjectRelations()]);
  const paths = [];
  for (const locale of locales) {
    if (!isLocaleEnabled(locale)) continue;
    const entries = kind === 'articles' ? await getArticles(locale, 'public') : await getNews(locale, 'public');
    for (const entry of entries) {
      paths.push({ params: { slug: publicationSlug(entry.id), locale }, props: { entry, locale } });
    }
  }
  return paths;
}

function safeHttpUrl(value?: string): string | undefined {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) ? url.href : undefined;
  } catch {
    return undefined;
  }
}

// References accept the locale-relative slug or translationKey. Prefer
// an exact slug; an ambiguous translationKey is not a valid reference.
function findReference<T extends { id: string; data: { translationKey: string } }>(entries: T[], reference?: string): T | undefined {
  if (!reference) return undefined;
  const exact = entries.find((entry) => publicationSlug(entry.id) === reference);
  if (exact) return exact;
  const translated = entries.filter((entry) => entry.data.translationKey === reference);
  return translated.length === 1 ? translated[0] : undefined;
}

export type NewsTarget = { href: string; kind: 'article' | 'project' | 'service' | 'external'; title?: string };

export async function resolveNewsTarget(entry: CollectionEntry<'news'>, locale: Locale): Promise<NewsTarget | undefined> {
  const target = entry.data.target;
  if (target.type === 'external') {
    const href = safeHttpUrl(target.url);
    return href ? { href, kind: 'external' } : undefined;
  }
  if (target.type === 'article') {
    const article = findReference(await getArticles(locale, 'public'), target.reference);
    return article ? { href: publicationHref(locale, 'articles', article.id), kind: 'article', title: article.data.title } : undefined;
  }
  if (target.type === 'project') {
    const project = findReference(await getProjects(locale), target.reference);
    if (!project) return undefined;
    const href = projectHref(locale, project) ?? localePath(locale, '/projects/');
    return { href, kind: 'project', title: project.data.title };
  }
  if (target.type === 'service') {
    const service = findReference(await getServices(locale), target.reference);
    return service ? { href: localePath(locale, '/services/'), kind: 'service', title: service.data.title } : undefined;
  }
  return undefined;
}
