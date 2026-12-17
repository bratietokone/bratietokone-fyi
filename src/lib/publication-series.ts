import { getCollection } from 'astro:content';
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
