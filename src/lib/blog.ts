import { publicationVisible, type PublicationDates } from './publication-state.ts';

interface BlogEntry {
  id: string;
  collection: 'articles' | 'news';
  data: PublicationDates;
}

/** A single active feed, ordered on the original publication date (not edits). */
export function selectBlogEntries<T extends BlogEntry>(entries: readonly T[], locale: string): T[] {
  return entries.filter(entry => entry.id.startsWith(locale + '/') && publicationVisible(entry.data))
    .sort((a, b) => (b.data.publishedAt?.getTime() ?? 0) - (a.data.publishedAt?.getTime() ?? 0) ||
      a.collection.localeCompare(b.collection, 'en') || a.id.localeCompare(b.id, 'en'));
}
