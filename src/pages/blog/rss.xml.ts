import type { APIRoute } from 'astro';
import { localeConfig } from '../../i18n/config';
import { blogRss } from '../../lib/blog-rss';

export const GET: APIRoute = ({ site }) => blogRss(localeConfig.defaultLocale, site);
