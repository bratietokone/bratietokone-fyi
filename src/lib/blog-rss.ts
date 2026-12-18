import { getCollection } from 'astro:content';
import { site } from '../config/site';
import { t } from '../i18n';
import { type Locale } from '../i18n/config';
import { localePath } from '../i18n/paths';
import { selectBlogEntries } from './blog';
import { publicationHref } from './publications';
import { renderRss } from './rss.mjs';
import { getSiteSettings } from './site-settings';

export function blogRssHref(locale: Locale) {
  return localePath(locale, '/blog/rss.xml');
}

export async function blogRss(locale: Locale, publicSite: URL | undefined) {
  const [articles, news, settings] = await Promise.all([
    getCollection('articles'), getCollection('news'), getSiteSettings(locale),
  ]);
  const labels = t(locale).blog;
  const absolute = (path: string) => new URL(path, publicSite ?? site.url).href;
  const feed = renderRss({
    title: `${labels.title} · ${settings.general.siteName}`,
    description: labels.description,
    link: absolute(localePath(locale, '/blog/')),
    self: absolute(blogRssHref(locale)),
    language: locale,
  }, selectBlogEntries([...articles, ...news], locale).map(entry => {
    if (!entry.data.publishedAt) throw new Error('Missing RSS publication date: ' + entry.id);
    return {
      title: entry.data.title,
      description: entry.data.description,
      link: absolute(publicationHref(locale, entry.collection, entry.id)),
      publishedAt: entry.data.publishedAt,
    };
  }));
  return new Response(feed, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
}
