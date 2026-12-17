import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { isTaxonomyKey, taxonomyDocumentId } from '../lib/taxonomy.mjs';

export const series = defineCollection({
  loader: glob({
    pattern: '**/[^_]*.md', base: './src/content/series',
    generateId: ({ entry }) => taxonomyDocumentId(entry),
  }),
  schema: z.object({
    title: z.string().trim().min(1),
    translationKey: z.string().refine(isTaxonomyKey, 'Use a stable lowercase ASCII key with hyphens'),
    description: z.string().nullish().transform(value => value ?? ''),
    cover: z.string().nullish(),
    status: z.enum(['ongoing', 'completed']).default('ongoing'),
    items: z.array(z.object({ publication: z.string().min(1) })).nullish().transform(value => value ?? []),
  }),
});
