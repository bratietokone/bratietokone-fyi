import { isYouTubeReference, isLocalVideoPoster, isVideoStart } from '../src/lib/youtube.mjs';

export const primaryVideoField = {
  type: 'object', name: 'primaryVideo', label: 'Primary video',
  description: 'Optional YouTube video or recorded stream. The external player loads only after visitor interaction.',
  fields: [
    { type: 'string', name: 'url', label: 'YouTube URL or ID',
      description: 'Watch, short, live, Shorts or embed URL. Clear to remove the video.',
      ui: { validate: (value: string | undefined) => !value?.trim() || isYouTubeReference(value) ? undefined : 'Enter a valid HTTPS YouTube video URL or ID.' } },
    { type: 'string', name: 'title', label: 'Video title' },
    { type: 'string', name: 'description', label: 'Video description', ui: { component: 'textarea' } },
    { type: 'string', name: 'language', label: 'Video language', description: 'Optional reader-facing language label.' },
    { type: 'image', name: 'poster', label: 'Local poster',
      ui: { validate: (value: string | undefined) => !value || isLocalVideoPoster(value) ? undefined : 'Select a local raster image from /images/.' } },
    { type: 'number', name: 'startAt', label: 'Start time in seconds',
      description: 'Optional override of the URL timestamp. Zero starts at the beginning.',
      ui: { validate: (value: number | null | undefined) => value == null || isVideoStart(value) ? undefined : 'Enter non-negative whole seconds.' } },
  ],
} as const;
