import { accentOptions } from './theme-settings';
import { isHexAccent } from '../src/lib/theme-accents';

const validateColor = (value: string | null | undefined) =>
  value == null || value === '' || isHexAccent(value) ? undefined : 'Enter a six-digit HEX colour (#RRGGBB), or leave blank to inherit.';

function variant(name: 'light' | 'dark', label: string) {
  return {
    type: 'object', name, label,
    fields: [
      { type: 'string', name: 'preset', label: 'Accent palette',
        options: [{ label: 'Inherit site palette', value: 'inherit' }, ...accentOptions] },
      { type: 'object', name: 'custom', label: 'Custom colours (Custom palette only)', fields:
        ['primary', 'secondary', 'accent'].map(key => ({
          type: 'string', name: key, label: key[0].toUpperCase() + key.slice(1) + ' (#RRGGBB)',
          description: 'Leave blank to inherit this colour from the site.', ui: { validate: validateColor },
        })),
      },
    ],
  };
}

export const projectAppearanceField = {
  type: 'object', name: 'appearance', label: 'Project appearance',
  description: 'Accent colours for all pages of this mini-site. Background, typography and theme mode remain global.',
  fields: [variant('light', 'Light accents'), variant('dark', 'Dark accents')],
} as const;
