import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { settings } from './content/settings.collection';
import { categories, tags, publicationTaxonomyFields } from './content/taxonomy.collection';
import { series } from './content/series.collection';
import { pageBlockSchema } from './widgets/schema';
import { isHexAccent, projectAccentPresets } from './lib/theme-accents';
import { isSupportId, supportModes } from './lib/support';
import { publicationStates, publicationDateIssues, type PublicationDates } from './lib/publication-state';
import { isRelatedProjectRef } from './lib/project-relations.mjs';
import { isAttachmentPath } from './lib/attachment-path.mjs';
import { isYouTubeReference, isLocalVideoPoster, isVideoStart } from './lib/youtube.mjs';
import { isReleaseRepository, isAssetSuffix, maxAssetFilters, releaseFlags } from './lib/releases/project-settings';

const seoSchema = z.object({
  title: z.string().optional(),
  description: z.string().optional(),
  image: z.string().optional(),
  canonical: z.url().optional(),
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

const relatedProjects = z.array(z.object({
  project: z.string().refine(isRelatedProjectRef, 'Expected a repository-relative project document path'),
})).default([]);

const projectAccentColor = z.string().refine(value => value === '' || isHexAccent(value), 'Use a six-digit HEX colour or leave blank to inherit').nullish();
const projectAccentChoice = z.object({
  preset: z.union([z.enum(projectAccentPresets), z.literal('')]).nullish(),
  custom: z.object({ primary: projectAccentColor, secondary: projectAccentColor, accent: projectAccentColor }).nullish(),
}).nullish();

const projectReleaseSettingsSchema = z.object({
  repository: z.string().refine(value => value === '' || isReleaseRepository(value), 'Use a GitHub owner/name repository').nullish(),
  syncEnabled: z.boolean().nullish(),
  includePrereleases: z.boolean().nullish(),
  showVersion: z.boolean().nullish(),
  showHistory: z.boolean().nullish(),
  showNotes: z.boolean().nullish(),
  showDownloads: z.boolean().nullish(),
  assetFilters: z.array(z.object({
    suffix: z.string().refine(isAssetSuffix, 'Use a literal filename suffix, e.g. .zip or -linux.rpm'),
  })).max(maxAssetFilters).nullish(),
}).superRefine((value, ctx) => {
  if (!value.repository && releaseFlags.some(flag => value[flag] === true)) {
    ctx.addIssue({ code: 'custom', path: ['repository'], message: 'A repository is required for enabled release settings' });
  }
}).nullish();

const projects = defineCollection({
  loader: glob({ pattern: '**/[^_]*.{md,mdx}', base: './src/content/projects' }),
  schema: z.object({
    ...commonFields,
    status: z.enum(['idea', 'development', 'active', 'paused', 'archived']),
    miniSite: z.boolean().default(false),
    releaseSettings: projectReleaseSettingsSchema,
    appearance: z.object({ light: projectAccentChoice, dark: projectAccentChoice }).nullish(),
    support: z.object({
      mode: z.union([z.enum(supportModes), z.literal('')]).nullish(),
      platforms: z.array(z.object({ id: z.string().refine(isSupportId, 'Use a valid support platform ID') })).nullish(),
    }).nullish(),
    logo: z.string().optional(),
    platforms: z.array(z.string()).default([]),
    blocks: z.array(pageBlockSchema).default([]),
    featured: z.boolean().default(false),
    category: z.string().optional(),
    tags: z.array(z.string()).default([]),
    stack: z.array(z.string()).default([]),
    cover: z.string().optional(),
    links: z.object({
      website: z.url().optional(),
      github: z.url().optional(),
      telegram: z.url().optional(),
    }).optional(),
    startedAt: z.coerce.date().optional(),
  }),
});

const projectPages = defineCollection({
  loader: glob({ pattern: '**/[^_]*.{md,mdx}', base: './src/content/project-pages' }),
  schema: z.object({
    ...commonFields,
    project: z.string(),
    path: z.string(),
    navLabel: z.string().optional(),
    navOrder: z.number().int().default(0),
    showInNavigation: z.boolean().default(true),
    blocks: z.array(pageBlockSchema).default([]),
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

// Tina may omit or clear optional datetime fields. Do not coerce null to
// 1970-01-01. Public dates are required by the shared editorial rule below.
const editorialDate = z.preprocess(value => value === '' || value === null ? undefined : value, z.coerce.date().optional());
const publicationAttachments = z.array(z.object({
  path: z.string().refine(isAttachmentPath, 'Use an allowed /downloads/ file path'),
  label: z.string().nullish(),
  description: z.string().nullish(),
})).nullish().transform(value => value ?? []).refine(
  items => new Set(items.map(item => item.path)).size === items.length, 'Duplicate attachment path',
);
const primaryVideo = z.object({
  url: z.string().refine(value => !value.trim() || isYouTubeReference(value), 'Use a valid YouTube video URL or ID').nullish(),
  title: z.string().nullish(),
  description: z.string().nullish(),
  language: z.string().nullish(),
  poster: z.string().refine(value => !value || isLocalVideoPoster(value), 'Use a local image under /images/').nullish(),
  startAt: z.number().refine(isVideoStart, 'Use non-negative whole seconds').nullish(),
}).nullish();
const editorialFields = {
  primaryVideo,
  attachments: publicationAttachments,
  editorialState: z.union([z.enum(publicationStates), z.literal('')]).nullish(),
  createdAt: editorialDate,
  publishedAt: editorialDate,
  updatedAt: editorialDate,
};
function validatePublicationDates(data: PublicationDates, ctx: z.RefinementCtx) {
  for (const issue of publicationDateIssues(data)) {
    ctx.addIssue({ code: 'custom', path: [issue.field], message: issue.message });
  }
}

const articles = defineCollection({
  loader: glob({ pattern: '**/[^_]*.{md,mdx}', base: './src/content/articles' }),
  schema: z.object({
    ...commonFields,
    ...editorialFields,
    showToc: z.boolean().default(false),
    blocks: z.array(pageBlockSchema).default([]),
    author: z.string().optional(),
    ...publicationTaxonomyFields,
    relatedProjects,
    cover: z.string().optional(),
    featured: z.boolean().default(false),
  }).superRefine(validatePublicationDates),
});

const news = defineCollection({
  loader: glob({ pattern: '**/[^_]*.{md,mdx}', base: './src/content/news' }),
  schema: z.object({
    ...commonFields,
    ...editorialFields,
    featured: z.boolean().default(false),
    ...publicationTaxonomyFields,
    relatedProjects,
    image: z.string().optional(),
    blocks: z.array(pageBlockSchema).default([]),
    target: z.object({
      type: z.enum(['article', 'project', 'service', 'external', 'none']),
      reference: z.string().optional(),
      url: z.url().optional(),
    }).default({ type: 'none' }),
  }).superRefine(validatePublicationDates),
});

export const collections = { settings, pages, projects, projectPages, services, articles, news, categories, tags, series };
