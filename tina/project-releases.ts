import { isReleaseRepository, isAssetSuffix } from '../src/lib/releases/project-settings';

export const projectReleasesField = {
  type: 'object', name: 'releaseSettings', label: 'GitHub Releases',
  description: 'Configure local release snapshots and display options. Saving this form does not contact GitHub.',
  fields: [
    { type: 'string', name: 'repository', label: 'GitHub repository (owner/name)',
      description: 'Public repository, without URL. Locale variants of the same repository share one snapshot.',
      ui: { validate: (value: string | null | undefined) => !value || isReleaseRepository(value) ? undefined : 'Enter a public GitHub owner/name repository.' } },
    { type: 'boolean', name: 'syncEnabled', label: 'Enable release synchronization',
      description: 'Opt into future release-event updates. Does not hide the stored snapshot when disabled. Manual sync remains available.' },
    { type: 'boolean', name: 'includePrereleases', label: 'Include prereleases',
      description: 'Show preliminary releases separately from the latest stable version.' },
    { type: 'boolean', name: 'showVersion', label: 'Show latest version' },
    { type: 'boolean', name: 'showHistory', label: 'Show release history' },
    { type: 'boolean', name: 'showNotes', label: 'Show release notes / changelog' },
    { type: 'boolean', name: 'showDownloads', label: 'Show release downloads' },
    { type: 'object', name: 'assetFilters', label: 'Asset filename suffixes', list: true,
      description: 'Optional: include assets matching any suffix, ignoring case. No wildcards or regular expressions. Empty includes every asset. Maximum 32 entries.',
      ui: { itemProps: (item: any) => ({ label: item?.suffix || 'Asset suffix' }) },
      fields: [
        { type: 'string', name: 'suffix', label: 'Filename suffix', required: true,
          ui: { validate: (value: string | undefined) => isAssetSuffix(value) ? undefined : 'Enter a literal suffix, e.g. .rpm or -linux.tar.gz.' } },
      ],
    },
  ],
} as const;
