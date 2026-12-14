import { isSupportId } from '../src/lib/support';

// IDs are explicit references, not copied URLs. Avoid a build-time options
// list that would become stale as the shared registry is edited in Tina.
export const projectSupportField = {
  type: 'object', name: 'support', label: 'Project support',
  description: 'Applies to Author support blocks on the overview and all project pages. The global footer is unchanged.',
  fields: [
    { type: 'string', name: 'mode', label: 'Support mode', options: [
      { label: 'Inherit site support', value: 'inherit' },
      { label: 'Selected platforms', value: 'selected' },
      { label: 'Disabled', value: 'disabled' },
    ] },
    { type: 'object', name: 'platforms', label: 'Selected platform IDs', list: true,
      description: 'Enter stable IDs from Author support. Only used in Selected mode; global registry order applies.',
      ui: { itemProps: (item: any) => ({ label: item?.id || 'Platform reference' }) },
      fields: [
        { type: 'string', name: 'id', label: 'Platform ID', required: true,
          ui: { validate: (value: string | undefined) => isSupportId(value) ? undefined : 'Enter a valid lowercase platform ID.' } },
      ],
    },
  ],
} as const;
