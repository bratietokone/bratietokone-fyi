import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const headerDefaults = {
  enabled: true,
  layout: 'centered' as const,
  sticky: true,
  width: 'contained' as const,
  style: 'solid' as const,
  logoSize: 'medium' as const,
  showLanguageSwitcher: true,
  cta: { enabled: false, label: '', url: '', variant: 'primary' as const },
};

const announcementDefaults = { enabled: false, badge: '', text: '', href: '', showStars: false };

export const settings = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/content/settings' }),
  schema: z.object({
    languageLabel: z.string(),
    locale: z.enum(['en', 'ru']),
    general: z.object({
      siteName: z.string(),
      siteDescription: z.string(),
      // Keep the legacy logo as a fallback for existing Tina settings.
      logo: z.string().optional(),
      logoLight: z.string().optional(),
      logoDark: z.string().optional(),
      logoDarkFallback: z.enum(['same', 'invert']).default('same'),
      logoAlt: z.string().default(''),
    }),
    announcement: z.object({
      enabled: z.boolean().default(false),
      badge: z.string().default(''),
      text: z.string().default(''),
      href: z.string().default(''),
      showStars: z.boolean().default(false),
    }).default(announcementDefaults),
    header: z.object({
      enabled: z.boolean().default(true),
      layout: z.enum(['centered', 'left', 'right']).default('centered'),
      sticky: z.boolean().default(true),
      width: z.enum(['contained', 'full']).default('contained'),
      style: z.enum(['solid', 'glass', 'overlay']).default('solid'),
      logoSize: z.enum(['small', 'medium', 'large', 'xl']).default('medium'),
      // Empty custom height preserves the old preset sizes.
      logoHeight: z.number().int().min(16).max(160).nullish(),
      showLanguageSwitcher: z.boolean().default(true),
      cta: z.object({
        enabled: z.boolean().default(false),
        label: z.string().default(''),
        url: z.string().default(''),
        variant: z.enum(['primary', 'secondary']).default('primary'),
      }).default(headerDefaults.cta),
    }).default(headerDefaults),
    navigation: z.array(z.object({
      label: z.string(), path: z.string(), showInHeader: z.boolean().default(true), showInFooter: z.boolean().default(true), external: z.boolean().default(false), newTab: z.boolean().default(false),
    })).default([]),
    socialLinks: z.array(z.object({ label: z.string(), url: z.string().url() })).default([]),
    contact: z.object({ email: z.string().optional(), phone: z.string().optional(), address: z.string().optional() }).default({}),
    footer: z.object({
      enabled: z.boolean().default(true), layout: z.enum(['columns', 'compact', 'minimal']).default('columns'), theme: z.enum(['inherit', 'light', 'dark']).default('inherit'),
      logoHeight: z.number().int().min(16).max(160).nullish(),
      showSiteName: z.boolean().default(true), showDescription: z.boolean().default(true), showNavigation: z.boolean().default(true), showSocialLinks: z.boolean().default(true), showContact: z.boolean().default(true),
      navigationTitle: z.string(), linksTitle: z.string(), contactTitle: z.string(),
      secondaryLinks: z.array(z.object({ label: z.string(), url: z.string() })).default([]),
      footerText: z.string().default(''),
    }),
  }),
});
