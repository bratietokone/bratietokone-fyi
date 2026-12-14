import registry from '../config/support/support.json';
import type { Locale } from '../i18n/config';
import { parseSupportRegistry, selectSupportLinks, type SupportPlacement, type SupportSelection } from './support';

const platforms = parseSupportRegistry(registry);

export function getSupportLinks(locale: Locale, placement: SupportPlacement, selection?: SupportSelection | null) {
  return selectSupportLinks(platforms, locale, placement, selection);
}
