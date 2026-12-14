import type { Collection } from 'tinacms';

export const accentOptions = [
  { label: 'Blue', value: 'blue' },
  { label: 'Green', value: 'green' },
  { label: 'Orange', value: 'orange' },
  { label: 'Purple', value: 'purple' },
  { label: 'Fedora-like', value: 'fedora' },
  { label: 'Ubuntu-like', value: 'ubuntu' },
  { label: 'Custom', value: 'custom' },
] as const;

const accentFields = [
  {
    type: 'string',
    name: 'preset',
    label: 'Accent palette',
    options: accentOptions,
  },
  {
    type: 'object',
    name: 'custom',
    label: 'Custom accent colours (used when Accent palette = Custom)',
    fields: [
      { type: 'string', name: 'primary', label: 'Primary colour (CSS value)' },
      { type: 'string', name: 'secondary', label: 'Secondary colour (CSS value)' },
      { type: 'string', name: 'accent', label: 'Accent colour (CSS value)' },
    ],
  },
] as const;

const paletteFields = [
  {
    type: 'object',
    name: 'accent',
    label: 'Accent colours',
    fields: accentFields as any,
  },
  { type: 'string', name: 'background', label: 'Page background (CSS value)' },
  { type: 'string', name: 'surface', label: 'Surface / card background (CSS value)' },
  { type: 'string', name: 'heading', label: 'Heading text (CSS value)' },
  { type: 'string', name: 'text', label: 'Body text (CSS value)' },
  { type: 'string', name: 'muted', label: 'Muted text (CSS value)' },
  { type: 'string', name: 'border', label: 'Borders (CSS value)' },
] as const;

export const themeSettingsCollection: Collection = {
  label: 'Theme settings',
  name: 'themeSettings',
  path: 'src/config/theme',
  match: { include: 'theme' },
  format: 'json',
  ui: {
    global: true,
    allowedActions: { create: false, delete: false, createNestedFolder: false },
  },
  fields: [
    {
      type: 'string',
      name: 'mode',
      label: 'Theme mode',
      description: 'System follows the visitor operating-system preference. Light and Dark set the default site theme.',
      options: [
        { label: 'System', value: 'system' },
        { label: 'Light', value: 'light' },
        { label: 'Dark', value: 'dark' },
      ],
    },
    {
      type: 'boolean',
      name: 'allowVisitorSwitcher',
      label: 'Allow visitor theme switcher',
      description: 'Shows a Light/Dark toggle in the header. A visitor choice is stored in their browser and overrides the default theme mode.',
    },
    {
      type: 'object',
      name: 'light',
      label: 'Light theme',
      description: 'Colours used when the site is in light mode.',
      fields: paletteFields as any,
    },
    {
      type: 'object',
      name: 'dark',
      label: 'Dark theme',
      description: 'Colours used when the site is in dark mode. Accent colours can differ from the light theme.',
      fields: paletteFields as any,
    },
  ],
};
