import type { Collection } from 'tinacms';
import { isSupportUrl } from '../src/lib/support';

const localizedFields = [
  { type: 'string', name: 'description', label: 'Description', ui: { component: 'textarea' } },
  { type: 'boolean', name: 'footer', label: 'Show in footer' },
  { type: 'boolean', name: 'page', label: 'Show on Support page' },
  { type: 'boolean', name: 'blocks', label: 'Show in embedded support blocks' },
] as const;

export const supportSettingsCollection: Collection = {
  label: 'Author support',
  name: 'supportSettings',
  path: 'src/config/support',
  match: { include: 'support' },
  format: 'json',
  ui: { global: true, allowedActions: { create: false, delete: false, createNestedFolder: false } },
  fields: [{
    type: 'object',
    name: 'platforms',
    label: 'Platforms (drag to reorder)',
    list: true,
    ui: { itemProps: (item: any) => ({ label: item?.name || 'Support platform' }) },
    fields: [
      { type: 'string', name: 'id', label: 'Stable ID', required: true,
        description: 'Lowercase letters, digits and hyphens; keep stable after publishing.',
        ui: { validate: (value: string | undefined) => typeof value === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) ? undefined : 'Enter a lowercase ID (letters, digits, hyphens).' } },
      { type: 'string', name: 'name', label: 'Platform name', required: true },
      { type: 'string', name: 'url', label: 'Public profile URL', required: true,
        ui: { validate: (value: string | undefined) => isSupportUrl(value) ? undefined : 'Enter an HTTP(S) URL without credentials.' } },
      { type: 'image', name: 'logo', label: 'Platform icon / logo', description: 'Select a local Media Manager image. Without one, a neutral heart icon is used.' },
      { type: 'boolean', name: 'enabled', label: 'Enabled' },
      { type: 'object', name: 'en', label: 'English presentation', fields: localizedFields as any },
      { type: 'object', name: 'ru', label: 'Russian presentation', fields: localizedFields as any },
    ],
  }],
};
