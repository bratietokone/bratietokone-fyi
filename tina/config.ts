import { defineConfig, type Collection } from 'tinacms';
import { siteSettingsCollections } from './site-settings';
import { widgetTemplates } from './widget-templates';
import { IconPickerField } from './fields/IconPickerField';
import { projectAppearanceField } from './project-appearance';
import { projectSupportField } from './project-support';
import { projectReleasesField } from './project-releases';
import { publicationFields } from './publication-fields';
import { publicationAttachmentsField } from './publication-attachments';
import { primaryVideoField } from './publication-video';
import { taxonomyCollections, publicationTaxonomyFields } from './taxonomy';
import { seriesCollection } from './series';
import { publicationProjectsField } from './publication-projects';
import { lockGeneratedFilename } from './fields/lock-generated-filename';

const publicationBodyField = {
  type: 'rich-text', name: 'body', label: 'Body', isBody: true,
  description: 'To embed a YouTube video, add a separate paragraph containing only a link with the label "YouTube: Your video title" and a YouTube URL. Ordinary links stay links.',
} as const;

const seoFields = [
  { type: 'string', name: 'title', label: 'SEO title' },
  { type: 'string', name: 'description', label: 'SEO description', ui: { component: 'textarea' } },
  { type: 'image', name: 'image', label: 'Open Graph image' },
  { type: 'string', name: 'canonical', label: 'Canonical URL' },
  { type: 'boolean', name: 'noindex', label: 'No index' },
] as const;

const commonFields = [
  { type: 'string', name: 'title', label: 'Title', isTitle: true, required: true },
  { type: 'string', name: 'description', label: 'Description', ui: { component: 'textarea' } },
  { type: 'string', name: 'translationKey', label: 'Translation key', required: true },
  { type: 'boolean', name: 'draft', label: 'Draft' },
  { type: 'object', name: 'seo', label: 'SEO', fields: seoFields },
] as const;

const buttonFields = [
  { type: 'string', name: 'label', label: 'Label', required: true },
  { type: 'string', name: 'url', label: 'URL', required: true },
] as const;

const blocksField = {
  type: 'object',
  name: 'blocks',
  label: 'Page blocks',
  list: true,
  templates: widgetTemplates,
} as const;

const pageLayoutField = {
  type: 'object',
  name: 'layout',
  label: 'Page layout',
  fields: [
    {
      type: 'string',
      name: 'header',
      label: 'Header',
      options: [
        { label: 'Inherit global setting', value: 'inherit' },
        { label: 'Always show', value: 'show' },
        { label: 'Hide', value: 'hide' },
      ],
    },
    {
      type: 'string',
      name: 'footer',
      label: 'Footer',
      options: [
        { label: 'Inherit global setting', value: 'inherit' },
        { label: 'Always show', value: 'show' },
        { label: 'Hide', value: 'hide' },
      ],
    },
    {
      type: 'string',
      name: 'spacing',
      label: 'Section spacing',
      description: 'Default vertical spacing for sections on this page. Individual blocks may override it.',
      options: [
        { label: 'Default (original AstroWind)', value: 'default' },
        { label: 'None', value: 'none' },
        { label: 'Compact', value: 'compact' },
        { label: 'Normal', value: 'normal' },
        { label: 'Spacious', value: 'spacious' },
      ],
    },
  ],
} as const;

const pageFields = [...commonFields, pageLayoutField, blocksField] as any;

function localizedCollections(locale: 'en' | 'ru', label: string): Collection[] {
  const suffix = locale === 'en' ? 'En' : 'Ru';
  const base = (type: string) => `src/content/${type}/${locale}`;
  const pageCollections: Collection[] = [
    {
      label: `Home — ${label}`,
      name: `home${suffix}`,
      path: base('pages'),
      match: { include: 'home' },
      format: 'md',
      ui: {
        allowedActions: {
          create: locale === 'ru',
          delete: false,
          createNestedFolder: false,
        },
      },
      fields: pageFields,
    },
    {
      label: `Pages — ${label}`,
      name: `pages${suffix}`,
      path: base('pages'),
      match: { exclude: 'home' },
      format: 'md',
      fields: pageFields,
    },
  ];

  return [
    ...pageCollections,
    ...taxonomyCollections(locale, label),
    seriesCollection(locale, label),
    {
      label: `Projects — ${label}`,
      name: `projects${suffix}`,
      path: base('projects'),
      format: 'md',
      fields: [
        ...commonFields,
        { type: 'string', name: 'status', label: 'Status', required: true, options: ['idea', 'development', 'active', 'paused', 'archived'] },
        { type: 'boolean', name: 'miniSite', label: 'Enable project mini-site', description: 'Publish an internal project overview and enable its subpages. Existing external cards are preserved when disabled.' },
        projectAppearanceField,
        projectSupportField,
        projectReleasesField,
        { type: 'image', name: 'logo', label: 'Project logo' },
        { type: 'string', name: 'platforms', label: 'Supported platforms', list: true },
        blocksField,
        { type: 'boolean', name: 'featured', label: 'Featured' },
        { type: 'string', name: 'category', label: 'Category' },
        { type: 'string', name: 'tags', label: 'Tags', list: true },
        { type: 'string', name: 'stack', label: 'Stack', list: true },
        { type: 'image', name: 'cover', label: 'Cover' },
        { type: 'object', name: 'links', label: 'Links', fields: [
          { type: 'string', name: 'website', label: 'Website' },
          { type: 'string', name: 'github', label: 'GitHub' },
          { type: 'string', name: 'telegram', label: 'Telegram' },
        ] },
        { type: 'datetime', name: 'startedAt', label: 'Started at' },
        { type: 'rich-text', name: 'body', label: 'Body', isBody: true },
      ] as any,
    },
    {
      label: `Project pages — ${label}`,
      name: `projectPages${suffix}`,
      path: base('project-pages'),
      format: 'md',
      ui: { allowedActions: { createNestedFolder: false } },
      fields: [
        ...commonFields,
        { type: 'string', name: 'project', label: 'Project slug', required: true, description: 'Filename of the owning project without its extension (same language).' },
        { type: 'string', name: 'path', label: 'Relative page path', required: true, description: 'For example documentation or documentation/install. Use lowercase ASCII letters, digits and hyphens; create intermediate pages first.' },
        { type: 'string', name: 'navLabel', label: 'Navigation label' },
        { type: 'number', name: 'navOrder', label: 'Navigation order' },
        { type: 'boolean', name: 'showInNavigation', label: 'Show in project navigation' },
        blocksField,
        { type: 'rich-text', name: 'body', label: 'Body', isBody: true },
      ] as any,
    },
    {
      label: `Services — ${label}`,
      name: `services${suffix}`,
      path: base('services'),
      format: 'md',
      fields: [
        ...commonFields,
        { type: 'string', name: 'category', label: 'Category' },
        { type: 'string', name: 'tags', label: 'Tags', list: true },
        { type: 'boolean', name: 'featured', label: 'Featured' },
        { type: 'string', name: 'icon', label: 'Icon', ui: { component: IconPickerField } },
        { type: 'object', name: 'price', label: 'Price', fields: [
          { type: 'number', name: 'from', label: 'From' },
          { type: 'string', name: 'currency', label: 'Currency' },
          { type: 'string', name: 'note', label: 'Note' },
        ] },
        { type: 'object', name: 'cta', label: 'CTA', fields: buttonFields },
        { type: 'rich-text', name: 'body', label: 'Body', isBody: true },
      ] as any,
    },
    {
      label: `Articles — ${label}`,
      name: `articles${suffix}`,
      path: base('articles'),
      format: 'md',
      fields: [
        ...commonFields,
        ...publicationFields,
        publicationAttachmentsField,
        primaryVideoField,
        { type: 'boolean', name: 'showToc', label: 'Show table of contents', description: 'Generate an outline from the Markdown headings (H2–H4).' },
        { type: 'string', name: 'author', label: 'Author' },
        ...publicationTaxonomyFields(locale),
        publicationProjectsField(locale),
        { type: 'image', name: 'cover', label: 'Cover' },
        publicationBodyField,
        blocksField,
      ] as any,
    },
    {
      label: `News — ${label}`,
      name: `news${suffix}`,
      path: base('news'),
      format: 'md',
      fields: [
        ...commonFields,
        ...publicationFields,
        publicationAttachmentsField,
        primaryVideoField,
        ...publicationTaxonomyFields(locale),
        publicationProjectsField(locale),
        { type: 'image', name: 'image', label: 'Image' },
        { type: 'object', name: 'target', label: 'Target', fields: [
          { type: 'string', name: 'type', label: 'Type', options: ['article', 'project', 'service', 'external', 'none'] },
          { type: 'string', name: 'reference', label: 'Reference' },
          { type: 'string', name: 'url', label: 'External URL' },
        ] },
        publicationBodyField,
        blocksField,
      ] as any,
    },
  ];
}

export default defineConfig({
  cmsCallback: lockGeneratedFilename,
  branch: process.env.GITHUB_BRANCH || process.env.HEAD || 'main',
  clientId: process.env.PUBLIC_TINA_CLIENT_ID || '',
  token: process.env.TINA_TOKEN || '',
  build: {
    outputFolder: 'admin',
    publicFolder: 'public',
  },
  media: {
    tina: {
      mediaRoot: 'images',
      publicFolder: 'public',
    },
  },
  schema: {
    collections: [
      ...siteSettingsCollections,
      ...localizedCollections('en', 'English'),
      ...localizedCollections('ru', 'Russian'),
    ],
  },
});
