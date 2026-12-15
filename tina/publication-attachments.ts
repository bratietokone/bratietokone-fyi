import { isAttachmentPath } from '../src/lib/attachment-path.mjs';

export const publicationAttachmentsField = {
  type: 'object', name: 'attachments', label: 'Attachments', list: true,
  description: 'Place reviewed public files in public/downloads locally, then add their /downloads/ paths. Files are public even if the publication is a draft. Do not put private working files here.',
  ui: { itemProps: (item: { label?: string; path?: string } | undefined) => ({ label: item?.label || item?.path || 'Attachment' }) },
  fields: [
    { type: 'string', name: 'path', label: 'Public file path', required: true,
      description: 'For example /downloads/example/config.toml. No spaces, external URLs or HTML.',
      ui: { validate: (value: string | undefined) => isAttachmentPath(value) ? undefined : 'Enter an allowed /downloads/ file path.' } },
    { type: 'string', name: 'label', label: 'Download label', description: 'Optional; the file name is used if empty.' },
    { type: 'string', name: 'description', label: 'Description', ui: { component: 'textarea' } },
  ],
} as const;
