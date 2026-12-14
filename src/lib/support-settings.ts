import registry from '../config/support/support.json';
import type { Locale } from '../i18n/config';
import { parseSupportRegistry, selectSupportLinks, type SupportPlacement } from './support';

const platforms = parseSupportRegistry(registry);

export function getSupportLinks(locale: Locale, placement: SupportPlacement) {
  return selectSupportLinks(platforms, locale, placement);
}
