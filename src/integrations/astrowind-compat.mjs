export function astrowindCompatConfig() {
  const virtualModuleId = 'astrowind:config';
  const resolvedVirtualModuleId = `\0${virtualModuleId}`;

  const SITE = {
    name: 'bratietokone.fyi',
    site: 'https://bratietokone.fyi',
    base: '/',
    trailingSlash: true,
  };
  const I18N = { language: 'en', textDirection: 'ltr' };
  const METADATA = {};
  const APP_BLOG = { isEnabled: false };
  const UI = { theme: 'system' };
  const ANALYTICS = {};

  return {
    name: 'bratietokone-astrowind-compat',
    resolveId(id) {
      if (id === virtualModuleId) return resolvedVirtualModuleId;
    },
    load(id) {
      if (id !== resolvedVirtualModuleId) return;
      return `
        export const SITE = ${JSON.stringify(SITE)};
        export const I18N = ${JSON.stringify(I18N)};
        export const METADATA = ${JSON.stringify(METADATA)};
        export const APP_BLOG = ${JSON.stringify(APP_BLOG)};
        export const UI = ${JSON.stringify(UI)};
        export const ANALYTICS = ${JSON.stringify(ANALYTICS)};
      `;
    },
  };
}
