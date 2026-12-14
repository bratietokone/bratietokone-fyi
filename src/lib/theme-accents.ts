export const presets = {
  blue: {
    light: { primary: '#0161ef', secondary: '#0154cf', accent: '#6d28d9' },
    dark: { primary: '#60a5fa', secondary: '#3b82f6', accent: '#a78bfa' },
  },
  green: {
    light: { primary: '#16a34a', secondary: '#15803d', accent: '#0f766e' },
    dark: { primary: '#4ade80', secondary: '#22c55e', accent: '#2dd4bf' },
  },
  orange: {
    light: { primary: '#ea580c', secondary: '#c2410c', accent: '#f59e0b' },
    dark: { primary: '#fb923c', secondary: '#f97316', accent: '#fbbf24' },
  },
  purple: {
    light: { primary: '#7c3aed', secondary: '#6d28d9', accent: '#db2777' },
    dark: { primary: '#a78bfa', secondary: '#8b5cf6', accent: '#f472b6' },
  },
  fedora: {
    light: { primary: '#3c6eb4', secondary: '#294172', accent: '#51a2da' },
    dark: { primary: '#51a2da', secondary: '#3c6eb4', accent: '#8cc8f2' },
  },
  ubuntu: {
    light: { primary: '#e95420', secondary: '#772953', accent: '#f5a000' },
    dark: { primary: '#ff7a4d', secondary: '#e95420', accent: '#fbbf24' },
  },
} as const;

export type ThemeVariant = 'light' | 'dark';
export type AccentPalette = { primary: string; secondary: string; accent: string };
export type ThemePreset = keyof typeof presets | 'custom';
export const projectAccentPresets = ['inherit', ...Object.keys(presets) as (keyof typeof presets)[], 'custom'] as const;
export type ProjectAccentPreset = typeof projectAccentPresets[number];
export interface ProjectAccentChoice {
  preset?: ProjectAccentPreset | '' | null;
  custom?: { primary?: string | null; secondary?: string | null; accent?: string | null } | null;
}
export interface ProjectAppearance {
  light?: ProjectAccentChoice | null;
  dark?: ProjectAccentChoice | null;
}
export const isHexAccent = (value: unknown): value is string =>
  typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value);

export function resolveProjectAccent(
  variant: ThemeVariant, inherited: AccentPalette, choice?: ProjectAccentChoice | null,
): AccentPalette {
  if (!choice?.preset || choice.preset === 'inherit') return inherited;
  if (choice.preset === 'custom') {
    // Revalidate at the CSS emission boundary; blank values inherit
    // individual tokens from the global palette, not from a fixed preset.
    const color = (key: keyof AccentPalette) => {
      const candidate = choice.custom?.[key];
      if (candidate == null || candidate === '') return inherited[key];
      if (!isHexAccent(candidate)) throw new Error('Invalid project accent: ' + variant + '.' + key);
      return candidate;
    };
    return { primary: color('primary'), secondary: color('secondary'), accent: color('accent') };
  }
  if (!Object.hasOwn(presets, choice.preset)) throw new Error('Invalid project accent preset: ' + choice.preset);
  return presets[choice.preset][variant];
}
