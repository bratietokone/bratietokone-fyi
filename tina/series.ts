import type { Collection } from 'tinacms';
import { isTaxonomyKey } from '../src/lib/taxonomy.mjs';
import { referenceOption } from './taxonomy';

export function seriesCollection(locale: 'en' | 'ru', label: string): Collection {
  const suffix = locale === 'en' ? 'En' : 'Ru';
  return {
    name: 'series' + suffix,
    label: 'Series — ' + label,
    path: 'src/content/series/' + locale,
    format: 'md',
    ui: {
      allowedActions: { createNestedFolder: false },
      // The title can contain Cyrillic and punctuation. Native Tina defaults
      // preserve uppercase and reset manually edited filenames after returning
      // from nested forms. Generate a valid, stable name from the required key.
      filename: {
        slugify: (values: Record<string, unknown>) =>
          typeof values.translationKey === 'string' && isTaxonomyKey(values.translationKey) ? values.translationKey : '',
        readonly: true,
        description: 'Generated from the stable translation key when creating the series.',
      },
    },
    fields: [
      { type: 'string', name: 'title', label: 'Title', isTitle: true, required: true,
        description: 'Keep the document filename stable when changing the title.' },
      { type: 'string', name: 'translationKey', label: 'Translation key', required: true,
        ui: { validate: (value: string) => isTaxonomyKey(value) ? undefined : 'Use a lowercase ASCII key with hyphens.' } },
      { type: 'string', name: 'description', label: 'Description', ui: { component: 'textarea' } },
      { type: 'image', name: 'cover', label: 'Cover' },
      { type: 'string', name: 'status', label: 'Status', required: true, options: [
        { label: 'Ongoing', value: 'ongoing' }, { label: 'Completed', value: 'completed' },
      ] },
      { type: 'object', name: 'items', label: 'Publications', list: true,
        description: 'Add articles or news in reading order. Drag to reorder. Draft and archived items are retained but skipped in public navigation.',
        ui: { itemProps: (item: { publication?: string } | undefined) => ({
          label: item?.publication ? item.publication.replace(/^src\/content\//, '') : 'Publication',
        }) },
        fields: [
          { type: 'reference', name: 'publication', label: 'Publication', required: true,
            collections: ['articles' + suffix, 'news' + suffix], ui: { optionComponent: referenceOption } },
        ],
      },
    ],
  } as Collection;
}
