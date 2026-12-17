import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { isTaxonomyKey, taxonomyDocumentId } from '../lib/taxonomy.mjs';

const termFields = {
  title: z.string().trim().min(1),
  translationKey: z.string().refine(isTaxonomyKey, 'Use a stable lowercase ASCII key with hyphens'),
  description: z.string().nullish().transform(value => value ?? ''),
};

export const categories = defineCollection({
  loader: glob({
    pattern: '**/[^_]*.md', base: './src/content/categories',
    generateId: ({ entry }) => taxonomyDocumentId(entry),
  }),
  schema: z.object({
    ...termFields,
    icon: z.string().nullish(),
    order: z.number().int().nullish().transform(value => value ?? 0),
  }),
});

export const tags = defineCollection({
  loader: glob({
    pattern: '**/[^_]*.md', base: './src/content/tags',
    generateId: ({ entry }) => taxonomyDocumentId(entry),
  }),
  schema: z.object(termFields),
});

// Optional native Tina reference and native list of single-reference objects.
export const publicationTaxonomyFields = {
  category: z.string().nullish().transform(value => value || undefined),
  tags: z.array(z.object({ tag: z.string().min(1) })).nullish().transform(value => value ?? []),
};
