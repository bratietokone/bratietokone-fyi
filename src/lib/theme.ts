import theme from '../config/theme/theme.json';

const presets = {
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

export type ThemePreset = keyof typeof presets | 'custom';
export type ThemeMode = 'system' | 'light' | 'dark';
export type ThemeVariant = 'light' | 'dark';

type AccentPalette = { primary: string; secondary: string; accent: string };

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

export function getThemeStyle(): string {
  const config = getThemeConfig();
  const lightAccent = resolveAccent('light');
  const darkAccent = resolveAccent('dark');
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
