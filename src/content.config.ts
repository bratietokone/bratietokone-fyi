import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { settings } from './content/settings.collection';
import { pageBlockSchema } from './widgets/schema';

const seoSchema = z.object({
  title: z.string().optional(),
  description: z.string().optional(),
  image: z.string().optional(),
  canonical: z.string().url().optional(),
  noindex: z.boolean().default(false),
}).optional();

const buttonSchema = z.object({
  label: z.string(),
  url: z.string(),
});

const pageLayoutSchema = z.object({
  header: z.enum(['inherit', 'show', 'hide']).default('inherit'),
  footer: z.enum(['inherit', 'show', 'hide']).default('inherit'),
  spacing: z.enum(['default', 'none', 'compact', 'normal', 'spacious']).default('default'),
}).default({ header: 'inherit', footer: 'inherit', spacing: 'default' });

const commonFields = {
  title: z.string(),
  description: z.string().default(''),
  translationKey: z.string(),
  draft: z.boolean().default(false),
  seo: seoSchema,
};

const pages = defineCollection({
  loader: glob({ pattern: '**/[^_]*.{md,mdx}', base: './src/content/pages' }),
  schema: z.object({
    ...commonFields,
    layout: pageLayoutSchema,
    blocks: z.array(pageBlockSchema).default([]),
  }),
});

const projects = defineCollection({
  loader: glob({ pattern: '**/[^_]*.{md,mdx}', base: './src/content/projects' }),
  schema: z.object({
    ...commonFields,
    status: z.enum(['idea', 'development', 'active', 'paused', 'archived']),
    featured: z.boolean().default(false),
    category: z.string().optional(),
    tags: z.array(z.string()).default([]),
    stack: z.array(z.string()).default([]),
    cover: z.string().optional(),
    links: z.object({
      website: z.string().url().optional(),
      github: z.string().url().optional(),
      telegram: z.string().url().optional(),
    }).optional(),
    startedAt: z.coerce.date().optional(),
  }),
});

const services = defineCollection({
  loader: glob({ pattern: '**/[^_]*.{md,mdx}', base: './src/content/services' }),
  schema: z.object({
    ...commonFields,
    category: z.string().optional(),
    tags: z.array(z.string()).default([]),
    featured: z.boolean().default(false),
    icon: z.string().optional(),
    price: z.object({
      from: z.number().nonnegative().optional(),
      currency: z.string().optional(),
      note: z.string().optional(),
    }).optional(),
    cta: buttonSchema.optional(),
  }),
});

const articles = defineCollection({
  loader: glob({ pattern: '**/[^_]*.{md,mdx}', base: './src/content/articles' }),
  schema: z.object({
    ...commonFields,
    publishedAt: z.coerce.date(),
    updatedAt: z.coerce.date().optional(),
    author: z.string().optional(),
    category: z.string().optional(),
    tags: z.array(z.string()).default([]),
    cover: z.string().optional(),
    featured: z.boolean().default(false),
  }),
});

const news = defineCollection({
  loader: glob({ pattern: '**/[^_]*.{md,mdx}', base: './src/content/news' }),
  schema: z.object({
    ...commonFields,
    publishedAt: z.coerce.date(),
    category: z.string().optional(),
    tags: z.array(z.string()).default([]),
    image: z.string().optional(),
    target: z.object({
      type: z.enum(['article', 'project', 'service', 'external', 'none']),
      reference: z.string().optional(),
      url: z.string().url().optional(),
    }).default({ type: 'none' }),
  }),
});

export const collections = { settings, pages, projects, services, articles, news };
