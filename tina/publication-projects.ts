import { referenceOption } from './taxonomy';

export function publicationProjectsField(locale: 'en' | 'ru') {
  return {
    type: 'object', name: 'relatedProjects', label: 'Related projects', list: true,
    description: 'Optional. Choose projects in this language. Published material cannot link a draft project.',
    ui: { itemProps: (item: { project?: string } | undefined) => ({
      label: item?.project?.split('/').pop()?.replace(/\.mdx?$/, '') || 'Project',
    }) },
    fields: [{
      type: 'reference', name: 'project', label: 'Project', required: true,
      collections: [locale === 'en' ? 'projectsEn' : 'projectsRu'], ui: { optionComponent: referenceOption },
    }],
  } as const;
}
