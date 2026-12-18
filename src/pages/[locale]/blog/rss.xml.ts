import type { APIRoute } from 'astro';
import { getSecondaryLocales, type Locale } from '../../../i18n/config';
import { blogRss } from '../../../lib/blog-rss';

export function getStaticPaths() {
  return getSecondaryLocales().map(locale => ({ params: { locale }, props: { locale } }));
}

export const GET: APIRoute<{ locale: Locale }> = ({ props, site }) => blogRss(props.locale, site);
