// Keep the legacy draft flag in the common fields during migration.
// Explicit editorial states provide the shared article/news contract.
export const publicationFields = [
  { type: 'string', name: 'editorialState', label: 'Editorial status',
    description: 'Choose Draft, Published or Archived. If unset, the legacy Draft checkbox determines visibility. A checked Draft checkbox always hides the material.',
    options: [
      { label: 'Draft', value: 'draft' },
      { label: 'Published', value: 'published' },
      { label: 'Archived', value: 'archived' },
    ] },
  { type: 'datetime', name: 'createdAt', label: 'Created at', description: 'Optional editorial date; never displayed to readers.' },
  { type: 'datetime', name: 'publishedAt', label: 'Published at', description: 'Required for published or archived materials. Keep the original date when editing.' },
  { type: 'datetime', name: 'updatedAt', label: 'Updated at', description: 'Set manually for substantial revisions only.' },
  { type: 'boolean', name: 'featured', label: 'Featured' },
] as const;
