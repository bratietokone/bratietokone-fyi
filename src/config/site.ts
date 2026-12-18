export const site = {
  url: 'https://bratietokone.fyi',
  name: 'bratietokone.fyi',
  description: 'Linux, infrastructure, automation and practical AI projects.',
} as const;

// Use explicit configuration, not the current request host. Astro's dev
// server can substitute its loopback origin for the runtime SITE value.
export function getPublicSiteUrl(): string {
  return process.env.SITE_URL ?? site.url;
}
