import { getCollection } from 'astro:content';
import { createTaxonomyIndex, resolveTaxonomy } from './taxonomy.mjs';
import type { PublicationEntry } from './publications';

export async function getTaxonomyIndex() {
  const [categories, tags] = await Promise.all([getCollection('categories'), getCollection('tags')]);
  return createTaxonomyIndex(categories, tags);
}

export async function publicationTaxonomy(entry: PublicationEntry) {
  return resolveTaxonomy(await getTaxonomyIndex(), entry);
}

// Called from publication route generation before locale and visibility
// filtering, including drafts, archives and currently disabled languages.
export async function validatePublicationTaxonomy() {
  const [index, articles, news] = await Promise.all([
    getTaxonomyIndex(), getCollection('articles'), getCollection('news'),
  ]);
  for (const entry of [...articles, ...news]) resolveTaxonomy(index, entry);
}
