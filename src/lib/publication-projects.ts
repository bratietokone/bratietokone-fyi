import { getCollection, type CollectionEntry } from 'astro:content';
import { buildProjectRelations } from './project-relations.mjs';
import type { PublicationEntry } from './publications';

export async function getProjectRelations() {
  const [projects, articles, news] = await Promise.all([
    getCollection('projects'), getCollection('articles'), getCollection('news'),
  ]);
  return buildProjectRelations(projects, [...articles, ...news]);
}

export async function relatedProjects(entry: PublicationEntry) {
  return (await getProjectRelations()).projectsByPublication.get(entry.collection + ':' + entry.id) ?? [];
}

export async function relatedPublications(entry: CollectionEntry<'projects'>) {
  return (await getProjectRelations()).publicationsByProject.get(entry.id) ?? [];
}
