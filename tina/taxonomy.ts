import { createElement } from 'react';
import type { Collection } from 'tinacms';
import { IconPickerField } from './fields/IconPickerField';
import { isTaxonomyKey } from '../src/lib/taxonomy.mjs';

export function taxonomyCollections(locale: 'en' | 'ru', label: string): Collection[] {
  const suffix = locale === 'en' ? 'En' : 'Ru';
  return (['categories', 'tags'] as const).map(kind => ({
    name: kind + suffix,
    label: (kind === 'categories' ? 'Categories' : 'Tags') + ' — ' + label,
    path: 'src/content/' + kind + '/' + locale,
    format: 'md',
    ui: { allowedActions: { createNestedFolder: false } },
    fields: [
      { type: 'string', name: 'title', label: 'Title', isTitle: true, required: true,
        description: 'Editable label. Keep the document filename stable when changing the title.' },
      { type: 'string', name: 'translationKey', label: 'Translation key', required: true,
        description: 'Stable key shared by optional translations of the same term.',
        ui: { validate: (value: string) => isTaxonomyKey(value) ? undefined : 'Use a lowercase ASCII key with hyphens.' } },
      { type: 'string', name: 'description', label: 'Description', ui: { component: 'textarea' } },
      ...(kind === 'categories' ? [
        { type: 'string', name: 'icon', label: 'Icon', ui: { component: IconPickerField } },
        { type: 'number', name: 'order', label: 'Order' },
      ] : []),
    ],
  } as Collection));
}

// A native reference uses live collection data rather than build-time options.
// The option shows the localized title as well as the stable searchable slug.
export function referenceOption(props: {title?: string}, sys: {filename: string}) {
  return createElement('span', null, (props.title || sys.filename) + ' (' + sys.filename + ')');
}

export function publicationTaxonomyFields(locale: 'en' | 'ru') {
  const suffix = locale === 'en' ? 'En' : 'Ru';
  return [
    { type: 'reference', name: 'category', label: 'Category', collections: ['categories' + suffix],
      description: 'Optional. Choose a category in this language.',
      ui: { optionComponent: referenceOption } },
    { type: 'object', name: 'tags', label: 'Tags', list: true,
      description: 'Select existing tags in this language; each tag may occur only once.',
      ui: { itemProps: (item: {tag?: string} | undefined) => ({
        label: item?.tag?.split('/').pop()?.replace(/\.md$/, '') || 'Tag',
      }) },
      fields: [
        { type: 'reference', name: 'tag', label: 'Tag', required: true, collections: ['tags' + suffix],
          ui: { optionComponent: referenceOption } },
      ] },
  ];
}
