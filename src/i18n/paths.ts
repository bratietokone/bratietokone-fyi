import { localeConfig, type Locale } from './config';

export function localePath(locale: Locale, path = '/'): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  const prefix = localeConfig.locales[locale].prefix;

  if (!prefix) return normalized;
  if (normalized === '/') return `/${prefix}/`;
  return `/${prefix}${normalized}`;
}
