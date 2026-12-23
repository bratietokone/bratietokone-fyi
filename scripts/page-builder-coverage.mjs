import { readFile, writeFile } from 'node:fs/promises';
import { widgetRegistry } from '../src/widgets/registry.ts';

const output = new URL('../docs/page-builder-coverage.md', import.meta.url);
// Record only evidence checked against its assertions. Unlisted widgets
// may have incidental coverage, but still need an explicit review.
const evidence = {
  socialProof: '[openers](../tests/cms/openers.spec.ts): strip to badges, nested rating saved and reopened, preserved ordered linked logo, rebuilt markup.',
  quickStart: '[openers](../tests/cms/openers.spec.ts): nested command save/reopen, escaped visible text, exact multiline clipboard payload excluding prompt and comments, clean build.',
  countdown: '[openers](../tests/cms/openers.spec.ts): invalid date blocks Save without changing the file; corrected UTC timestamp and expiry text round-trip, deterministic expiry boundary and first load after expiry, UTC fallback in clean build; second same-type block add/reorder/hide/re-enable/delete preserves the original composition.',
  hero: '[widget settings](../tests/cms/widget-settings.spec.ts): text preview/inheritance, split and centered save/reopen/preview; centered fresh build.',
  content: '[Page Builder](../tests/cms/page-builder.spec.ts): disable/re-enable, byte-identical restoration, reopened fields, output order and delete; [widget settings](../tests/cms/widget-settings.spec.ts): split/text save/reopen, retained image fallback, live and clean-build markup.',
  features: '[home topics](../tests/cms/home-topics.spec.ts): cards preview, compact and grid save/reopen with tags; grid at 4/1 columns on desktop/mobile and in the fresh build. [Features sources](../tests/cms/features-sources.spec.ts): manual → categories → manual, saved card data/order and source settings retained in preview and fresh build; Services, Articles and News save/reopen with correct local publication links, no per-service link, and draft/archive/locale exclusion. Projects source prefers the local mini-site while legacy cards keep their external URL in preview and a fresh build. [Narrow composition](../tests/cms/home-narrow.spec.ts): unbroken card titles and visible URLs wrap without clipping at 340, 768 and 1440 px.',
  projects: '[collection sources](../tests/cms/collection-sources.spec.ts): manual and projects source, empty state, featured filter, limit and locale independence. [Card collections](../tests/cms/features-sources.spec.ts): Services, Articles and News save/reopen, unlinked service cards, full-card local publication links and resolved article tags in preview and fresh build. [Narrow composition](../tests/cms/home-narrow.spec.ts): unbroken card titles and visible URLs wrap without clipping at 340, 768 and 1440 px.',
  video: '[YouTube video](../tests/cms/youtube-video.spec.ts): invalid block URL disables Save; corrected URL, caption, language, accessible title and explicit zero start save/reopen; disabled neighbor is unchanged; live and rebuilt player stays inactive until clicked, with no live provider call in tests.',
  note: '[Page Builder](../tests/cms/page-builder.spec.ts) and [article reading](../tests/cms/article-reading.spec.ts): add/edit and public output; article reopen.',
  releaseDownloads: '[clean build](../tests/cms/check-isolated-build.mjs): asset markup and filters; [release builder](../tests/cms/release-builder.spec.ts): add/title/save/reopen, reordered live and rebuilt asset links.',
  releaseChangelog: '[clean build](../tests/cms/check-isolated-build.mjs): fixture release notes; [release builder](../tests/cms/release-builder.spec.ts): add/title/save/reopen, reordered live and rebuilt notes.',
  releaseHistory: '[project releases](../tests/cms/project-release-settings.spec.ts): rendered history follows project settings; [release builder](../tests/cms/release-builder.spec.ts): add/title/save/reopen, live visibility toggle and deletion, rebuilt absence.',
  releaseLatest: '[project releases](../tests/cms/project-release-settings.spec.ts): add/edit and render against a synthetic snapshot.',
  publications: '[collection sources](../tests/cms/collection-sources.spec.ts): ordering, limit, type, featured and locale selection using fixtures. [Widget settings](../tests/cms/widget-settings.spec.ts): latest/highlighted and all/news/articles save/reopen, empty featured-news state, responsive grid and rebuilt output.',
  steps: '[steps and timeline](../tests/cms/steps-timeline.spec.ts): vertical/horizontal save/reopen, edited item order, vertical illustration and horizontal numbered list in live and rebuilt output.',
  timeline: '[steps and timeline](../tests/cms/steps-timeline.spec.ts): vertical/alternating save/reopen, new dated ghost entry, responsive layout and rebuilt order.',
  featureTabs: '[tabs and Bento](../tests/cms/tabs-bento.spec.ts): reversed vertical preview; horizontal save/reopen, edited tab fields, keyboard selection and initial static panel visibility.',
  bento: '[tabs and Bento](../tests/cms/tabs-bento.spec.ts): 3/4 desktop columns, mobile column, saved card spans, image/link and added icon card; fresh-build markup.',
  gallery: '[gallery and integrations](../tests/cms/gallery-integrations.spec.ts): lightbox keyboard navigation, saved caption/alt/columns, disabled lightbox on reopen, responsive/static grid.',
  integrations: '[gallery and integrations](../tests/cms/gallery-integrations.spec.ts): saved logo alt/link/description, icon fallback, five desktop and two mobile columns, rebuilt markup.',
  stats: '[proof widgets](../tests/cms/proof-widgets.spec.ts): count-up off/on, formatted amount saved and reopened, reduced-motion value and rebuilt markup.',
  brands: '[proof widgets](../tests/cms/proof-widgets.spec.ts): grid/marquee, saved grayscale, boxing and linked logo; duplicate excluded from keyboard focus and hidden in reduced motion.',
  quote: '[proof widgets](../tests/cms/proof-widgets.spec.ts): saved quote and attribution, rating at 1/5 endpoints, rebuilt figure and rating label.',
  testimonials: '[testimonials and team](../tests/cms/testimonials-team.spec.ts): grid/masonry, saved nested review and rating, preserved logo icon and rebuilt markup.',
  pricing: '[offer widgets](../tests/cms/offer-widgets.spec.ts): single-rate prices including zero, optional period cleared, ribbon and CTA after save/reopen and fresh build; no dual-rate editing coverage.',
  comparison: '[offer widgets](../tests/cms/offer-widgets.spec.ts): feature matrix to Versus, group, ordered yes/no/text values, sticky mobile row heading, nested row add/reorder/remove with byte-exact restoration and fresh build.',
  faq: '[offer widgets](../tests/cms/offer-widgets.spec.ts): saved accordion open index, exclusive keyboard opening and matching optional FAQPage data; saved always-open grid with long text, 3/1 columns, both site themes, empty variant, live and rebuilt output.',
  team: '[testimonials and team](../tests/cms/testimonials-team.spec.ts): edited nested social URL/label and image alt, preserved second member, responsive layout and rebuilt links.',
  cta: '[offer widgets](../tests/cms/offer-widgets.spec.ts): card to banner, persisted link target and unchanged action order, new-tab link attributes in preview and clean build.',
  contact: '[offer widgets](../tests/cms/offer-widgets.spec.ts): saved email field, label, retained textarea and disclaimer, preview and rebuilt markup; no submission endpoint.',
  newsletter: '[offer widgets](../tests/cms/offer-widgets.spec.ts): band to card, persisted form action/method, local email validation and rebuilt markup; no submission.',
  stickyCta: '[offer widgets](../tests/cms/offer-widgets.spec.ts): saved mobile scroll threshold, reveal/hide around the boundary, mobile link visibility and desktop suppression, rebuilt markup.',
  support: '[support settings](../tests/cms/support-settings.spec.ts) and [fresh build](../tests/cms/check-isolated-build.mjs): ordered placement links, locale separation, project overrides; block placement switches and reopens without rewriting the registry.',
};

const formatOptions = field => `\`${field.name}\`: ${field.options.map(option => `\`${option.value}\``).join(', ')}`;
const fields = (items, prefix = '') => items.flatMap(field => {
  const name = prefix + field.name;
  return [{ ...field, name }, ...fields(field.fields ?? [], name + (field.kind === 'object-list' ? '[].' : '.'))];
});
const dash = items => items.length ? items.join('; ') : '—';
const knownNames = new Set(widgetRegistry.map(widget => widget.name));
for (const name of Object.keys(evidence)) {
  if (!knownNames.has(name)) throw new Error('Stale Page Builder evidence: ' + name);
}
const rows = widgetRegistry.map(widget => {
  const all = fields(widget.fields);
  const variants = all.filter(field => field.options && /^(preset|layout|layoutMode|orientation|variant)$/.test(field.name));
  const sources = all.filter(field => field.options && ['source.type', 'publicationSource'].includes(field.name));
  const required = all.filter(field => field.required).map(field => `\`${field.name}\``);
  return `| \`${widget.name}\` | ${widget.category} | ${dash(variants.map(formatOptions))} | ${dash(sources.map(formatOptions))} | ${dash(required)} | ${evidence[widget.name] ?? 'Not yet classified'} |`;
});
const markdown = [
  '# Page Builder coverage',
  '',
  'Generated from the Widget Registry by `node scripts/page-builder-coverage.mjs`.',
  'Use `node scripts/page-builder-coverage.mjs --check` to detect stale inventory.',
  '',
  `${rows.length} blocks. This is an inventory and evidence index, not a coverage percentage.`,
  'Preset/layout controls and explicit selectable data sources come from the registry. A dash in the source column does not rule out an implicit project or shared data source.',
  'Tina schema presence does not establish editor persistence, rendered output or visual coverage.',
  'For each block, track add/edit/reorder/disable/re-enable/remove/reopen, supported variants, fields and source modes, empty/boundary/long values, themes and responsive behavior.',
  'Only list assertions that run in disposable test workspaces. Do not refresh approved screenshot baselines to prove new coverage.',
  '',
  '| Registry block | Group | Presets / layouts | Selectable sources | Required fields | Recorded behavioral evidence (partial) |',
  '| --- | --- | --- | --- | --- | --- |',
  ...rows,
  '',
].join('\n');

if (process.argv.includes('--check')) {
  if (await readFile(output, 'utf8') !== markdown) {
    throw new Error('Page Builder matrix is stale. Run node scripts/page-builder-coverage.mjs.');
  }
} else {
  await writeFile(output, markdown);
}
