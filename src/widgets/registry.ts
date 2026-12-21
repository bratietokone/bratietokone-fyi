import { isYouTubeReference, isVideoStart } from '../lib/youtube.mjs';

export type WidgetCategory = 'Openers' | 'Content' | 'Proof' | 'Conversion' | 'Publishing';

export type FieldKind =
  | 'string'
  | 'icon'
  | 'text'
  | 'number'
  | 'boolean'
  | 'image'
  | 'select'
  | 'string-list'
  | 'object'
  | 'object-list';

export interface FieldOption {
  label: string;
  value: string;
}

export interface FieldDefinition {
  kind: FieldKind;
  name: string;
  label: string;
  description?: string;
  required?: boolean;
  defaultValue?: unknown;
  options?: FieldOption[];
  fields?: FieldDefinition[];
  min?: number;
  max?: number;
  itemLabelField?: string;
  validate?: (value: unknown) => string | undefined;
}

export interface WidgetDefinition {
  name: string;
  label: string;
  category: WidgetCategory;
  description: string;
  upstream: string[];
  fields: FieldDefinition[];
}

const str = (name: string, label: string, extra: Partial<FieldDefinition> = {}): FieldDefinition => ({ kind: 'string', name, label, ...extra });
const icon = (name: string, label: string, extra: Partial<FieldDefinition> = {}): FieldDefinition => ({ kind: 'icon', name, label, ...extra });
const text = (name: string, label: string, extra: Partial<FieldDefinition> = {}): FieldDefinition => ({ kind: 'text', name, label, ...extra });
const num = (name: string, label: string, extra: Partial<FieldDefinition> = {}): FieldDefinition => ({ kind: 'number', name, label, ...extra });
const bool = (name: string, label: string, extra: Partial<FieldDefinition> = {}): FieldDefinition => ({ kind: 'boolean', name, label, ...extra });
const image = (name: string, label: string, extra: Partial<FieldDefinition> = {}): FieldDefinition => ({ kind: 'image', name, label, ...extra });
const list = (name: string, label: string, fields: FieldDefinition[], extra: Partial<FieldDefinition> = {}): FieldDefinition => ({ kind: 'object-list', name, label, fields, ...extra });
const object = (name: string, label: string, fields: FieldDefinition[], extra: Partial<FieldDefinition> = {}): FieldDefinition => ({ kind: 'object', name, label, fields, ...extra });
const stringList = (name: string, label: string, extra: Partial<FieldDefinition> = {}): FieldDefinition => ({ kind: 'string-list', name, label, ...extra });
const select = (name: string, label: string, values: Array<string | [string, string]>, extra: Partial<FieldDefinition> = {}): FieldDefinition => ({
  kind: 'select',
  name,
  label,
  options: values.map((value) => Array.isArray(value) ? { value: value[0], label: value[1] } : { value, label: value }),
  ...extra,
});

const widgetBase = (): FieldDefinition[] => [
  bool('enabled', 'Enabled', { defaultValue: true }),
  str('id', 'Anchor ID'),
  bool('isDark', 'Dark section', { defaultValue: false }),
];

const spacingField = (): FieldDefinition => select('spacing', 'Vertical spacing', [
  ['inherit', 'Inherit page spacing'],
  ['none', 'None'],
  ['compact', 'Compact'],
  ['normal', 'Normal'],
  ['spacious', 'Spacious (AstroWind)'],
], { defaultValue: 'inherit', description: 'Override this page block only. Inherit uses Page layout → Section spacing.' });

const sectionBase = (): FieldDefinition[] => [
  ...widgetBase(),
  spacingField(),
  str('title', 'Title'),
  text('subtitle', 'Subtitle'),
  str('tagline', 'Tagline / eyebrow'),
];

const actionFields: FieldDefinition[] = [
  str('text', 'Text'),
  str('href', 'URL'),
  select('variant', 'Style', [['primary', 'Primary'], ['secondary', 'Secondary'], ['tertiary', 'Tertiary'], ['link', 'Link']], { defaultValue: 'primary' }),
  icon('icon', 'Icon'),
  select('target', 'Open', [['_self', 'Same tab'], ['_blank', 'New tab']], { defaultValue: '_self' }),
];

const sourceFields = (blogTopics = false): FieldDefinition[] => [
  select('type', 'Source', [
    ['manual', 'Manual items'],
    ['services', 'Services collection'],
    ['projects', 'Projects collection'],
    ['articles', 'Articles collection'],
    ['news', 'News collection'],
    ...(blogTopics ? [['blogCategories', 'Blog categories'], ['blogTags', 'Blog tags']] as [string, string][] : []),
  ], { defaultValue: 'manual' }),
  bool('featuredOnly', 'Featured only', { defaultValue: false,
    ...(blogTopics ? { description: 'Applies to content entries, not blog categories or tags.' } : {}) }),
  num('limit', 'Limit', { defaultValue: 6, min: 1, max: 24 }),
];

const simpleItemFields: FieldDefinition[] = [
  str('title', 'Title'),
  text('description', 'Description'),
  icon('icon', 'Icon'),
  str('href', 'URL'),
];

export const widgetRegistry: WidgetDefinition[] = [
  {
    name: 'hero',
    label: 'Hero',
    category: 'Openers',
    description: 'AstroWind Hero, Hero2 and HeroText behind one stable preset selector.',
    upstream: ['Hero', 'Hero2', 'HeroText'],
    fields: [
      ...sectionBase(),
      select('preset', 'Style', [['centered', 'Centered'], ['split', 'Split — text + image'], ['text', 'Text only']], { defaultValue: 'centered' }),
      str('badge', 'Badge'),
      text('content', 'Additional content'),
      list('actions', 'Actions', actionFields, { defaultValue: [], itemLabelField: 'text' }),
      image('image', 'Image'),
      str('imageAlt', 'Image alt text'),
      select('imageAspect', 'Image mode', [['cover', 'Cover'], ['auto', 'Natural / illustration']], { defaultValue: 'cover' }),
    ],
  },
  {
    name: 'socialProof',
    label: 'Social proof',
    category: 'Openers',
    description: 'Ratings, counts and trust badges.',
    upstream: ['SocialProof'],
    fields: [
      ...widgetBase(),
      spacingField(),
      select('layout', 'Layout', [['strip', 'Strip'], ['badges', 'Badges']], { defaultValue: 'strip' }),
      list('proofItems', 'Items', [
        str('value', 'Value'), str('label', 'Label'), icon('icon', 'Icon'), image('image', 'Image'), str('imageAlt', 'Image alt text'), str('href', 'URL'), num('rating', 'Rating', { min: 1, max: 5 }), str('color', 'Icon colour class'),
      ], { defaultValue: [], itemLabelField: 'value' }),
    ],
  },
  {
    name: 'quickStart',
    label: 'Quick start',
    category: 'Openers',
    description: 'Developer TL;DR with commands, facts and actions.',
    upstream: ['QuickStart'],
    fields: [
      ...sectionBase(),
      str('prompt', 'Prompt character', { defaultValue: '$' }),
      str('copyLabel', 'Copy label'),
      str('copiedLabel', 'Copied label'),
      list('commands', 'Commands', [str('command', 'Command'), str('comment', 'Comment')], { defaultValue: [], itemLabelField: 'command' }),
      list('quickItems', 'Facts', simpleItemFields, { defaultValue: [], itemLabelField: 'title' }),
      list('actions', 'Actions', actionFields, { defaultValue: [], itemLabelField: 'text' }),
      text('note', 'Note'),
    ],
  },
  {
    name: 'countdown',
    label: 'Countdown',
    category: 'Openers',
    description: 'Countdown to a launch or event date.',
    upstream: ['Countdown'],
    fields: [
      ...sectionBase(),
      str('date', 'Target date/time (ISO 8601)', {
        description: 'For example, 2040-01-02T03:04:05Z. Leave blank to omit the counter.',
        validate: value => value == null || value === '' ||
          (typeof value === 'string' && Number.isFinite(Date.parse(value)))
          ? undefined : 'Enter a valid date/time, for example 2040-01-02T03:04:05Z.',
      }),
      object('countdownLabels', 'Labels', [str('days', 'Days'), str('hours', 'Hours'), str('minutes', 'Minutes'), str('seconds', 'Seconds')]),
      str('expiredText', 'Expired text'),
      object('callToAction', 'Call to action', actionFields),
    ],
  },
  {
    name: 'features',
    label: 'Features',
    category: 'Content',
    description: 'Icon grid, icon cards or compact feature list.',
    upstream: ['Features', 'Features2', 'Features3'],
    fields: [
      ...sectionBase(),
      select('preset', 'Style', [['grid', 'Icon grid'], ['cards', 'Cards'], ['compact', 'Compact list']], { defaultValue: 'cards' }),
      num('columns', 'Columns', { defaultValue: 3, min: 2, max: 4 }),
      icon('defaultIcon', 'Default icon'),
      image('image', 'Section image'),
      str('imageAlt', 'Image alt text'),
      select('contentPosition', 'Image/content position', [['normal', 'Normal'], ['before', 'Image before content'], ['after', 'Image after content']], { defaultValue: 'normal' }),
      object('source', 'Data source', sourceFields(true)),
      list('featureItems', 'Features', simpleItemFields, { defaultValue: [], itemLabelField: 'title' }),
    ],
  },
  {
    name: 'featureTabs',
    label: 'Feature tabs',
    category: 'Content',
    description: 'Tabs with a different image for each feature.',
    upstream: ['FeatureTabs'],
    fields: [
      ...sectionBase(),
      select('orientation', 'Orientation', [['vertical', 'Vertical'], ['horizontal', 'Horizontal']], { defaultValue: 'vertical' }),
      bool('isReversed', 'Reverse layout', { defaultValue: false }),
      list('tabItems', 'Tabs', [str('title', 'Title'), text('description', 'Description'), icon('icon', 'Icon'), image('image', 'Image'), str('imageAlt', 'Image alt text')], { defaultValue: [], itemLabelField: 'title' }),
    ],
  },
  {
    name: 'bento',
    label: 'Bento grid',
    category: 'Content',
    description: 'Asymmetric visual card grid.',
    upstream: ['Bento'],
    fields: [
      ...sectionBase(),
      num('columns', 'Columns', { defaultValue: 3, min: 3, max: 4 }),
      list('bentoItems', 'Cards', [str('title', 'Title'), text('description', 'Description'), icon('icon', 'Icon'), str('href', 'URL'), image('image', 'Image'), str('imageAlt', 'Image alt text'), num('span', 'Column span', { defaultValue: 1, min: 1, max: 3 }), num('rowSpan', 'Row span', { defaultValue: 1, min: 1, max: 2 })], { defaultValue: [], itemLabelField: 'title' }),
    ],
  },
  {
    name: 'content',
    label: 'Content',
    category: 'Content',
    description: 'Text + optional image + supporting items.',
    upstream: ['Content'],
    fields: [
      ...sectionBase(),
      text('content', 'Content'),
      select('layoutMode', 'Content layout', [['split', 'Original text + image layout'], ['text', 'Text only / full width']], {
        defaultValue: 'split',
        description: 'Full-width reading layout when no image is set; the original AstroWind layout is retained if an image is present.',
      }),
      image('image', 'Image'),
      str('imageAlt', 'Image alt text'),
      select('imageAspect', 'Image aspect', [['1/1', 'Square'], ['4/3', 'Landscape 4:3'], ['3/4', 'Portrait 3:4'], ['auto', 'Natural']], { defaultValue: '1/1' }),
      num('columns', 'Item columns', { defaultValue: 2, min: 1, max: 4 }),
      bool('isReversed', 'Reverse image/text', { defaultValue: false }),
      bool('isAfterContent', 'Image after content', { defaultValue: false }),
      object('callToAction', 'Call to action', actionFields),
      list('contentItems', 'Items', simpleItemFields, { defaultValue: [], itemLabelField: 'title' }),
    ],
  },
  {
    name: 'steps',
    label: 'Steps',
    category: 'Content',
    description: 'Vertical or horizontal numbered steps.',
    upstream: ['Steps', 'Steps2'],
    fields: [
      ...sectionBase(),
      select('preset', 'Style', [['vertical', 'Vertical'], ['horizontal', 'Horizontal']], { defaultValue: 'vertical' }),
      image('image', 'Image'),
      str('imageAlt', 'Image alt text'),
      bool('isReversed', 'Reverse layout', { defaultValue: false }),
      object('callToAction', 'Call to action', actionFields),
      list('stepItems', 'Steps', simpleItemFields, { defaultValue: [], itemLabelField: 'title' }),
    ],
  },
  {
    name: 'timeline',
    label: 'Timeline',
    category: 'Content',
    description: 'History, roadmap or changelog.',
    upstream: ['Timeline'],
    fields: [
      ...sectionBase(),
      select('layout', 'Layout', [['vertical', 'Vertical'], ['alternate', 'Alternating']], { defaultValue: 'vertical' }),
      list('timelineItems', 'Entries', [str('date', 'Date'), str('title', 'Title'), text('description', 'Description'), icon('icon', 'Icon'), image('image', 'Image'), str('imageAlt', 'Image alt text'), bool('highlight', 'Highlight'), bool('ghost', 'Ghost / future')], { defaultValue: [], itemLabelField: 'title' }),
    ],
  },
  {
    name: 'gallery',
    label: 'Gallery',
    category: 'Content',
    description: 'Image grid with optional native lightbox.',
    upstream: ['Gallery'],
    fields: [
      ...sectionBase(),
      num('columns', 'Columns', { defaultValue: 3, min: 2, max: 4 }),
      bool('lightbox', 'Enable lightbox', { defaultValue: true }),
      list('galleryImages', 'Images', [image('src', 'Image'), str('alt', 'Alt text'), str('caption', 'Caption')], { defaultValue: [], itemLabelField: 'caption' }),
    ],
  },
  {
    name: 'projects',
    label: 'Projects / portfolio',
    category: 'Content',
    description: 'Portfolio and case-study cards; can be manual or collection-backed.',
    upstream: ['Projects'],
    fields: [
      ...sectionBase(),
      num('columns', 'Columns', { defaultValue: 3, min: 1, max: 4 }),
      object('source', 'Data source', sourceFields()),
      text('emptyMessage', 'Message when no projects are available'),
      object('callToAction', 'Call to action', actionFields),
      list('projectItems', 'Projects', [str('title', 'Title'), text('description', 'Description'), image('image', 'Image'), str('imageAlt', 'Image alt text'), stringList('tags', 'Tags', { defaultValue: [] }), str('href', 'URL'), str('linkText', 'Link text'), str('result', 'Result')], { defaultValue: [], itemLabelField: 'title' }),
    ],
  },
  {
    name: 'video',
    label: 'Video',
    category: 'Content',
    description: 'YouTube, Vimeo or self-hosted video with poster.',
    upstream: ['Video'],
    fields: [
      ...sectionBase(),
      str('src', 'Self-hosted video URL'),
      str('youtube', 'YouTube URL or ID', { description: 'YouTube playback loads on click. Use a local raster poster for YouTube.', validate: value => value == null || value === '' || isYouTubeReference(value) ? undefined : 'Enter a valid HTTPS YouTube URL or ID.' }),
      num('startAt', 'YouTube start time (seconds)', { min: 0, validate: value => value == null || isVideoStart(value) ? undefined : 'Enter non-negative whole seconds.' }),
      str('videoLanguage', 'Video language'),
      str('vimeo', 'Vimeo ID'),
      image('poster', 'Poster image'),
      str('posterAlt', 'Poster alt text'),
      str('caption', 'Caption'),
      str('videoTitle', 'Accessible video title'),
    ],
  },
  {
    name: 'integrations',
    label: 'Integrations',
    category: 'Content',
    description: 'Grid of tools and integrations.',
    upstream: ['Integrations'],
    fields: [
      ...sectionBase(),
      num('columns', 'Columns', { defaultValue: 3, min: 2, max: 6 }),
      list('integrationItems', 'Integrations', [str('name', 'Name'), text('description', 'Description'), icon('icon', 'Icon'), image('image', 'Image'), str('imageAlt', 'Image alt text'), str('href', 'URL')], { defaultValue: [], itemLabelField: 'name' }),
    ],
  },
  {
    name: 'note',
    label: 'Note / callout',
    category: 'Content',
    description: 'Single-line information, success or warning callout.',
    upstream: ['Note'],
    fields: [
      ...widgetBase(),
      str('title', 'Title'),
      text('noteDescription', 'Description'),
      select('variant', 'Variant', [['info', 'Info'], ['success', 'Success'], ['warning', 'Warning']], { defaultValue: 'info' }),
      icon('icon', 'Icon'),
    ],
  },
  {
    name: 'stats',
    label: 'Stats',
    category: 'Proof',
    description: 'Big numbers with optional count-up animation.',
    upstream: ['Stats'],
    fields: [
      ...sectionBase(),
      bool('countUp', 'Count-up animation', { defaultValue: false }),
      list('statItems', 'Stats', [str('amount', 'Amount'), str('title', 'Label'), icon('icon', 'Icon')], { defaultValue: [], itemLabelField: 'title' }),
    ],
  },
  {
    name: 'brands',
    label: 'Brands / logo cloud',
    category: 'Proof',
    description: 'Static or marquee logo cloud.',
    upstream: ['Brands'],
    fields: [
      ...sectionBase(),
      select('variant', 'Variant', [['grid', 'Grid'], ['marquee', 'Marquee']], { defaultValue: 'grid' }),
      bool('grayscale', 'Grayscale', { defaultValue: false }),
      bool('boxed', 'Boxed logos', { defaultValue: false }),
      list('brandImages', 'Logos', [image('src', 'Logo'), str('alt', 'Alt text'), str('href', 'URL')], { defaultValue: [], itemLabelField: 'alt' }),
    ],
  },
  {
    name: 'testimonials',
    label: 'Testimonials',
    category: 'Proof',
    description: 'Grid or masonry customer quotes.',
    upstream: ['Testimonials'],
    fields: [
      ...sectionBase(),
      select('layout', 'Layout', [['grid', 'Grid'], ['masonry', 'Masonry']], { defaultValue: 'grid' }),
      num('columns', 'Columns', { defaultValue: 3, min: 1, max: 4 }),
      object('callToAction', 'Call to action', actionFields),
      list('testimonialItems', 'Testimonials', [text('testimonial', 'Quote'), str('name', 'Name'), str('job', 'Role / company'), image('image', 'Portrait'), num('rating', 'Rating', { min: 1, max: 5 }), image('logo', 'Company logo'), icon('logoIcon', 'Company logo icon')], { defaultValue: [], itemLabelField: 'name' }),
    ],
  },
  {
    name: 'quote',
    label: 'Quote',
    category: 'Proof',
    description: 'One large quote.',
    upstream: ['Quote'],
    fields: [
      ...widgetBase(),
      spacingField(),
      text('quote', 'Quote'), str('name', 'Name'), str('job', 'Role / company'), image('image', 'Portrait'), str('imageAlt', 'Portrait alt text'), image('logo', 'Logo'), str('logoAlt', 'Logo alt text'), num('rating', 'Rating', { min: 1, max: 5 }),
    ],
  },
  {
    name: 'team',
    label: 'Team',
    category: 'Proof',
    description: 'People grid with bios and social links.',
    upstream: ['Team'],
    fields: [
      ...sectionBase(),
      num('columns', 'Columns', { defaultValue: 3, min: 1, max: 4 }),
      list('members', 'People', [str('name', 'Name'), str('role', 'Role'), image('image', 'Image'), str('imageAlt', 'Image alt text'), text('bio', 'Bio'), list('socials', 'Social links', [icon('icon', 'Icon'), str('href', 'URL'), str('ariaLabel', 'Accessible label')], { defaultValue: [], itemLabelField: 'ariaLabel' })], { defaultValue: [], itemLabelField: 'name' }),
    ],
  },
  {
    name: 'pricing',
    label: 'Pricing',
    category: 'Proof',
    description: 'Pricing plans with optional monthly/yearly labels.',
    upstream: ['Pricing'],
    fields: [
      ...sectionBase(),
      str('currency', 'Currency'),
      object('billingLabels', 'Billing labels', [str('monthly', 'Monthly'), str('yearly', 'Yearly')]),
      list('plans', 'Plans', [
        str('title', 'Title'), str('subtitle', 'Subtitle'), text('description', 'Description'), str('price', 'Price'), str('period', 'Period'), str('note', 'Note'), bool('hasRibbon', 'Ribbon'), str('ribbonTitle', 'Ribbon text'), bool('highlight', 'Highlight'), object('callToAction', 'Call to action', actionFields), list('features', 'Features', simpleItemFields, { defaultValue: [], itemLabelField: 'title' }),
      ], { defaultValue: [], itemLabelField: 'title' }),
    ],
  },
  {
    name: 'comparison',
    label: 'Comparison',
    category: 'Proof',
    description: 'Feature matrix or us-vs-them comparison.',
    upstream: ['Comparison'],
    fields: [
      ...sectionBase(),
      select('mode', 'Mode', [['features', 'Feature matrix'], ['versus', 'Versus']], { defaultValue: 'features' }),
      str('firstColumnLabel', 'First column label'),
      list('comparisonColumns', 'Columns', [str('title', 'Title'), str('subtitle', 'Subtitle'), bool('highlight', 'Highlight'), object('callToAction', 'Call to action', actionFields)], { defaultValue: [], itemLabelField: 'title' }),
      list('comparisonRows', 'Rows', [str('label', 'Label'), text('description', 'Description'), str('group', 'Group'), list('values', 'Values', [select('type', 'Type', [['yes', 'Yes'], ['no', 'No'], ['text', 'Text']], { defaultValue: 'text' }), str('text', 'Text')], { defaultValue: [], itemLabelField: 'text' })], { defaultValue: [], itemLabelField: 'label' }),
    ],
  },
  {
    name: 'faq',
    label: 'FAQ',
    category: 'Proof',
    description: 'Accordion or classic FAQ grid with optional JSON-LD.',
    upstream: ['FAQs'],
    fields: [
      ...sectionBase(),
      num('columns', 'Columns', { defaultValue: 2, min: 1, max: 4 }),
      bool('collapsible', 'Accordion', { defaultValue: true }),
      num('defaultOpen', 'Open question index (-1 = none)', { defaultValue: -1, min: -1, max: 99 }),
      bool('schema', 'FAQPage structured data', { defaultValue: false }),
      list('faqItems', 'Questions', [str('title', 'Question'), text('description', 'Answer')], { defaultValue: [], itemLabelField: 'title' }),
    ],
  },
  {
    name: 'cta',
    label: 'Call to action',
    category: 'Conversion',
    description: 'Closing CTA card or banner.',
    upstream: ['CallToAction'],
    fields: [
      ...sectionBase(),
      select('layout', 'Layout', [['card', 'Card'], ['banner', 'Banner']], { defaultValue: 'card' }),
      list('actions', 'Actions', actionFields, { defaultValue: [], itemLabelField: 'text' }),
    ],
  },
  {
    name: 'contact',
    label: 'Contact form',
    category: 'Conversion',
    description: 'AstroWind contact form. Backend action is configured separately.',
    upstream: ['Contact'],
    fields: [
      ...sectionBase(),
      list('inputs', 'Inputs', [select('type', 'Type', ['text', 'email', 'tel', 'url', 'number'], { defaultValue: 'text' }), str('name', 'Name'), str('label', 'Label'), str('autocomplete', 'Autocomplete'), str('placeholder', 'Placeholder')], { defaultValue: [], itemLabelField: 'label' }),
      object('textarea', 'Textarea', [str('label', 'Label'), str('name', 'Name'), str('placeholder', 'Placeholder'), num('rows', 'Rows', { defaultValue: 5, min: 1, max: 20 })]),
      str('disclaimer', 'Disclaimer'),
      str('button', 'Button text'),
      text('formDescription', 'Form description'),
    ],
  },
  {
    name: 'newsletter',
    label: 'Newsletter',
    category: 'Conversion',
    description: 'One-field signup band or card.',
    upstream: ['Newsletter'],
    fields: [
      ...sectionBase(),
      str('placeholder', 'Email placeholder'), str('button', 'Button text'), text('disclaimer', 'Disclaimer'), str('actionUrl', 'Form action URL'), select('method', 'Method', [['post', 'POST'], ['get', 'GET']], { defaultValue: 'post' }), str('fieldName', 'Field name', { defaultValue: 'email' }), select('layout', 'Layout', [['band', 'Band'], ['card', 'Card']], { defaultValue: 'band' }),
    ],
  },
  {
    name: 'stickyCta',
    label: 'Sticky mobile CTA',
    category: 'Conversion',
    description: 'Bottom bar that appears after scrolling.',
    upstream: ['StickyCTA'],
    fields: [
      ...widgetBase(),
      str('text', 'Button text'), str('href', 'URL'), str('label', 'Supporting label'), select('target', 'Open', [['_self', 'Same tab'], ['_blank', 'New tab']], { defaultValue: '_self' }), icon('icon', 'Icon'), num('showAfter', 'Show after scroll (px)', { defaultValue: 400, min: 0, max: 5000 }), bool('mobileOnly', 'Mobile only', { defaultValue: true }),
    ],
  },
  {
    name: 'support',
    label: 'Author support',
    category: 'Conversion',
    description: 'Shared author support links, filtered by locale and placement.',
    upstream: [],
    fields: [
      ...sectionBase(),
      select('placement', 'Show platforms for', [['blocks', 'Embedded blocks'], ['page', 'Support page']], { defaultValue: 'blocks' }),
    ],
  },
  {
    name: 'releaseLatest',
    label: 'Latest release',
    category: 'Publishing',
    description: 'Project release snapshot; rendered only in an owning mini-site with the corresponding GitHub Releases setting enabled.',
    upstream: [],
    fields: [...sectionBase()],
  },
  {
    name: 'releaseDownloads',
    label: 'Release downloads',
    category: 'Publishing',
    description: 'Project release snapshot; rendered only in an owning mini-site with the corresponding GitHub Releases setting enabled.',
    upstream: [],
    fields: [...sectionBase()],
  },
  {
    name: 'releaseChangelog',
    label: 'Release changelog',
    category: 'Publishing',
    description: 'Project release snapshot; rendered only in an owning mini-site with the corresponding GitHub Releases setting enabled.',
    upstream: [],
    fields: [...sectionBase()],
  },
  {
    name: 'releaseHistory',
    label: 'Release history',
    category: 'Publishing',
    description: 'Project release snapshot; rendered only in an owning mini-site with the corresponding GitHub Releases setting enabled.',
    upstream: [],
    fields: [...sectionBase()],
  },
  {
    name: 'publications',
    label: 'Publications',
    category: 'Publishing',
    description: 'Project-owned adapter for AstroWind blog latest/highlighted capability using our articles/news collections.',
    upstream: ['BlogLatestPosts', 'BlogHighlightedPosts'],
    fields: [
      ...sectionBase(),
      select('preset', 'Style', [['latest', 'Latest'], ['highlighted', 'Highlighted']], { defaultValue: 'latest' }),
      select('publicationSource', 'Content source', [['all', 'Articles + news'], ['articles', 'Articles'], ['news', 'News']], { defaultValue: 'all' }),
      text('emptyMessage', 'Message when no publications are available'),
      bool('featuredOnly', 'Featured only', { defaultValue: false }),
      num('limit', 'Limit', { defaultValue: 6, min: 1, max: 24 }),
    ],
  },
];

export const widgetRegistryByName = Object.fromEntries(widgetRegistry.map((widget) => [widget.name, widget])) as Record<string, WidgetDefinition>;
