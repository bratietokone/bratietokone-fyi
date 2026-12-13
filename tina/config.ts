import { defineConfig, type Collection } from 'tinacms';
import { siteSettingsCollections } from './site-settings';
import { widgetTemplates } from './widget-templates';
import { IconPickerField } from './fields/IconPickerField';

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
    {
      label: `Projects — ${label}`,
      name: `projects${suffix}`,
      path: base('projects'),
      format: 'md',
      fields: [
        ...commonFields,
        { type: 'string', name: 'status', label: 'Status', required: true, options: ['idea', 'development', 'active', 'paused', 'archived'] },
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
        { type: 'datetime', name: 'publishedAt', label: 'Published at', required: true },
        { type: 'datetime', name: 'updatedAt', label: 'Updated at' },
        { type: 'string', name: 'author', label: 'Author' },
        { type: 'string', name: 'category', label: 'Category' },
        { type: 'string', name: 'tags', label: 'Tags', list: true },
        { type: 'image', name: 'cover', label: 'Cover' },
        { type: 'boolean', name: 'featured', label: 'Featured' },
        { type: 'rich-text', name: 'body', label: 'Body', isBody: true },
      ] as any,
    },
    {
      label: `News — ${label}`,
      name: `news${suffix}`,
      path: base('news'),
      format: 'md',
      fields: [
        ...commonFields,
        { type: 'datetime', name: 'publishedAt', label: 'Published at', required: true },
        { type: 'string', name: 'category', label: 'Category' },
        { type: 'string', name: 'tags', label: 'Tags', list: true },
        { type: 'image', name: 'image', label: 'Image' },
        { type: 'object', name: 'target', label: 'Target', fields: [
          { type: 'string', name: 'type', label: 'Type', options: ['article', 'project', 'service', 'external', 'none'] },
          { type: 'string', name: 'reference', label: 'Reference' },
          { type: 'string', name: 'url', label: 'External URL' },
        ] },
      ] as any,
    },
  ];
}

export default defineConfig({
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
