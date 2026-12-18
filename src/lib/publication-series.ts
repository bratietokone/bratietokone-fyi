import { getCollection } from 'astro:content';
import { isLocaleEnabled, type Locale } from '../i18n/config';
import { localePath } from '../i18n/paths';
import { buildSeriesIndex, seriesMemberships } from './series.mjs';
import type { PublicationEntry } from './publications';

export async function getSeriesIndex() {
  const [series, articles, news] = await Promise.all([
    getCollection('series'), getCollection('articles'), getCollection('news'),
  ]);
  return buildSeriesIndex(series, [...articles, ...news]);
}

export async function publicationSeries(entry: PublicationEntry) {
  return seriesMemberships(await getSeriesIndex(), entry);
}

export function seriesHref(locale: Locale, id: string) {
  return localePath(locale, '/blog/series/' + id.slice(locale.length + 1) + '/');
}

export async function visibleSeries(locale: Locale) {
  if (!isLocaleEnabled(locale)) return [];
  return (await getSeriesIndex()).filter(group =>
    group.series.id.startsWith(locale + '/') && group.publications.length > 0);
}

export async function getSeriesPaths(locale: Locale) {
  return (await visibleSeries(locale)).map(group => ({
    params: { slug: group.series.id.slice(locale.length + 1) },
    props: { locale, group },
  }));
}
