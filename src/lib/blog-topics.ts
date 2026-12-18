import { getCollection } from 'astro:content';
import type { Locale } from '../i18n/config';
import { localePath } from '../i18n/paths';
import { selectBlogEntries } from './blog';
import { getTaxonomyIndex } from './publication-taxonomy';
import type { PublicationEntry } from './publications';
import { resolveTaxonomy } from './taxonomy.mjs';

export const blogTopicKinds = ['category', 'tag'] as const;
export type BlogTopicKind = typeof blogTopicKinds[number];

interface BlogTopic {
  kind: BlogTopicKind;
  slug: string;
  title: string;
  description: string;
  order: number;
  entries: PublicationEntry[];
}

export function blogTopicHref(locale: Locale, kind: BlogTopicKind, slug: string) {
  return localePath(locale, `/blog/${kind}/${slug}/`);
}

export async function getBlog(locale: Locale) {
  const [articles, news, taxonomy] = await Promise.all([
    getCollection('articles'), getCollection('news'), getTaxonomyIndex(),
  ]);
  const entries = selectBlogEntries([...articles, ...news], locale);
  const groups = { category: new Map<string, BlogTopic>(), tag: new Map<string, BlogTopic>() };
  function add(kind: BlogTopicKind, term: NonNullable<ReturnType<typeof resolveTaxonomy>['category']>, entry: PublicationEntry) {
    const slug = term.id.slice(locale.length + 1);
    let topic = groups[kind].get(slug);
    if (!topic) {
      topic = { kind, slug, title: term.data.title, description: term.data.description ?? '',
        order: term.data.order ?? 0, entries: [] };
      groups[kind].set(slug, topic);
    }
    topic.entries.push(entry);
  }
  const topicTitles = new Map<PublicationEntry, string[]>();
  for (const entry of entries) {
    const { category, tags } = resolveTaxonomy(taxonomy, entry);
    topicTitles.set(entry, [...(category ? [category.data.title] : []), ...tags.map(tag => tag.data.title)]);
    if (category) add('category', category, entry);
    for (const tag of tags) add('tag', tag, entry);
  }
  const collator = new Intl.Collator(locale);
  const topics = blogTopicKinds.flatMap(kind => [...groups[kind].values()].sort((a, b) =>
    a.order - b.order || collator.compare(a.title, b.title) || a.slug.localeCompare(b.slug, 'en')));
  return { entries, topics, topicTitles };
}

export async function getBlogTopicPaths(locale: Locale) {
  const { topics } = await getBlog(locale);
  return topics.map(({ kind, slug }) => ({ params: { kind, slug }, props: { locale, selection: { kind, slug } } }));
}
