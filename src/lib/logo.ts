import type { SiteSettingsData } from './site-settings';

type LogoSettings = SiteSettingsData['general'];

export interface ResolvedLogo {
  light: string;
  dark: string;
  hasImage: boolean;
  invertDark: boolean;
}

/** Resolve both variants without mutating legacy Tina content. */
export function resolveLogo(settings: LogoSettings): ResolvedLogo {
  const legacy = settings.logo?.trim() ?? '';
  const requestedLight = settings.logoLight?.trim() || legacy;
  const requestedDark = settings.logoDark?.trim() || '';

  // A dark-only image can still serve as a fallback instead of showing text
  // in one theme and an image in the other.
  const light = requestedLight || requestedDark;
  const dark = requestedDark || light;

  return {
    light,
    dark,
    hasImage: Boolean(light),
    // Never invert a separately selected dark image.
    invertDark: Boolean(light && !requestedDark && settings.logoDarkFallback === 'invert'),
  };
}
