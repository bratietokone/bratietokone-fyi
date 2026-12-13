import { getCollection, type CollectionEntry } from 'astro:content';
import { site } from '../config/site';
import type { Locale } from '../i18n/config';

export type SiteSettingsData = CollectionEntry<'settings'>['data'];

export async function getSiteSettings(locale: Locale): Promise<SiteSettingsData> {
  const entries = await getCollection('settings');
  const entry = entries.find((item) => item.data.locale === locale);
  if (entry) return entry.data;

  return {
    languageLabel: locale.toUpperCase(),
    locale,
    general: { siteName: site.name, siteDescription: site.description, logoAlt: site.name, logoDarkFallback: 'same' },
    announcement: { enabled: false, badge: '', text: '', href: '', showStars: false },
    header: {
      enabled: true, layout: 'centered', sticky: true, width: 'contained', style: 'solid', logoSize: 'medium', showLanguageSwitcher: true,
      cta: { enabled: false, label: '', url: '', variant: 'primary' },
    },
    navigation: [], socialLinks: [], contact: {},
    footer: {
      enabled: true, layout: 'columns', theme: 'inherit', showSiteName: true, showDescription: true, showNavigation: true, showSocialLinks: true, showContact: true,
      navigationTitle: 'Navigation', linksTitle: 'Links', contactTitle: 'Contact', secondaryLinks: [], footerText: '',
    },
  } as SiteSettingsData;
}
