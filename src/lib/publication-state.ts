export const publicationStates = ['draft', 'published', 'archived'] as const;
export type PublicationState = typeof publicationStates[number];
export type PublicationVisibility = 'active' | 'public';

export interface PublicationStateFields {
  draft?: boolean;
  editorialState?: PublicationState | '' | null;
}

export interface PublicationDates extends PublicationStateFields {
  createdAt?: Date | null;
  publishedAt?: Date | null;
  updatedAt?: Date | null;
}

// A legacy draft is a safety lock even if a new status has been selected.
// Existing documents without editorialState retain their old visibility.
export function publicationState(data: PublicationStateFields): PublicationState {
  return data.draft === true ? 'draft' : data.editorialState || 'published';
}

export function publicationVisible(data: PublicationStateFields, visibility: PublicationVisibility = 'active'): boolean {
  const state = publicationState(data);
  return state === 'published' || (visibility === 'public' && state === 'archived');
}

export function publicationDateIssues(data: PublicationDates): { field: 'publishedAt' | 'createdAt' | 'updatedAt'; message: string }[] {
  const issues: ReturnType<typeof publicationDateIssues> = [];
  if (publicationVisible(data, 'public') && !data.publishedAt) {
    issues.push({ field: 'publishedAt', message: 'Published and archived materials require a publication date' });
  }
  if (data.createdAt && data.publishedAt && data.createdAt > data.publishedAt) {
    issues.push({ field: 'createdAt', message: 'Creation date must not follow publication date' });
  }
  if (data.updatedAt && data.publishedAt && data.updatedAt < data.publishedAt) {
    issues.push({ field: 'updatedAt', message: 'Update date must not precede publication date' });
  }
  if (data.updatedAt && data.createdAt && data.updatedAt < data.createdAt && !data.publishedAt) {
    issues.push({ field: 'updatedAt', message: 'Update date must not precede creation date' });
  }
  return issues;
}
