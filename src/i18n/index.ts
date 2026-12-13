import { en } from './translations/en';
import { ru } from './translations/ru';
import type { Locale } from './config';

const dictionaries = { en, ru } as const;

export function t(locale: Locale) {
  return dictionaries[locale];
}
