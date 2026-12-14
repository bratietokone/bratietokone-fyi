import theme from '../config/theme/theme.json';

import { presets, resolveProjectAccent, type AccentPalette, type ThemePreset, type ThemeVariant, type ProjectAppearance } from './theme-accents';
export type { ThemePreset, ThemeVariant } from './theme-accents';

const defaultLight = {
  accent: {
    preset: 'blue',
    custom: { primary: '#0161ef', secondary: '#0154cf', accent: '#6d28d9' },
  },
  background: '#ffffff',
  surface: '#ffffff',
  heading: '#000000',
  text: '#101010',
  muted: '#5f6368',
  border: '#e5e7eb',
};

const defaultDark = {
  accent: {
    preset: 'blue',
    custom: { primary: '#60a5fa', secondary: '#3b82f6', accent: '#a78bfa' },
  },
  background: '#08090a',
  surface: '#111318',
  heading: '#f8fafc',
  text: '#e5e7eb',
  muted: '#94a3b8',
  border: '#2d3748',
};

export type ThemeMode = 'system' | 'light' | 'dark';

const rawTheme = theme as any;

function normalizeVariant(variant: ThemeVariant) {
  const defaults = variant === 'dark' ? defaultDark : defaultLight;
  const value = rawTheme[variant] ?? {};
  const legacyAccent = {
    preset: rawTheme.preset,
    custom: rawTheme.custom,
  };
  const sourceAccent = value.accent ?? legacyAccent;

  return {
    ...defaults,
    ...value,
    accent: {
      ...defaults.accent,
      ...sourceAccent,
      custom: {
        ...defaults.accent.custom,
        ...(sourceAccent?.custom ?? {}),
      },
    },
  };
}

function resolveAccent(variant: ThemeVariant): AccentPalette {
  const config = normalizeVariant(variant).accent;
  const preset = config.preset as ThemePreset;

  if (preset === 'custom') return config.custom;
  if (preset in presets) return presets[preset as keyof typeof presets][variant];
  return presets.blue[variant];
}

export function getThemePalette(variant: ThemeVariant = 'light') {
  return resolveAccent(variant);
}

export function getThemeConfig() {
  const mode = (['system', 'light', 'dark'] as const).includes(rawTheme.mode as ThemeMode)
    ? rawTheme.mode as ThemeMode
    : 'system';

  return {
    mode,
    allowVisitorSwitcher: rawTheme.allowVisitorSwitcher !== false,
    light: normalizeVariant('light'),
    dark: normalizeVariant('dark'),
  };
}

export function getThemeStyle(appearance?: ProjectAppearance | null): string {
  const config = getThemeConfig();
  const lightAccent = resolveProjectAccent('light', resolveAccent('light'), appearance?.light);
  const darkAccent = resolveProjectAccent('dark', resolveAccent('dark'), appearance?.dark);
  const variables = {
    '--theme-light-primary': lightAccent.primary,
    '--theme-light-secondary': lightAccent.secondary,
    '--theme-light-accent': lightAccent.accent,
    '--theme-dark-primary': darkAccent.primary,
    '--theme-dark-secondary': darkAccent.secondary,
    '--theme-dark-accent': darkAccent.accent,
    '--theme-light-background': config.light.background,
    '--theme-light-surface': config.light.surface,
    '--theme-light-heading': config.light.heading,
    '--theme-light-text': config.light.text,
    '--theme-light-muted': config.light.muted,
    '--theme-light-border': config.light.border,
    '--theme-dark-background': config.dark.background,
    '--theme-dark-surface': config.dark.surface,
    '--theme-dark-heading': config.dark.heading,
    '--theme-dark-text': config.dark.text,
    '--theme-dark-muted': config.dark.muted,
    '--theme-dark-border': config.dark.border,
  };

  return Object.entries(variables).map(([key, value]) => `${key}:${value};`).join('');
}
