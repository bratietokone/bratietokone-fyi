import { getCollection, getEntry } from 'astro:content';
import type { Locale } from '../i18n/config';
import { publicationVisible, type PublicationVisibility } from './publication-state';

function inLocale(id: string, locale: Locale): boolean {
  return id.startsWith(`${locale}/`);
}

export async function getPage(locale: Locale, slug: string) {
  return getEntry('pages', `${locale}/${slug}`);
}

export async function getServices(locale: Locale) {
  const entries = await getCollection('services');
  return entries.filter((entry) => inLocale(entry.id, locale) && !entry.data.draft);
}

export async function getProjects(locale: Locale) {
  const entries = await getCollection('projects');
  return entries.filter((entry) => inLocale(entry.id, locale) && !entry.data.draft);
}

export async function getArticles(locale: Locale, visibility: PublicationVisibility = 'active') {
  const entries = await getCollection('articles');
  return entries.filter((entry) => inLocale(entry.id, locale) && publicationVisible(entry.data, visibility));
}

export async function getNews(locale: Locale, visibility: PublicationVisibility = 'active') {
  const entries = await getCollection('news');
  return entries.filter((entry) => inLocale(entry.id, locale) && publicationVisible(entry.data, visibility));
}
