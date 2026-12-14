import type { Collection } from 'tinacms';
import { themeSettingsCollection } from './theme-settings';
import { supportSettingsCollection } from './support-settings';

const siteSettingsFields = [
  { type: 'string', name: 'languageLabel', label: 'Language', isTitle: true, required: true },
  { type: 'string', name: 'locale', label: 'Locale', required: true, options: ['en', 'ru'] },
  {
    type: 'object',
    name: 'general',
    label: 'General',
    fields: [
      { type: 'string', name: 'siteName', label: 'Site name', required: true },
      { type: 'string', name: 'siteDescription', label: 'Site description', required: true, ui: { component: 'textarea' } },
      { type: 'image', name: 'logoLight', label: 'Logo — light theme' },
      { type: 'image', name: 'logoDark', label: 'Logo — dark theme' },
      {
        type: 'string',
        name: 'logoDarkFallback',
        label: 'If no dark logo is selected',
        description: 'Choose whether the light logo is used unchanged or inverted. A dedicated dark logo always takes priority.',
        options: [
          { label: 'Use the same logo', value: 'same' },
          { label: 'Invert the light logo', value: 'invert' },
        ],
      },
      {
        type: 'image',
        name: 'logo',
        label: 'Legacy logo (fallback)',
        description: 'Existing logo. Used if the light theme logo is not set; retained for backwards compatibility.',
      },
      { type: 'string', name: 'logoAlt', label: 'Logo alt text' },
    ],
  },
  {
    type: 'object',
    name: 'announcement',
    label: 'Announcement bar',
    fields: [
      { type: 'boolean', name: 'enabled', label: 'Enabled' },
      { type: 'string', name: 'badge', label: 'Badge' },
      { type: 'string', name: 'text', label: 'Text' },
      { type: 'string', name: 'href', label: 'URL' },
      { type: 'boolean', name: 'showStars', label: 'Show AstroWind GitHub stars' },
    ],
  },
  {
    type: 'object',
    name: 'header',
    label: 'Header',
    fields: [
      { type: 'boolean', name: 'enabled', label: 'Enabled' },
      {
        type: 'string',
        name: 'layout',
        label: 'Navigation position',
        options: [
          { label: 'Centered', value: 'centered' },
          { label: 'Left, after logo', value: 'left' },
          { label: 'Right', value: 'right' },
        ],
      },
      { type: 'boolean', name: 'sticky', label: 'Sticky header' },
      {
        type: 'string',
        name: 'width',
        label: 'Width',
        options: [
          { label: 'Contained', value: 'contained' },
          { label: 'Full width', value: 'full' },
        ],
      },
      {
        type: 'string',
        name: 'style',
        label: 'Header style',
        options: [
          { label: 'Solid', value: 'solid' },
          { label: 'Glass', value: 'glass' },
          { label: 'Overlay', value: 'overlay' },
        ],
      },
      {
        type: 'string',
        name: 'logoSize',
        label: 'Logo size',
        options: [
          { label: 'Small — 32 px', value: 'small' },
          { label: 'Medium — 40 px', value: 'medium' },
          { label: 'Large — 48 px', value: 'large' },
          { label: 'XL — 56 px', value: 'xl' },
        ],
      },
      {
        type: 'number',
        name: 'logoHeight',
        label: 'Logo height (px)',
        description: 'Optional: enter 16–160 px to override Logo size. Leave empty to use Small / Medium / Large / XL.',
        ui: { validate: (value: number | null | undefined) => value == null || (Number.isInteger(value) && value >= 16 && value <= 160) ? undefined : 'Enter a whole number from 16 to 160.' },
      },
      { type: 'boolean', name: 'showLanguageSwitcher', label: 'Language switcher (shown when 2+ locales are enabled)' },
      {
        type: 'object',
        name: 'cta',
        label: 'Header CTA',
        fields: [
          { type: 'boolean', name: 'enabled', label: 'Enabled' },
          { type: 'string', name: 'label', label: 'Label' },
          { type: 'string', name: 'url', label: 'URL' },
          { type: 'string', name: 'variant', label: 'Style', options: ['primary', 'secondary'] },
        ],
      },
    ],
  },
  {
    type: 'object',
    name: 'navigation',
    label: 'Navigation',
    list: true,
    ui: { itemProps: (item: any) => ({ label: item?.label || 'Navigation item' }) },
    fields: [
      { type: 'string', name: 'label', label: 'Label', required: true },
      { type: 'string', name: 'path', label: 'Path', required: true },
      { type: 'boolean', name: 'showInHeader', label: 'Show in header' },
      { type: 'boolean', name: 'showInFooter', label: 'Show in footer' },
      { type: 'boolean', name: 'external', label: 'External URL' },
      { type: 'boolean', name: 'newTab', label: 'Open in new tab' },
    ],
  },
  {
    type: 'object',
    name: 'socialLinks',
    label: 'Social links',
    list: true,
    ui: { itemProps: (item: any) => ({ label: item?.label || 'Social link' }) },
    fields: [
      { type: 'string', name: 'label', label: 'Label', required: true },
      { type: 'string', name: 'url', label: 'URL', required: true },
    ],
  },
  {
    type: 'object',
    name: 'contact',
    label: 'Contact',
    fields: [
      { type: 'string', name: 'email', label: 'Email' },
      { type: 'string', name: 'phone', label: 'Phone' },
      { type: 'string', name: 'address', label: 'Address' },
    ],
  },
  {
    type: 'object',
    name: 'footer',
    label: 'Footer',
    fields: [
      { type: 'boolean', name: 'enabled', label: 'Enabled' },
      { type: 'string', name: 'layout', label: 'Layout', options: ['columns', 'compact', 'minimal'] },
      {
        type: 'string',
        name: 'theme',
        label: 'Theme',
        options: [
          { label: 'Inherit', value: 'inherit' },
          { label: 'Light', value: 'light' },
          { label: 'Dark', value: 'dark' },
        ],
      },
      {
        type: 'number',
        name: 'logoHeight',
        label: 'Logo height (px)',
        description: 'Optional: enter 16–160 px. Leave empty to use the existing footer defaults (32 px, or 28 px for Minimal).',
        ui: { validate: (value: number | null | undefined) => value == null || (Number.isInteger(value) && value >= 16 && value <= 160) ? undefined : 'Enter a whole number from 16 to 160.' },
      },
      { type: 'boolean', name: 'showSiteName', label: 'Show site name' },
      { type: 'boolean', name: 'showDescription', label: 'Show site description' },
      { type: 'boolean', name: 'showNavigation', label: 'Show navigation' },
      { type: 'boolean', name: 'showSocialLinks', label: 'Show social links' },
      { type: 'boolean', name: 'showContact', label: 'Show contact' },
      { type: 'string', name: 'navigationTitle', label: 'Navigation heading', required: true },
      { type: 'string', name: 'linksTitle', label: 'Links heading', required: true },
      { type: 'string', name: 'contactTitle', label: 'Contact heading', required: true },
      {
        type: 'object',
        name: 'secondaryLinks',
        label: 'Secondary links',
        list: true,
        ui: { itemProps: (item: any) => ({ label: item?.label || 'Secondary link' }) },
        fields: [
          { type: 'string', name: 'label', label: 'Label', required: true },
          { type: 'string', name: 'url', label: 'URL', required: true },
        ],
      },
      { type: 'string', name: 'footerText', label: 'Bottom text', ui: { component: 'textarea' } },
    ],
  },
] as const;

function globalSiteSettingsCollection(locale: 'en' | 'ru', label: string): Collection {
  const suffix = locale === 'en' ? 'En' : 'Ru';
  return {
    label: `Site settings — ${label}`,
    name: `siteSettings${suffix}`,
    path: 'src/content/settings',
    match: { include: locale },
    format: 'json',
    ui: {
      global: true,
      allowedActions: { create: false, delete: false, createNestedFolder: false },
    },
    fields: siteSettingsFields as any,
  };
}

export const siteSettingsCollections: Collection[] = [
  themeSettingsCollection,
  supportSettingsCollection,
  globalSiteSettingsCollection('en', 'English'),
  globalSiteSettingsCollection('ru', 'Russian'),
];
