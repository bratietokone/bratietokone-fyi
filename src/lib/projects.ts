import { getCollection, type CollectionEntry } from 'astro:content';
import { isLocaleEnabled, type Locale } from '../i18n/config';
import { localePath } from '../i18n/paths';
import { projectRoutes, projectSlug, type ProjectRoute } from './project-routes';

export type ProjectSiteRoute = ProjectRoute<CollectionEntry<'projects'>, CollectionEntry<'projectPages'>>;
export function projectPath(locale: Locale, path: string) {
  return localePath(locale, '/projects/' + path + '/');
}
function safeExternal(value?: string) {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.href : undefined;
  } catch {
    return undefined;
  }
}
export function projectHref(locale: Locale, entry: CollectionEntry<'projects'>): string | undefined {
  if (entry.data.miniSite && !entry.data.draft) return projectPath(locale, projectSlug(entry.id));
  return safeExternal(entry.data.links?.website) ?? safeExternal(entry.data.links?.github);
}
export async function projectPaths(locales: Locale[]) {
  const [projects, pages] = await Promise.all([getCollection('projects'), getCollection('projectPages')]);
  return locales.filter(isLocaleEnabled).flatMap(locale =>
    projectRoutes(projects, pages, locale).map(route => ({
      params: { locale, slug: route.path },
      props: { locale, route },
    })));
}
