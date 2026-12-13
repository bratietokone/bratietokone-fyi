export const localeConfig = {
  defaultLocale: 'en',
  locales: {
    en: {
      label: 'English',
      prefix: '',
      enabled: true,
    },
    ru: {
      label: 'Русский',
      prefix: 'ru',
      enabled: false,
    },
  },
} as const;

export type Locale = keyof typeof localeConfig.locales;

export const locales = Object.keys(localeConfig.locales) as Locale[];

export function isLocaleEnabled(locale: Locale): boolean {
  return localeConfig.locales[locale].enabled;
}

export function getEnabledLocales(): Locale[] {
  return locales.filter(isLocaleEnabled);
}

export function getSecondaryLocales(): Locale[] {
  return getEnabledLocales().filter((locale) => locale !== localeConfig.defaultLocale);
}
