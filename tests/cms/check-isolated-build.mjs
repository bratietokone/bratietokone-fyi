import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { access, copyFile, mkdir, mkdtemp, readFile, stat, unlink, writeFile } from 'node:fs/promises';
import { constants } from 'node:fs';
import { join } from 'node:path';
import { createCmsWorkspace, installCmsFixture, installCmsSettingsFixture, installCmsLocaleFixtures, commitWorkspaceBaseline,
  fixturePath, builderFixturePath, widgetFixturePath, offerFixturePath, openersFixturePath, featureSourceFixturePath, featureCollectionFixturePath, iconFixturePath, chromeFixturePath,
  siteSettingsPath, themeSettingsPath, russianSettingsPath, localeConfigPath,
  russianPagePath, russianRequiredPages, repositoryRoot } from '../helpers/cms-workspace.mjs';
import { createProcessGroup, startCmsServers, siteOrigin, tinaOrigin } from '../helpers/cms-processes.mjs';
import { recoveryArticlePath, recoveryPagePath, recoveryServicePath, recoveryNewsPath, recoveryTopics, mixedMarkdownPath, installCmsCollectionFixtures, collectionFixturePaths, collectionCreatedPaths, collectionPagePaths, taxonomyEditedPaths, taxonomyCreatedPaths, seriesCreatedPath } from '../helpers/cms-collections.mjs';
import { projectRecovery, installProjectFixtures, projectFixturePaths, projectCreatedPaths, releaseBuilderFile, releaseBuilderSlug } from '../helpers/cms-projects.mjs';

import { mediaBytes, mediaPath, mediaUrl, recoveryMediaBytes, recoveryMediaUrl, recoveryNewsUrl, replacementUrl, transferPath, transferPng, transferUrl } from '../helpers/cms-media-fixture.mjs';
import { newsReferencePaths, verifyNewsReferenceBuild } from '../helpers/cms-news-references.mjs';
import { localizedOutputProbePaths, verifyLocalizedOutputBuild } from '../helpers/cms-localized-publications.mjs';
import { installVisualFixture, runVisualFixture, clearVisualOutputs } from '../helpers/visual-fixture.mjs';

const editor = process.argv.includes('--editor');
const visual = process.argv.includes('--visual');
const inlineProbe = process.argv.includes('--inline-video-probe');
const linkProbe = process.argv.includes('--link-probe') || inlineProbe;
const relatedProjectNewsPath = 'src/content/news/en/cms-detail.md';
const linkProbePath = 'src/content/news/en/cms-archived.md';
const inlineProbePath = 'src/content/articles/en/cms-archived.md';
if (linkProbe && (!editor || visual || process.env.CI)) {
  throw new Error('Focused editor probes are local-only, require --editor and cannot be combined with --visual');
}
if (visual && !editor) throw new Error('--visual requires --editor; use npm run test:visual for standalone checks');
if (visual) await clearVisualOutputs(repositoryRoot);
let browserExecutable;
if (editor) {
  // Resolve only the installed pinned browser executable from the original
  // Playwright installation, not its HOME or other inherited environment.
  const { chromium } = await import('@playwright/test');
  browserExecutable = chromium.executablePath();
  await access(browserExecutable, constants.X_OK);
}

const supportPath = 'src/config/support/support.json';
const supportPages = ['en', 'ru'].map(locale => 'src/content/pages/' + locale + '/cms-support-fixture.md');
const homePreviewPages = ['en', 'ru'].map(locale => 'src/content/pages/' + locale + '/cms-home-composition.md');
const homeReorderPage = 'src/content/pages/en/cms-home-reorder.md';
const homeNarrowPage = 'src/content/pages/en/cms-home-narrow.md';
const reservedBlogPage = 'src/content/pages/en/blog.md';
const reservedBlogFixture = draft => [
  '---', 'title: CMS reserved slug probe', 'translationKey: cms-reserved-slug-probe',
  'draft: ' + draft, '---', '', 'Synthetic ordinary page.', '',
].join('\n');
const duplicateProjectPaths = [
  'src/content/projects/en/cms-route-probe.md',
  'src/content/project-pages/en/cms-route-original.md',
  'src/content/project-pages/en/cms-route-alternate.md',
];
const protectedPaths = [...new Set([
  mediaPath, transferPath, supportPath, ...supportPages, ...homePreviewPages, homeReorderPage, homeNarrowPage, reservedBlogPage, ...duplicateProjectPaths, ...newsReferencePaths, ...localizedOutputProbePaths, ...projectFixturePaths, ...projectCreatedPaths,
  'src/content/pages/en/home.md', siteSettingsPath, themeSettingsPath, russianSettingsPath, localeConfigPath,
  fixturePath, builderFixturePath, widgetFixturePath, offerFixturePath, openersFixturePath, featureSourceFixturePath, featureCollectionFixturePath, iconFixturePath, chromeFixturePath,
  relatedProjectNewsPath, russianPagePath, ...russianRequiredPages, ...collectionFixturePaths, ...collectionCreatedPaths, ...taxonomyCreatedPaths, seriesCreatedPath,
])].map((path) => join(repositoryRoot, path));
// The real site may already have Russian pages or even matching fixture slugs.
// Capture their original bytes (or absence) instead of requiring them not to exist.
const optionalBytes = (path) => readFile(path).catch((error) => {
  if (error.code === 'ENOENT') return null;
  throw error;
});
const originalFiles = await Promise.all(protectedPaths.map(optionalBytes));
const workspace = await createCmsWorkspace();
const group = createProcessGroup(workspace);
const interrupt = () => group.interrupt();
process.on('SIGINT', interrupt);
process.on('SIGTERM', interrupt);
const npm = (args, env = {}) => group.run('npm', args, {
  ASTRO_TELEMETRY_DISABLED: '1', ...env,
});
const git = (directory, args) => execFileSync('git', args, {
  cwd: directory, env: workspace.env, encoding: 'utf8',
  stdio: ['ignore', 'pipe', 'pipe'],
});
const contentStatus = (directory) => git(directory, [
  'status', '--porcelain=v1', '--untracked-files=all', '--',
  'src/content', 'src/config/theme', 'src/config/support', 'src/config/releases', 'public/images', 'public/downloads', localeConfigPath,
]);

async function verifyInlineVideoBuild() {
  const inlineArticle = await readFile(join(workspace.directory, 'dist/articles/cms-archived/index.html'), 'utf8');
  assert.match(inlineArticle, /data-inline-video-template/);
  assert.match(inlineArticle, /YouTube: CMS first inline video/);
  assert.match(inlineArticle, /YouTube: CMS second inline video/);
  assert.match(inlineArticle, /<p(?:\s[^>]*)?>\s*<a\b[^>]*\bhref="https:\/\/youtu\.be\/ExampleID12"[^>]*>\s*YouTube: CMS added inline video\s*<\/a>\s*<\/p>/);
  assert.match(inlineArticle, /href="https:\/\/youtu\.be\/ExampleID12"/);
  assert.doesNotMatch(inlineArticle, /<iframe\b/);
  const inlineNews = await readFile(join(workspace.directory, 'dist/ru/news/cms-archived/index.html'), 'utf8');
  assert.match(inlineNews, /YouTube: Запись трансляции/);
  assert.doesNotMatch(inlineNews, /<iframe\b/);
}

async function verifyReleaseBuilderBuild() {
  const output = await readFile(join(workspace.directory, 'dist/projects', releaseBuilderSlug, 'index.html'), 'utf8');
  assert.deepEqual(Array.from(output.matchAll(/data-release-widget="([^"]+)"/g), match => match[1]),
    ['releaseChangelog', 'releaseDownloads']);
  assert.match(output, /CMS added changelog[\s\S]*Fixture notes v1-stable[\s\S]*CMS added downloads[\s\S]*href="[^"]+\/v1-stable\/cms-tool\.rpm"/);
  assert.doesNotMatch(output, /CMS added history|v0-old|v2-preview|cms-tool\.zip/);
}

async function verifyPublicationsWidgetBuild() {
  const html = await readFile(join(workspace.directory, 'dist/cms-widget-settings/index.html'), 'utf8');
  const section = html.match(/<section\b[^>]*\bid="cms-widget-publications"[^>]*>[\s\S]*?<\/section>/)?.[0];
  assert.ok(section, 'Missing the saved Publications widget');
  assert.match(section, /md:grid-cols-2/);
  assert.match(section, /href="\/articles\/cms-older\/"/);
  assert.doesNotMatch(section, /lg:grid-cols-3|href="\/news\/|cms-archived|cms-excluded-draft|CMS widget has no matching publications/);
}

async function verifyStepsTimelineBuild() {
  const html = await readFile(join(workspace.directory, 'dist/cms-widget-settings/index.html'), 'utf8');
  function section(id) {
    const value = html.match(new RegExp('<section\\b[^>]*\\bid="' + id + '"[^>]*>[\\s\\S]*?<\\/section>'))?.[0];
    assert.ok(value, 'Missing the saved ' + id + ' block');
    return value;
  }
  const steps = section('cms-widget-steps');
  assert.match(steps, /<ul[^>]*space-y-10[\s\S]*CMS step review[\s\S]*CMS step prepare saved/);
  assert.doesNotMatch(steps, /CMS steps illustration/);
  const timeline = section('cms-widget-timeline');
  assert.match(timeline, /lg:grid-cols-2[\s\S]*Spring 2024[\s\S]*CMS timeline start[\s\S]*border-dashed[\s\S]*Winter 2024[\s\S]*CMS timeline future/);
}

async function verifyTabsBentoBuild() {
  const html = await readFile(join(workspace.directory, 'dist/cms-widget-settings/index.html'), 'utf8');
  function section(id) {
    const found = html.match(new RegExp('<section\\b[^>]*\\bid="' + id + '"[^>]*>[\\s\\S]*?<\\/section>'))?.[0];
    assert.ok(found, 'Missing the saved widget: ' + id);
    return found;
  }
  const tabs = section('cms-widget-tabs');
  assert.match(tabs, /role="tablist"[^>]*aria-orientation="horizontal"/);
  assert.match(tabs, /role="tabpanel"[^>]*id="cms-widget-tabs-panel-1"[^>]*aria-labelledby="cms-widget-tabs-tab-1"[^>]*hidden/);
  assert.match(tabs, /CMS tab detail saved/);
  assert.match(tabs, /alt="CMS saved detail illustration"/);
  const bento = section('cms-widget-bento');
  assert.match(bento, /lg:grid-cols-4/);
  assert.match(bento, /href="\/about\/"[^>]*lg:col-span-3[^>]*md:row-span-2/);
  assert.match(bento, /alt="CMS Bento illustration"/);
  assert.match(bento, /data-icon="tabler:server"/);
  assert.match(bento, /CMS Bento icon card/);
}

async function verifyGalleryIntegrationsBuild() {
  const html = await readFile(join(workspace.directory, 'dist/cms-widget-settings/index.html'), 'utf8');
  function section(id) {
    const found = html.match(new RegExp('<section\\b[^>]*\\bid="' + id + '"[^>]*>[\\s\\S]*?<\\/section>'))?.[0];
    assert.ok(found, 'Missing the saved widget: ' + id);
    return found;
  }
  const gallery = section('cms-widget-gallery');
  assert.match(gallery, /lg:grid-cols-4/);
  assert.match(gallery, /<button\b[^>]*disabled[^>]*>[\s\S]*alt="CMS gallery logo saved"[\s\S]*CMS gallery second frame saved/);
  assert.doesNotMatch(gallery, /<dialog\b|data-aw-gallery-open/);
  const integrations = section('cms-widget-integrations');
  assert.match(integrations, /lg:grid-cols-5/);
  assert.match(integrations, /data-icon="tabler:server"/);
  assert.match(integrations, /href="\/about\/"[^>]*target="_blank"[^>]*rel="noopener noreferrer"/);
  assert.match(integrations, /alt="CMS integration logo saved"/);
  assert.match(integrations, /CMS integration description saved/);
}

async function verifyProofWidgetsBuild() {
  const html = await readFile(join(workspace.directory, 'dist/cms-widget-settings/index.html'), 'utf8');
  function section(id) {
    const found = html.match(new RegExp('<section\\b[^>]*\\bid="' + id + '"[^>]*>[\\s\\S]*?<\\/section>'))?.[0];
    assert.ok(found, 'Missing the saved widget: ' + id);
    return found;
  }
  assert.match(section('cms-widget-stats'), /<aw-stats\b[^>]*data-count-up[\s\S]*data-aw-amount="42\.5%"[^>]*>42\.5%<\/div>/);
  const brands = section('cms-widget-brands');
  assert.match(brands, /aw-marquee-track[\s\S]*aw-marquee-track[^>]*aria-hidden="true"[\s\S]*href="\/about\/"[^>]*tabindex="-1"/);
  assert.match(brands, /alt="CMS saved brand mark"/);
  const quote = section('cms-widget-quote');
  assert.match(quote, /aria-label="5 out of 5 stars"[\s\S]*<blockquote>[\s\S]*CMS saved proof quote\.[\s\S]*<figcaption[^>]*>[\s\S]*CMS saved author[\s\S]*CMS saved role/);
}

async function verifyTestimonialsTeamBuild() {
  const html = await readFile(join(workspace.directory, 'dist/cms-widget-settings/index.html'), 'utf8');
  function section(id) {
    const found = html.match(new RegExp('<section\\b[^>]*\\bid="' + id + '"[^>]*>[\\s\\S]*?<\\/section>'))?.[0];
    assert.ok(found, 'Missing the saved widget: ' + id);
    return found;
  }
  const testimonials = section('cms-widget-testimonials');
  assert.match(testimonials, /lg:columns-4[\s\S]*aria-label="4 out of 5 stars"[\s\S]*CMS saved review\.[\s\S]*CMS first reviewer[\s\S]*data-icon="tabler:server"[\s\S]*CMS second reviewer/);
  const team = section('cms-widget-team');
  assert.match(team, /lg:grid-cols-4/);
  assert.match(team, /alt="CMS saved team image"/);
  assert.match(team, /href="\/about\/"[^>]*aria-label="CMS contributor profile"[^>]*target="_blank"[^>]*rel="noopener noreferrer"/);
  assert.match(team, /CMS example contributor[\s\S]*CMS example collaborator/);
}

async function verifySupportWidgetBuild() {
  const html = await readFile(join(workspace.directory, 'dist/cms-widget-settings/index.html'), 'utf8');
  const section = html.match(/<section\b[^>]*\bid="cms-widget-support"[^>]*>[\s\S]*?<\/section>/)?.[0];
  assert.ok(section, 'Missing the saved Author Support widget');
  assert.match(section, /data-support-placement="page"/);
  assert.doesNotMatch(section, /data-support-placement="blocks"|support-footer|support-disabled/);
  assert.deepEqual(Array.from(section.matchAll(/<a\b[^>]*\shref="([^"]+)"/g), match => match[1]),
    ['https://example.invalid/support-added', 'https://example.invalid/support-shared']);
}

async function verifyOfferWidgetBuild() {
  const html = await readFile(join(workspace.directory, 'dist/cms-offer-widgets/index.html'), 'utf8');
  function section(id) {
    const found = html.match(new RegExp('<section\\b[^>]*\\bid="cms-offer-' + id + '"[^>]*>[\\s\\S]*?<\\/section>'))?.[0];
    assert.ok(found, 'Missing the saved widget: ' + id);
    return found;
  }
  const pricing = section('pricing');
  assert.match(pricing, /CMS updated badge[\s\S]*€<\/span>\s*<span[^>]*>12<\/span>/);
  assert.match(pricing, />12<\/span>\s*<\/div>\s*<span[^>]*>\s*<\/span>/);
  assert.match(pricing, />0<\/span>\s*<\/div>\s*<span[^>]*>\s*\/ month\s*<\/span>/);
  assert.match(pricing, /href="\/about\/"[^>]*>[\s\S]*CMS read about Starter/);
  assert.doesNotMatch(pricing, /CMS starter badge|aria-label="Billing period"/);
  const comparison = section('comparison');
  assert.match(comparison, /<th\b[^>]*scope="colgroup"[^>]*>\s*CMS core features/);
  assert.match(comparison, /CMS Starter[\s\S]*Recommended/);
  assert.match(comparison, /CMS availability[\s\S]*aria-label="Included"[\s\S]*aria-label="Not included"[\s\S]*CMS limited with approval/);
  assert.doesNotMatch(comparison, /CMS response time|CMS within two days/);
  const faq = section('faq');
  assert.match(faq, /<details\b[^>]*\sopen\b[^>]*>\s*<summary\b[^>]*>[\s\S]*?<h3\b[^>]*>CMS second question\?/);
  const json = faq.match(/<script\b[^>]*type="application\/ld\+json"[^>]*>([^<]+)<\/script>/)?.[1];
  assert.ok(json, 'Missing the FAQ structured data');
  const data = JSON.parse(json);
  assert.equal(data['@type'], 'FAQPage');
  assert.deepEqual(data.mainEntity.map(({ acceptedAnswer }) => acceptedAnswer.text),
    ['CMS first answer.', 'CMS revised second answer.']);
  const faqGrid = section('faq-grid');
  assert.match(faqGrid, /lg:grid-cols-3/);
  assert.match(faqGrid, /CMS long answer for layout testing\.[\s\S]*?The final words must remain visible\./);
  assert.doesNotMatch(faqGrid, /<details\b|application\/ld\+json/);
  const faqEmpty = section('faq-empty');
  assert.match(faqEmpty, /CMS empty questions/);
  assert.doesNotMatch(faqEmpty, /<details\b|<h3\b|application\/ld\+json/);
  const cta = section('cta');
  assert.match(cta, /rounded-2xl bg-primary/);
  assert.match(cta, /<a\b(?=[^>]*\bhref="\/publications\/")(?=[^>]*\btarget="_blank")(?=[^>]*\brel="noopener noreferrer")[^>]*>[\s\S]*?CMS read the blog[\s\S]*?href="\/projects\/"[^>]*>[\s\S]*?CMS see projects/);
  const sticky = html.match(/<aw-sticky-cta\b[^>]*\bid="cms-offer-sticky"[^>]*>[\s\S]*?<\/aw-sticky-cta>/)?.[0];
  assert.ok(sticky, 'Missing the saved Sticky CTA');
  assert.match(sticky, /data-show-after="160"/);
  assert.match(sticky, /md:hidden/);
  assert.match(sticky, /CMS updated sticky label[\s\S]*?href="\/projects\/"[^>]*>[\s\S]*?CMS sticky action/);
  const contact = section('contact');
  assert.match(contact, /<form>/);
  assert.match(contact, /<label\b[^>]*for="cms-reply"[^>]*>\s*CMS reply address/);
  assert.match(contact, /<input\b(?=[^>]*\btype="email")(?=[^>]*\bname="cms-reply")(?=[^>]*\bplaceholder="CMS updated contact address")[^>]*>/);
  assert.match(contact, /<textarea\b[^>]*\bname="cms-message"[^>]*\brows="4"/);
  assert.match(contact, /CMS sample consent[\s\S]*?CMS updated contact button/);
  const newsletter = section('newsletter');
  assert.match(newsletter, /max-w-2xl/);
  assert.match(newsletter, /<form\b(?=[^>]*\baction="\/cms-mail-preview\/")(?=[^>]*\bmethod="get")(?=[^>]*\bname="cms-signup")[^>]*>/);
  assert.match(newsletter, /<input\b(?=[^>]*\btype="email")(?=[^>]*\bname="email")(?=[^>]*\brequired\b)[^>]*>/);
  assert.match(newsletter, /CMS updated signup button/);
}

function assertRejectedAstroBuild(astro, outDir, diagnostic) {
  assert.throws(() => execFileSync(astro, ['build', '--outDir', outDir], {
    cwd: workspace.directory, env: { ...workspace.env, ASTRO_TELEMETRY_DISABLED: '1' },
    encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 90000,
  }), error => {
    assert.ifError(error.code);
    assert.equal(error.status, 1, 'Expected a controlled build failure');
    assert.match((error.stdout ?? '') + (error.stderr ?? ''), diagnostic);
    return true;
  });
}

async function verifyReservedPageBuild() {
  // Run after the editor and visual checks. Astro's build cache can retain
  // entries from a failed build; never feed this fixture into another check.
  const before = contentStatus(workspace.directory);
  const file = join(workspace.directory, reservedBlogPage);
  const draftOut = join(workspace.root, 'reserved-route-draft');
  const failedOut = join(workspace.root, 'reserved-route-published');
  const astro = join(workspace.directory, 'node_modules', '.bin', 'astro');
  const args = ['build', '--outDir'];
  console.log('[cms] Checking the reserved Blog route in a separate build output');
  await writeFile(file, reservedBlogFixture(true), { flag: 'wx' });
  try {
    await group.run(astro, [...args, draftOut], { ASTRO_TELEMETRY_DISABLED: '1' });
    assert.doesNotMatch(await readFile(join(draftOut, 'blog/index.html'), 'utf8'), /CMS reserved slug probe/);
    await writeFile(file, reservedBlogFixture(false));
    assertRejectedAstroBuild(astro, failedOut, /Reserved page route "en\/blog": choose a different slug/);
    await assert.rejects(stat(join(failedOut, 'blog/index.html')), { code: 'ENOENT' });
  } finally {
    await unlink(file);
    assert.equal(contentStatus(workspace.directory), before, 'The reserved-route test must leave no content edits');
  }
  console.log('[cms] Draft leaves Blog intact; the published collision is rejected');
}

async function verifyDuplicateProjectPageBuild() {
  const before = contentStatus(workspace.directory);
  const astro = join(workspace.directory, 'node_modules', '.bin', 'astro');
  const draftOut = join(workspace.root, 'project-route-draft');
  const output = 'projects/cms-route-probe/guide/index.html';
  const [owner, original, duplicate] = duplicateProjectPaths.map(path => join(workspace.directory, path));
  const ownerFixture = ['---', 'title: CMS route probe', 'translationKey: cms-route-probe',
    'draft: false', 'status: active', 'miniSite: true', '---', ''].join('\n');
  const child = (key, title, path, draft) => ['---', 'title: ' + title, 'translationKey: ' + key,
    'project: cms-route-probe', 'path: ' + path, 'draft: ' + draft, '---', '', 'Synthetic guide.', ''].join('\n');
  const alternate = (path, draft) => child('cms-route-alternate', 'CMS alternate guide', path, draft);
  const created = [];
  try {
    for (const [file, contents] of [
      [owner, ownerFixture],
      [original, child('cms-route-original', 'CMS original guide', 'guide', false)],
      [duplicate, alternate('alternate', true)],
    ]) {
      await writeFile(file, contents, { flag: 'wx' });
      created.push(file);
    }
    await group.run(astro, ['build', '--outDir', draftOut], { ASTRO_TELEMETRY_DISABLED: '1' });
    const html = await readFile(join(draftOut, output), 'utf8');
    assert.match(html, /CMS original guide/);
    assert.doesNotMatch(html, /CMS alternate guide/);

    await assert.rejects(stat(join(draftOut, 'projects/cms-route-probe/alternate/index.html')), { code: 'ENOENT' });
    // Draft project pages reserve their configured path too.
    for (const draft of [true, false]) {
      await writeFile(duplicate, alternate('guide', draft));
      const failedOut = join(workspace.root, draft ? 'project-route-collision-draft' : 'project-route-collision-published');
      assertRejectedAstroBuild(astro, failedOut, /Duplicate project page route: cms-route-probe\/guide/);
      await assert.rejects(stat(join(failedOut, output)), { code: 'ENOENT' });
    }
  } finally {
    await Promise.all(created.map(file => unlink(file)));
    assert.equal(contentStatus(workspace.directory), before, 'The project route probe must leave no content edits');
  }
  console.log('[cms] A distinct draft path is safe; duplicate paths are rejected even for a draft');
}

async function verifyRestoredLinkedTaxonomyBuild() {
  const article = await readFile(join(workspace.directory, 'dist/articles/cms-older/index.html'), 'utf8');
  assert.match(article, /<span>Engineering<\/span>/);
  assert.match(article, />Test<\/li>/);
  for (const route of ['blog/category/engineering', 'blog/tag/test']) {
    const term = await readFile(join(workspace.directory, 'dist', route, 'index.html'), 'utf8');
    assert.match(term, /href="\/articles\/cms-older\/"/);
  }
}

async function verifySavedVideoBlock() {
  const html = await readFile(join(workspace.directory, 'dist/cms-video-fixture/index.html'), 'utf8');
  assert.match(html, /CMS saved Page Builder video/);
  assert.match(html, /CMS saved block caption/);
  assert.match(html, /Finnish/);
  assert.match(html, /data-video-src="https:\/\/www\.youtube-nocookie\.com\/embed\/ExampleID06\?autoplay=0"/);
  assert.match(html, /href="https:\/\/www\.youtube\.com\/watch\?v=ExampleID06"/);
  assert.doesNotMatch(html, /<iframe\b|ExampleID02|ExampleID03/);
}

async function verifyHomeReorderBuild() {
  const html = await readFile(join(workspace.directory, 'dist/cms-home-reorder/index.html'), 'utf8');
  const sections = Array.from(html.matchAll(/<section\b[^>]*\bid="(cms-mixed-[\w-]+)"[^>]*>[\s\S]*?<\/section>/g));
  assert.deepEqual(sections.map(section => section[1]),
    ['cms-mixed-projects', 'cms-mixed-categories', 'cms-mixed-publications']);
  assert.match(sections[0][0], /CMS mixed projects after reorder/);
  assert.match(sections[0][0], /href="\/projects\/cms-mini\/"/);
  assert.match(sections[1][0], /href="\/blog\/category\/engineering\/"/);
  assert.match(sections[2][0], /href="\/articles\/cms-older\/"/);
  assert.deepEqual(await readFile(join(workspace.directory, homePreviewPages[1])),
    await readFile(join(workspace.directory, 'tests/fixtures/home/page.ru.md')));
}

async function verifyCardCollectionBuild() {
  const html = await readFile(join(workspace.directory, 'dist/cms-features-collections/index.html'), 'utf8');
  const sections = Array.from(html.matchAll(/<section\b[^>]*\bid="cms-(features|projects)-(services|articles|news|projects)"[^>]*>[\s\S]*?<\/section>/g));
  const sources = ['services', 'articles', 'news'];
  assert.deepEqual(sections.map(([, widget, source]) => widget + ':' + source),
    [...['features', 'projects'].flatMap(widget => sources.map(source => widget + ':' + source)), 'features:projects']);
  for (const [markup, widget, source] of sections) {
    assert.doesNotMatch(markup, /CMS (?:manual fallback|portfolio fallback|excluded draft|archived|undated draft|Russian)/i);
    if (source === 'services') {
      assert.match(markup, /CMS recovery probe service/);
      assert.doesNotMatch(markup, /<a\b/);
    } else if (source === 'articles') {
      assert.match(markup, /href="\/articles\/cms-older\/"/);
      if (widget === 'projects') assert.match(markup, /href="\/articles\/cms-older\/"[^>]*>[\s\S]*?>\s*Test\s*<\/li>[\s\S]*?CMS older article[\s\S]*?<\/a>/);
    } else if (source === 'projects') {
      assert.match(markup, /href="\/projects\/cms-mini\/"/);
      assert.match(markup, /href="https:\/\/example\.invalid\/cms-legacy-project"/);
      assert.doesNotMatch(markup, /cms-mini-fallback|CMS draft mini-site|Русский мини-сайт/);
    } else {
      assert.match(markup, /href="\/news\/cms-detail\/"/);
      assert.doesNotMatch(markup, /href="https:\/\/example\.invalid\//);
    }
  }
}

async function verifyFeatureSourceBuild() {
  const html = await readFile(join(workspace.directory, 'dist/cms-features-sources/index.html'), 'utf8');
  const section = html.match(/<section\b[^>]*\bid="cms-features-source"[^>]*>[\s\S]*?<\/section>/)?.[0];
  assert.ok(section, 'Missing the saved Features section');
  assert.match(section, /href="\/about\/"[\s\S]*CMS manual overview[\s\S]*CMS manual first description/);
  assert.match(section, /href="\/publications\/"[\s\S]*CMS manual archive[\s\S]*CMS manual second description/);
  assert.ok(section.indexOf('CMS manual overview') < section.indexOf('CMS manual archive'));
  assert.doesNotMatch(section, /\/blog\/category\//);
}

async function verifyOpenersBuild() {
  const html = await readFile(join(workspace.directory, 'dist/cms-openers/index.html'), 'utf8');
  assert.deepEqual(Array.from(html.matchAll(/<section\b[^>]*\bid="(cms-opener-[^"]+)"[^>]*>/g), match => match[1]),
    ['cms-opener-proof', 'cms-opener-quick', 'cms-opener-clock']);
  function section(id) {
    const found = html.match(new RegExp('<section\\b[^>]*\\bid="cms-opener-' + id + '"[^>]*>[\\s\\S]*?<\\/section>'))?.[0];
    assert.ok(found, 'Missing the saved opener: ' + id);
    return found;
  }
  const proof = section('proof');
  assert.match(proof, /flex flex-wrap justify-center gap-3/);
  assert.match(proof, /CMS Rating[\s\S]*aria-label="5 out of 5 stars"[\s\S]*href="\/about\/"[\s\S]*alt="CMS reference image"[\s\S]*CMS Reference/);
  const quick = section('quick');
  assert.match(quick, /<aw-copy\b[^>]*\bdata-text="[^"]*echo (?:&quot;|&#34;)CMS [^"]*echo second"/);
  assert.match(quick, /<pre\b[^>]*>[\s\S]*# CMS first comment[\s\S]*CMS &lt;saved&gt; &amp; verified[\s\S]*echo second/);
  const countdown = section('clock');
  assert.match(countdown, /<aw-countdown\b[^>]*data-date="2040-01-02T03:04:05\.000Z"[^>]*data-expired="CMS countdown finished"/);
  assert.match(countdown, /<time\b[^>]*datetime="2040-01-02T03:04:05\.000Z"[^>]*>[^<]+ UTC<\/time>/);
  assert.match(countdown, /CMS Seconds/);
}

async function verifyRestartedTheme(mode) {
  const options = { redirect: 'error', signal: AbortSignal.timeout(10000) };
  const [query, site] = await Promise.all([
    fetch(tinaOrigin + '/graphql', {
      ...options, method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: '{ themeSettings(relativePath: "theme.json") { mode allowVisitorSwitcher light { accent { preset } } dark { background accent { preset custom { primary } } } } }' }),
    }),
    fetch(siteOrigin + '/cms-test-page/', options),
  ]);
  assert.equal(query.status, 200);
  assert.equal(site.status, 200);
  const result = await query.json();
  assert.deepEqual(result.errors ?? [], []);
  assert.deepEqual(result.data.themeSettings, {
    mode, allowVisitorSwitcher: false,
    light: { accent: { preset: 'green' } },
    dark: { background: '#182331', accent: { preset: 'custom', custom: { primary: '#7ab8ee' } } },
  });
  const html = await site.text();
  assert.match(html, new RegExp('\\bdefaultTheme\\s*=\\s*["\\x27]' + mode + '["\\x27]'));
  assert.match(html, /--theme-light-primary:#16a34a;/);
  assert.match(html, /--theme-dark-primary:#7ab8ee;/);
  assert.match(html, /--theme-dark-background:#182331;/);
  assert.doesNotMatch(html, /<aw-theme-toggle\b/);
}

let originalStatus;
let phase = 'isolated setup and initial build';
try {
  originalStatus = contentStatus(repositoryRoot);
  console.log('[cms] Exported committed revision ' + workspace.revision);
  // Start every editor scenario from the same reference editorial dataset,
  // then install CMS-specific documents and settings with exclusive creation.
  await installVisualFixture(workspace);
  const disabledLocaleConfig = await readFile(join(workspace.directory, localeConfigPath));
  await installCmsFixture(workspace);
  if (editor) {
    await installCmsFixture(workspace, 'builder');
    await installCmsFixture(workspace, 'widgets');
    await installCmsFixture(workspace, 'offers');
    await installCmsFixture(workspace, 'openers');
    await installCmsFixture(workspace, 'feature-sources');
    await installCmsFixture(workspace, 'feature-collections');
    await installCmsFixture(workspace, 'icons');
    await installCmsFixture(workspace, 'chrome');
    await installCmsSettingsFixture(workspace);
    await installCmsSettingsFixture(workspace, 'theme');
    await installCmsLocaleFixtures(workspace);
    await installCmsCollectionFixtures(workspace);
    await installProjectFixtures(workspace);
    await copyFile(join(workspace.directory, 'tests/fixtures/support/support.json'), join(workspace.directory, supportPath));
    await copyFile(join(workspace.directory, 'tests/fixtures/home/reorder.en.md'), join(workspace.directory, homeReorderPage), constants.COPYFILE_EXCL);
    await copyFile(join(workspace.directory, 'tests/fixtures/home/narrow.en.md'), join(workspace.directory, homeNarrowPage), constants.COPYFILE_EXCL);
    for (const [index, locale] of ['en', 'ru'].entries()) {
      await copyFile(join(workspace.directory, 'tests/fixtures/support/page.' + locale + '.md'), join(workspace.directory, supportPages[index]), constants.COPYFILE_EXCL);
      await copyFile(join(workspace.directory, 'tests/fixtures/home/page.' + locale + '.md'), join(workspace.directory, homePreviewPages[index]), constants.COPYFILE_EXCL);
    }
  }
  commitWorkspaceBaseline(workspace);
  await npm(['ci', '--no-audit', '--no-fund']);
  await npm(['run', 'tina:check']);
  assert.ok((await stat(join(workspace.directory, 'public/admin/index.html'))).size > 0);
  const fixtureSite = 'https://cms-preview.example.invalid';
  await npm(['run', 'build'], { SITE_URL: fixtureSite });
  const sitemap = await readFile(join(workspace.directory, 'dist/sitemap-index.xml'), 'utf8');
  assert.ok(sitemap.includes('<loc>' + fixtureSite + '/sitemap-0.xml</loc>'));
  const output = join(workspace.directory, 'dist/cms-test-page/index.html');
  const html = await readFile(output, 'utf8');
  assert.match(html, /CMS fixture baseline heading/);
  assert.match(html, /CMS fixture content/);
  assert.ok(html.includes('rel="canonical" href="' + fixtureSite + '/cms-test-page/"'));
  for (const prefix of editor ? ['', 'ru/'] : ['']) {
    const feed = await readFile(join(workspace.directory, 'dist', prefix, 'blog/rss.xml'), 'utf8');
    assert.ok(feed.includes('href="' + fixtureSite + '/' + prefix + 'blog/rss.xml" rel="self"'));
  }
  if (editor) {
    const mini = await readFile(join(workspace.directory, 'dist/projects/cms-mini/index.html'), 'utf8');
    assert.match(mini, /CMS mini-site/);
    assert.match(mini, /Synthetic project overview content/);
    assert.match(mini, /Synthetic project body/);
    assert.doesNotMatch(mini, /data-release-widget=/);
    assert.match(mini, /href="\/projects\/cms-mini\/documentation\/"/);
    assert.match(mini, /href="\/projects\/cms-mini\/documentation\/install\/"/);
    assert.doesNotMatch(mini, /href="\/projects\/cms-mini\/download\/"/);
    const install = await readFile(join(workspace.directory, 'dist/projects/cms-mini/documentation/install/index.html'), 'utf8');
    assert.match(install, /CMS installation/);
    assert.match(install, /Synthetic child body/);
    assert.match(install, /aria-current="page"/);
    assert.match(await readFile(join(workspace.directory, 'dist/projects/cms-mini/download/index.html'), 'utf8'), /CMS downloads/);
    assert.match(await readFile(join(workspace.directory, 'dist/ru/projects/cms-russian-mini/docs/index.html'), 'utf8'), /Русская документация/);
    for (const path of ['projects/cms-mini/private', 'projects/cms-mini/private/deep', 'projects/cms-draft-mini', 'projects/cms-draft-mini/docs', 'projects/cms-russian-mini', 'ru/projects/cms-mini']) {
      await assert.rejects(stat(join(workspace.directory, 'dist', path, 'index.html')), { code: 'ENOENT' });
    }
    const supportEn = await readFile(join(workspace.directory, 'dist/cms-support-fixture/index.html'), 'utf8');
    const supportRu = await readFile(join(workspace.directory, 'dist/ru/cms-support-fixture/index.html'), 'utf8');
    for (const html of [supportEn, supportRu]) {
      assert.match(html, /data-support-placement="footer"/);
      assert.match(html, /data-support-placement="page"/);
      assert.doesNotMatch(html, /support-disabled/);
      assert.match(html, /href="https:\/\/example\.invalid\/support-shared"/);
    }
    assert.match(supportEn, /data-support-placement="blocks"/);
    assert.match(supportEn, /English support description/);
    assert.match(supportEn, /href="https:\/\/example\.invalid\/support-footer"/);
    assert.doesNotMatch(supportRu, /data-support-placement="blocks"|support-footer|English support description/);
    assert.match(supportRu, /Русское описание поддержки/);
    const russianHome = await readFile(join(workspace.directory, 'dist/ru/index.html'), 'utf8');
    assert.match(russianHome, /<html\b[^>]*lang="ru"/);
    await assert.rejects(stat(join(workspace.directory, 'dist/ru/cms-test-page/index.html')), { code: 'ENOENT' });
  } else {
    await assert.rejects(stat(join(workspace.directory, 'dist/ru/index.html')), { code: 'ENOENT' });
  }
  console.log('[cms] Isolated Tina build and synthetic page rendering verified');

  if (editor) {
    phase = 'Tina browser checks';
    const stopServers = await startCmsServers(workspace, group);
    try {
      // Preserve diagnostics outside the disposable checkout. All browser
      // documents come from the isolated synthetic fixture, not real content.
      const probeArgs = [];
      if (linkProbe || process.env.CI) {
        const reportRoot = join(repositoryRoot, 'test-results');
        await mkdir(reportRoot, { recursive: true });
        const report = await mkdtemp(join(reportRoot, linkProbe ? 'rich-text-probe-' : 'cms-ci-'));
        console.log('[cms] Persistent synthetic editor diagnostics: ' + report);
        if (linkProbe) probeArgs.push('rich-text-links.spec.ts', ...(inlineProbe ? ['inline-video.spec.ts'] : []));
        probeArgs.push('--trace', linkProbe ? 'on' : 'retain-on-failure', '--output', report);
      }
      // Run the pinned Playwright package and test files in the exported source.
      await group.run(join(workspace.directory, 'node_modules', '.bin', 'playwright'),
        ['test', '--config', 'playwright.cms.config.ts', ...probeArgs],
        { CMS_BROWSER_EXECUTABLE: browserExecutable });
    } finally {
      await stopServers();
    }
    if (linkProbe) {
      assert.deepEqual(contentStatus(workspace.directory).trimEnd().split('\n').map(line => line.trimStart()).sort(),
        [linkProbePath, ...(inlineProbe ? [inlineProbePath] : [])].map(path => 'M ' + path).sort());
      await npm(['run', 'build']);
      const html = await readFile(join(workspace.directory, 'dist/news/cms-archived/index.html'), 'utf8');
      for (const word of ['one', 'two', 'three']) {
        assert.match(html, new RegExp('<a\\b[^>]*href="https://example\\.invalid/link-' + word + '"[^>]*>CMS saved link ' + word + '</a>'));
      }
      if (inlineProbe) await verifyInlineVideoBuild();
      console.log('[cms] Focused rich-text probe and fresh static build verified');
    }
  }
  if (editor && !linkProbe) {
    phase = 'Tina restart and saved-state static checks';
    // At this point both original processes are stopped. Start fresh instances
    // and require both the restarted Tina index and Astro output to reflect
    // the saved document, not the initial fixture or stale in-memory state.
    const savedFile = join(workspace.directory, fixturePath);
    const savedBytes = await readFile(savedFile);
    const savedThemeFile = join(workspace.directory, themeSettingsPath);
    const savedThemeBytes = await readFile(savedThemeFile);
    const options = { title: 'CMS browser saved title', description: 'CMS browser saved description' };
    const stopRestartedServers = await startCmsServers(workspace, group, options);
    try {
      assert.deepEqual(await readFile(savedFile), savedBytes, 'Restart rewrote the saved page');
      await verifyRestartedTheme('light');
      assert.deepEqual(await readFile(savedThemeFile), savedThemeBytes, 'Restart rewrote the saved theme');
    } finally {
      await stopRestartedServers();
    }

    // Reconcile just the unwanted field with the last known good value while
    // both processes are stopped. Keep the separately edited palette.
    const savedTheme = JSON.parse(savedThemeBytes.toString('utf8'));
    assert.equal(savedTheme.mode, 'light');
    const interruptedTheme = savedThemeBytes.toString('utf8');
    const modeField = /("mode"\s*:\s*)"light"/g;
    assert.equal([...interruptedTheme.matchAll(modeField)].length, 1);
    const recoveredTheme = interruptedTheme.replace(modeField, '$1"dark"');
    assert.deepEqual(JSON.parse(recoveredTheme), { ...savedTheme, mode: 'dark' });
    await writeFile(savedThemeFile, recoveredTheme);
    const stopRecoveredServers = await startCmsServers(workspace, group, options);
    try {
      await verifyRestartedTheme('dark');
      assert.equal(await readFile(savedThemeFile, 'utf8'), recoveredTheme, 'Restart rewrote the recovered theme');
      assert.deepEqual(await readFile(savedFile), savedBytes, 'Theme recovery rewrote the saved page');
      console.log('[cms] Lost confirmation and selective theme recovery verified across fresh Tina and Astro starts');
    } finally {
      await stopRecoveredServers();
    }
    assert.deepEqual(contentStatus(workspace.directory).trimEnd().split('\n').map((line) => line.trimStart()).sort(),
      [...[fixturePath, builderFixturePath, widgetFixturePath, offerFixturePath, openersFixturePath, featureSourceFixturePath, featureCollectionFixturePath, iconFixturePath, chromeFixturePath,
        siteSettingsPath, themeSettingsPath, russianSettingsPath, supportPath, mixedMarkdownPath, releaseBuilderFile, homeReorderPage, 'src/content/pages/en/cms-video-fixture.md', 'src/content/projects/en/cms-mini.md', 'src/content/articles/en/cms-older.md', 'src/content/articles/en/cms-archived.md', linkProbePath, relatedProjectNewsPath].map((path) => 'M ' + path),
        '?? ' + mediaPath, '?? ' + transferPath, '?? ' + russianPagePath, ...collectionCreatedPaths.map((path) => '?? ' + path), ...projectCreatedPaths.map((path) => '?? ' + path),
        'M ' + collectionPagePaths.en, ...taxonomyEditedPaths.map(path => 'M ' + path), ...taxonomyCreatedPaths.map(path => '?? ' + path), '?? ' + seriesCreatedPath].sort());
    await npm(['run', 'build']);
    await verifyHomeReorderBuild();
    assert.deepEqual(await readFile(join(workspace.directory, 'dist', mediaUrl.slice(1))), mediaBytes,
      'Static build must copy the uploaded file without changing its bytes');
    assert.deepEqual(await readFile(join(workspace.directory, 'dist', replacementUrl.slice(1))),
      await readFile(join(workspace.directory, 'public', replacementUrl.slice(1))));
    assert.deepEqual(await readFile(join(workspace.directory, 'dist', transferUrl.slice(1))), transferPng(),
      'Static build must preserve the larger uploaded image byte-for-byte');
    const transferArticle = await readFile(join(workspace.directory, 'dist/articles/cms-older/index.html'), 'utf8');
    const rebuiltCover = transferArticle.match(/<img\b[^>]*src="\/images\/cms-media-transfer\.png"[^>]*>/)?.[0] ?? '';
    assert.match(rebuiltCover, /\bloading="eager"/);
    assert.doesNotMatch(rebuiltCover, /\bsrcset=/);
    for (const [route, current, previous] of [
      ['articles/cms-older', transferUrl, [mediaUrl, replacementUrl]],
      ['news/cms-detail', mediaUrl, [transferUrl, replacementUrl]],
    ]) {
      const detail = await readFile(join(workspace.directory, 'dist', route, 'index.html'), 'utf8');
      assert.ok(detail.includes('src="' + current + '"'), 'Missing saved image in ' + route);
      for (const path of previous) {
        assert.ok(!detail.includes('src="' + path + '"'), 'Unexpected other publication image in ' + route);
      }
    }
    assert.deepEqual(await readFile(join(workspace.directory, 'dist', recoveryMediaUrl.slice(1))), recoveryMediaBytes,
      'Static build must contain the byte-exact restored image');
    const recoveredMediaNews = await readFile(join(workspace.directory, 'dist', recoveryNewsUrl.slice(1), 'index.html'), 'utf8');
    assert.ok(recoveredMediaNews.includes('src="' + recoveryMediaUrl + '"'), 'Missing restored image reference');
    const linkProbeHtml = await readFile(join(workspace.directory, 'dist/news/cms-archived/index.html'), 'utf8');
    for (const word of ['one', 'two', 'three']) {
      assert.match(linkProbeHtml, new RegExp('<a\\b[^>]*href="https://example\\.invalid/link-' + word + '"[^>]*>CMS saved link ' + word + '</a>'));
    }
    const relatedProjectPage = await readFile(join(workspace.directory, 'dist/projects/cms-mini/index.html'), 'utf8');
    const relatedNewsPage = await readFile(join(workspace.directory, 'dist/news/cms-detail/index.html'), 'utf8');
    assert.match(relatedProjectPage, /data-related="publications"[\s\S]*href="\/news\/cms-detail\/"/);
    assert.match(relatedNewsPage, /data-related="projects"[\s\S]*href="\/projects\/cms-mini\/"/);
    // The saved release settings must survive the independent clean build;
    // no API acquisition is needed for either locale.
    const projectReleaseSource = await readFile(join(workspace.directory, 'src/content/projects/en/cms-mini.md'), 'utf8');
    for (const field of ['repository: Example/CMS-Tool', 'syncEnabled: true', 'includePrereleases: true',
      'showVersion: true', 'showNotes: true', 'showDownloads: true']) {
      assert.ok(projectReleaseSource.includes(field), 'Missing saved release field: ' + field);
    }
    assert.match(projectReleaseSource, /^\s+- suffix: (?:\.rpm|'\.rpm'|"\.rpm")\s*$/m);
    assert.match(projectReleaseSource, /^\s+- suffix: (?:-linux\.tar\.gz|'-linux\.tar\.gz'|"-linux\.tar\.gz")\s*$/m);
    assert.doesNotMatch(projectReleaseSource, /showHistory: true/);
    // The global theme editor later changes the inherited light palette.
    // The project-specific dark accent remains local after a fresh build.
    for (const suffix of ['', 'documentation/install/']) {
      const themed = await readFile(join(workspace.directory, 'dist/projects/cms-mini', suffix, 'index.html'), 'utf8');
      assert.match(themed, /--theme-light-primary:#16a34a;/);
      assert.match(themed, /--theme-dark-primary:#aabbcc;/);
      assert.match(themed, /--theme-dark-background:#182331;/);
    }
    const unrelatedProject = await readFile(join(workspace.directory, 'dist/ru/projects/cms-russian-mini/docs/index.html'), 'utf8');
    assert.match(unrelatedProject, /--theme-dark-primary:#7ab8ee;/);
    assert.match(unrelatedProject, /data-release-widget="releaseLatest"/);
    assert.match(unrelatedProject, /Последняя версия/);
    assert.match(unrelatedProject, /data-release-tag="v1-stable"/);
    assert.doesNotMatch(unrelatedProject, /data-release-widget="release(?:Downloads|Changelog|History)"|v2-preview/);
    for (const suffix of ['', 'documentation/install/']) {
      const releaseHtml = await readFile(join(workspace.directory, 'dist/projects/cms-mini', suffix, 'index.html'), 'utf8');
      for (const kind of ['releaseLatest', 'releaseDownloads', 'releaseChangelog']) assert.ok(releaseHtml.includes('data-release-widget="' + kind + '"'));
      if (!suffix) assert.match(releaseHtml, /CMS added release version/);
      assert.match(releaseHtml, /data-release-tag="v1-stable"/);
      assert.match(releaseHtml, /data-release-tag="v2-preview"/);
      assert.match(releaseHtml, /cms-tool\.rpm/);
      assert.match(releaseHtml, /cms-tool-linux\.tar\.gz/);
      assert.match(releaseHtml, /Fixture notes v1-stable/);
      assert.match(releaseHtml, /&lt;script(?:&gt;|>)/);
      assert.doesNotMatch(releaseHtml, /data-release-widget="releaseHistory"|v0-old|cms-tool\.zip|<script>release-probe/);
    }
    await verifyReleaseBuilderBuild();
    const browserRoot = 'projects/cms-browser-mini';
    const browserOverview = await readFile(join(workspace.directory, 'dist', browserRoot, 'index.html'), 'utf8');
    assert.match(browserOverview, /CMS browser mini-site/);
    assert.match(browserOverview, /CMS overview saved through Tina/);
    const browserNav = browserOverview.match(/<nav\b[^>]*data-project-navigation[^>]*>[\s\S]*?<\/nav>/)?.[0];
    assert.ok(browserNav, 'Missing project navigation');
    assert.deepEqual(Array.from(browserNav.matchAll(/<a\b[^>]*\shref="([^"]+)"/g), match => match[1]),
      ['/' + browserRoot + '/', '/' + browserRoot + '/documentation/', '/' + browserRoot + '/documentation/install/']);
    assert.match(browserNav, /Saved documentation/);
    const browserInstall = await readFile(join(workspace.directory, 'dist', browserRoot, 'documentation/install/index.html'), 'utf8');
    assert.match(browserInstall, /CMS browser installation/);
    assert.match(browserInstall, /aria-current="page"/);
    assert.match(await readFile(join(workspace.directory, 'dist', browserRoot, 'download/index.html'), 'utf8'), /CMS browser downloads/);
    const browserCatalog = await readFile(join(workspace.directory, 'dist/cms-project-catalog/index.html'), 'utf8');
    assert.ok(browserCatalog.includes('href="/' + browserRoot + '/"'));
    assert.match(browserCatalog, /CMS browser mini-site/);
    await assert.rejects(stat(join(workspace.directory, 'dist/ru', browserRoot, 'index.html')), { code: 'ENOENT' });
    assert.match(await readFile(join(workspace.directory, 'dist/ru/projects/cms-russian-mini/docs/index.html'), 'utf8'), /Русская документация/);
    const finalSupport = JSON.parse(await readFile(join(workspace.directory, supportPath), 'utf8'));
    assert.deepEqual(finalSupport.platforms.map(item => item.id), ['test-added', 'test-footer', 'test-shared']);
    assert.equal(finalSupport.platforms[1].enabled ?? false, false);
    assert.equal(finalSupport.platforms[2].en.description, 'CMS saved English support description');
    assert.equal(finalSupport.platforms[2].ru.description, 'Сохранённое описание поддержки CMS');
    const savedSupportEn = await readFile(join(workspace.directory, 'dist/cms-support-fixture/index.html'), 'utf8');
    const savedSupportRu = await readFile(join(workspace.directory, 'dist/ru/cms-support-fixture/index.html'), 'utf8');
    const sharedUrl = 'https://example.invalid/support-shared';
    const addedUrl = 'https://example.invalid/support-added';
    function assertPlacement(html, placement, urls) {
      const markup = html.match(new RegExp('data-support-placement="' + placement + '"[^>]*>[\\s\\S]*?</ul>'))?.[0] ?? '';
      assert.deepEqual(Array.from(markup.matchAll(/<a\b[^>]*\shref="([^"]+)"/g), match => match[1]), urls, placement);
    }
    for (const html of [savedSupportEn, savedSupportRu]) assert.doesNotMatch(html, /support-disabled|support-footer/);
    assertPlacement(savedSupportEn, 'footer', [addedUrl, sharedUrl]);
    assertPlacement(savedSupportEn, 'page', [addedUrl, sharedUrl]);
    assertPlacement(savedSupportEn, 'blocks', [addedUrl]);
    assertPlacement(savedSupportRu, 'footer', [sharedUrl]);
    assertPlacement(savedSupportRu, 'page', [sharedUrl]);
    assertPlacement(savedSupportRu, 'blocks', []);
    // The global registry scenario disables one selected profile, deletes
    // another, and turns off global embedded visibility for the shared one.
    // The explicit project selection must survive those registry edits.
    for (const suffix of ['', 'documentation/install/']) {
      const projectHtml = await readFile(join(workspace.directory, 'dist/projects/cms-mini', suffix, 'index.html'), 'utf8');
      assertPlacement(projectHtml, 'blocks', [sharedUrl]);
      assertPlacement(projectHtml, 'footer', [addedUrl, sharedUrl]);
      assert.match(projectHtml, /CMS saved English support description/);
      assert.doesNotMatch(projectHtml, /support-disabled|support-footer/);
    }
    assertPlacement(unrelatedProject, 'blocks', []);
    assert.match(savedSupportEn, /CMS saved English support description/);
    assert.doesNotMatch(savedSupportEn, /Сохранённое описание поддержки CMS/);
    assert.match(savedSupportRu, /Сохранённое описание поддержки CMS/);
    assert.doesNotMatch(savedSupportRu, /CMS saved English support description|support-added/);
    const savedHtml = await readFile(output, 'utf8');
    assert.match(savedHtml, /CMS browser saved title/);
    assert.match(savedHtml, /CMS browser saved description/);
    assert.match(savedHtml, /CMS fixture baseline heading/);
    const restoredArticle = await readFile(join(workspace.directory, 'dist/articles/cms-recovery-probe/index.html'), 'utf8');
    assert.match(restoredArticle, /CMS recovery probe article/);
    assert.match(restoredArticle, /CMS recovery body must survive intact/);
    assert.match(restoredArticle, /data-publication-archived/);
    const restoredPage = await readFile(join(workspace.directory, 'dist/cms-page-recovery/index.html'), 'utf8');
    assert.match(restoredPage, /CMS restored page hero/);
    assert.match(restoredPage, /CMS restored page section/);
    assert.match(restoredPage, /CMS restored page body\./);
    const restoredProject = await readFile(join(workspace.directory, 'dist', projectRecovery.url, 'index.html'), 'utf8');
    assert.match(restoredProject, /CMS recovery mini-site/);
    assert.ok(restoredProject.includes('href="' + projectRecovery.child.url + '"'));
    const restoredProjectChild = await readFile(join(workspace.directory, 'dist', projectRecovery.child.url, 'index.html'), 'utf8');
    assert.match(restoredProjectChild, /CMS recovery installation/);
    assert.doesNotMatch(restoredProjectChild, /CMS recovery installation renamed/);
    const restoredServiceCatalog = await readFile(join(workspace.directory, 'dist/cms-collection-sources/index.html'), 'utf8');
    assert.match(restoredServiceCatalog, /CMS recovery probe service/);
    assert.doesNotMatch(restoredServiceCatalog, /CMS recovery probe news/);
    const restoredNews = await readFile(join(workspace.directory, 'dist/news/cms-news-recovery/index.html'), 'utf8');
    assert.match(restoredNews, /CMS recovery news body\./);
    assert.match(restoredNews, /data-publication-archived/);
    assert.match(restoredNews, /href="https:\/\/example\.invalid\/cms-recovery-news"/);
    for (const path of [recoveryArticlePath, recoveryPagePath, recoveryServicePath, recoveryNewsPath,
      projectRecovery.file, projectRecovery.parentFile,
      projectRecovery.child.file]) {
      assert.deepEqual(await readFile(join(workspace.directory, path)),
        execFileSync('git', ['show', 'HEAD:' + path], { cwd: workspace.directory, env: workspace.env }));
    }
    for (const { file, kind, slug } of recoveryTopics) {
      assert.deepEqual(await readFile(join(workspace.directory, file)),
        execFileSync('git', ['show', 'HEAD:' + file], { cwd: workspace.directory, env: workspace.env }));
      await assert.rejects(stat(join(workspace.directory, 'dist/blog', kind, slug, 'index.html')), { code: 'ENOENT' });
    }
    const mixedHtml = await readFile(join(workspace.directory, 'dist/articles/cms-mixed-markdown/index.html'), 'utf8');
    assert.match(mixedHtml, /<h2\b[^>]*>CMS mixed-format heading<\/h2>/);
    assert.match(mixedHtml, /<strong>bold sample<\/strong>/);
    assert.match(mixedHtml, /<em>italic sample<\/em>/);
    assert.match(mixedHtml, /<code>inline sample<\/code>/);
    assert.match(mixedHtml, /<li>Parent item\s*<ul>[\s\S]*?<li>Nested item<\/li>/);
    assert.match(mixedHtml, /<table\b[^>]*>[\s\S]*?<td>Table value<\/td>/);
    assert.match(mixedHtml, /<blockquote\b[^>]*>[\s\S]*?Quoted sample\./);
    assert.match(mixedHtml, /<pre\b[^>]*>[\s\S]*?example[\s\S]*?42[\s\S]*?<\/pre>/);
    assert.match(mixedHtml, /<blockquote\b[^>]*>\s*<p>CMS quote created in the editor\.<\/p>\s*<\/blockquote>/);
    assert.match(mixedHtml, /CMS mixed text edit target\. First edit\. Second edit\./);
    assert.match(mixedHtml, /<img\b(?=[^>]*\bsrc="\/images\/hero-infrastructure_dark\.png")(?=[^>]*\balt="CMS infrastructure illustration")[^>]*>/);
    const builderHtml = await readFile(join(workspace.directory, 'dist/cms-builder-page/index.html'), 'utf8');
    assert.match(builderHtml, /CMS builder added note/);
    assert.match(builderHtml, /CMS builder saved callout description/);
    assert.match(builderHtml, /data-icon="tabler:server"/);
    assert.match(builderHtml, /CMS builder original hero/);
    assert.ok(builderHtml.indexOf('CMS builder added note') < builderHtml.indexOf('CMS builder original hero'));
    assert.doesNotMatch(builderHtml, /CMS builder removable content/);
    await verifyPublicationsWidgetBuild();
    await verifyStepsTimelineBuild();
    await verifyTabsBentoBuild();
    await verifyGalleryIntegrationsBuild();
    await verifyProofWidgetsBuild();
    await verifyTestimonialsTeamBuild();
    await verifySupportWidgetBuild();
    await verifyOfferWidgetBuild();
    await verifyOpenersBuild();
    await verifyFeatureSourceBuild();
    await verifyCardCollectionBuild();
    const widgetHtml = await readFile(join(workspace.directory, 'dist/cms-widget-settings/index.html'), 'utf8');
    assert.match(widgetHtml, /CMS widget settings hero/);
    assert.match(widgetHtml, /data-spacing="spacious"/);
    assert.match(widgetHtml, /id="cms-widget-hero"/);
    assert.match(widgetHtml, /<img\b[^>]*\balt="CMS widget settings illustration"/);
    const illustratedContent = widgetHtml.match(/<section\b[^>]*\bid="cms-widget-content-image"[^>]*>[\s\S]*?<\/section>/)?.[0];
    const readingContent = widgetHtml.match(/<section\b[^>]*\bid="cms-widget-content-reading"[^>]*>[\s\S]*?<\/section>/)?.[0];
    assert.ok(illustratedContent && readingContent);
    assert.match(illustratedContent, /<img\b[^>]*\balt="CMS Content split illustration"/);
    assert.match(readingContent, /mx-auto max-w-4xl/);
    assert.match(readingContent, /Synthetic reading-width Content/);
    assert.doesNotMatch(readingContent, /<img\b/);
    const iconHtml = await readFile(join(workspace.directory, 'dist/cms-icon-picker/index.html'), 'utf8');
    assert.match(iconHtml, /CMS icon picker synthetic callout/);
    assert.doesNotMatch(iconHtml, /data-icon="(?:tabler:(?:server|cpu)|flat-color-icons:about)"/);
    const chromeHtml = await readFile(join(workspace.directory, 'dist/cms-chrome-settings/index.html'), 'utf8');
    assert.match(chromeHtml, /CMS chrome synthetic heading/);
    assert.doesNotMatch(chromeHtml, /<header\b[^>]*\bid="header"/);
    assert.doesNotMatch(chromeHtml, /<footer\b[^>]*\bdata-theme=/);
    assert.match(savedHtml, /<header\b[^>]*\bid="header"[^>]*\bdata-style="solid"/);
    assert.match(savedHtml, /<footer\b[^>]*\bdata-theme="inherit"/);
    assert.match(savedHtml, /CMS saved footer text/);
    const finalTheme = JSON.parse(await readFile(join(workspace.directory, themeSettingsPath), 'utf8'));
    assert.equal(finalTheme.mode, 'dark');
    assert.equal(finalTheme.allowVisitorSwitcher, false);
    assert.equal(finalTheme.light.accent.preset, 'green');
    assert.equal(finalTheme.dark.accent.preset, 'custom');
    assert.equal(finalTheme.dark.accent.custom.primary, '#7ab8ee');
    assert.equal(finalTheme.dark.background, '#182331');
    for (const html of [savedHtml, builderHtml]) {
      assert.match(html, /--theme-light-primary:#16a34a;/);
      assert.match(html, /--theme-dark-primary:#7ab8ee;/);
      assert.match(html, /--theme-dark-background:#182331;/);
      assert.doesNotMatch(html, /<aw-theme-toggle\b/);
    }
    const finalSite = JSON.parse(await readFile(join(workspace.directory, siteSettingsPath), 'utf8'));
    assert.equal(finalSite.general.logoLight, '/images/bratietokone_logo.png');
    assert.equal(finalSite.general.logoDark, '/images/bratietokone_logo_compact.png');
    assert.equal(finalSite.general.logo, '/images/bratietokone_logo_micro.png');
    assert.equal(finalSite.general.logoDarkFallback, 'invert');
    assert.equal(finalSite.general.logoAlt, 'CMS saved logo');
    assert.equal(finalSite.header.logoHeight, 64);
    assert.equal(finalSite.footer.logoHeight, 36);
    assert.equal(finalSite.footer.theme, 'inherit');
    // Match each header/footer independently, not images elsewhere in the page.
    for (const [section, height] of [['header', 64], ['footer', 36]]) {
      const markup = savedHtml.match(new RegExp('<' + section + '\\b[^>]*>[\\s\\S]*?</' + section + '>'))?.[0];
      assert.ok(markup, 'Missing ' + section);
      for (const [variant, source] of [
        ['light', '/images/bratietokone_logo.png'],
        ['dark', '/images/bratietokone_logo_compact.png'],
      ]) {
        const image = markup.match(new RegExp('<img\\b[^>]*class="[^"]*site-theme-logo__' + variant + '[^"]*"[^>]*>'))?.[0];
        assert.ok(image, 'Missing ' + section + ' ' + variant + ' logo');
        assert.ok(image.includes('src="' + source + '"'));
        assert.ok(image.includes('alt="CMS saved logo"'));
        assert.match(image, new RegExp('height:\\s*' + height + 'px'));
        assert.doesNotMatch(image, /site-theme-logo__invert/);
      }
    }
    const russianHtml = await readFile(join(workspace.directory, 'dist/ru/cms-test-page/index.html'), 'utf8');
    const russianHome = await readFile(join(workspace.directory, 'dist/ru/index.html'), 'utf8');
    assert.match(russianHtml, /<html\b[^>]*lang="ru"/);
    assert.match(russianHtml, /Русская тестовая страница опубликована/);
    assert.match(russianHtml, /Описание русской страницы сохранено/);
    assert.match(russianHtml, /Сохранённый русский подвал/);
    assert.match(russianHome, /Русская тестовая главная/);
    assert.match(russianHome, /href="\/ru\/services\/"/);
    assert.match(russianHome, /aria-label="Язык: EN"/);
    assert.match(savedHtml, /<html\b[^>]*lang="en"/);
    assert.match(savedHtml, /aria-label="Language: RU"/);
    assert.doesNotMatch(savedHtml, /Русская тестовая страница опубликована|Сохранённый русский подвал/);
    assert.doesNotMatch(russianHtml, /CMS browser saved title|CMS saved footer text/);
    for (const slug of ['services', 'projects', 'publications']) {
      const localized = await readFile(join(workspace.directory, 'dist/ru', slug, 'index.html'), 'utf8');
      assert.match(localized, /<html\b[^>]*lang="ru"/);
    }
    const collectionHtml = await readFile(join(workspace.directory, 'dist/cms-collection-sources/index.html'), 'utf8');
    const russianCollectionHtml = await readFile(join(workspace.directory, 'dist/ru/cms-collection-sources/index.html'), 'utf8');
    for (const type of ['project', 'service', 'article', 'news']) {
      assert.ok(collectionHtml.includes('CMS published ' + type), 'Missing published ' + type);
      assert.ok(!collectionHtml.includes('CMS excluded draft ' + type), 'Draft leaked: ' + type);
      assert.ok(!collectionHtml.includes('CMS Russian ' + type), 'Russian entry leaked: ' + type);
      assert.ok(russianCollectionHtml.includes('CMS Russian ' + type), 'Missing localized ' + type);
      assert.ok(!russianCollectionHtml.includes('CMS published ' + type), 'English entry leaked: ' + type);
    }
    assert.ok(!collectionHtml.includes('CMS regular project'));
    assert.ok(!collectionHtml.includes('CMS manual project'));
    assert.ok(collectionHtml.includes('href="https://example.invalid/cms-project"'));
    const topics = collectionHtml.match(/<section\b[^>]*\bid="cms-home-topics"[^>]*>[\s\S]*?<\/section>/)?.[0];
    assert.ok(topics, 'Missing English topic grid');
    assert.match(topics, /lg:grid-cols-4/);
    assert.match(topics, /href="\/blog\/tag\/test\/"/);
    assert.doesNotMatch(topics, /CMS hidden topic/);
    const russianTopics = russianCollectionHtml.match(/<section\b[^>]*\bid="cms-home-topics"[^>]*>[\s\S]*?<\/section>/)?.[0];
    assert.ok(russianTopics, 'Missing Russian topic cards');
    assert.match(russianTopics, /href="\/ru\/blog\/category\/engineering\/"/);
    const recent = collectionHtml.match(/<section\b[^>]*\bid="cms-recent"[^>]*>[\s\S]*?<\/section>/)?.[0];
    assert.ok(recent, 'Missing recent publications section');
    assert.ok(recent.indexOf('CMS published news') < recent.indexOf('CMS published article'));
    assert.doesNotMatch(recent, /CMS older article/);
    const savedSourcePage = await readFile(join(workspace.directory, collectionPagePaths.en), 'utf8');
    assert.match(savedSourcePage, /type:\s+projects\b/);
    assert.match(savedSourcePage, /featuredOnly:\s+true\b/);
    assert.match(savedSourcePage, /limit:\s+1\b/);
    for (const prefix of ['', 'ru/']) {
      for (const kind of ['articles', 'news']) {
        const detail = await readFile(join(workspace.directory, 'dist', prefix, kind, 'cms-created/index.html'), 'utf8');
        assert.ok(detail.includes(prefix ? 'CMS Russian ' : 'CMS published '));
        assert.match(detail, /property="og:type" content="article"/);
        await assert.rejects(stat(join(workspace.directory, 'dist', prefix, kind, 'cms-excluded-draft/index.html')), { code: 'ENOENT' });
      }
    }
    for (const [prefix, locale] of [['', 'en'], ['ru', 'ru']]) {
      const listing = await readFile(join(workspace.directory, 'dist', prefix, 'cms-collection-sources/index.html'), 'utf8');
      assert.doesNotMatch(listing, /CMS archived|CMS undated draft/);
      for (const kind of ['articles', 'news']) {
        const archive = await readFile(join(workspace.directory, 'dist', prefix, kind, 'cms-archived/index.html'), 'utf8');
        assert.match(archive, /data-publication-archived/);
        assert.match(archive, /2024-06-29T00:00:00.000Z/);
        assert.match(archive, /2024-07-01T00:00:00.000Z/);
        assert.doesNotMatch(archive, /2024-01-01T00:00:00.000Z/);
        assert.match(archive, locale === 'ru' ? /Архивный материал/ : /Archived material/);
        await assert.rejects(stat(join(workspace.directory, 'dist', prefix, kind, 'cms-undated-draft/index.html')), { code: 'ENOENT' });
      }
    }
    const seriesHtml = await readFile(join(workspace.directory, 'dist/blog/series/cms-series/index.html'), 'utf8');
    assert.match(seriesHtml, /CMS edited series/);
    assert.ok(seriesHtml.includes('href="/news/cms-detail/"'));
    assert.ok(seriesHtml.includes('href="/articles/cms-older/"'));
    const olderArticle = await readFile(join(workspace.directory, 'dist/articles/cms-older/index.html'), 'utf8');
    assert.match(olderArticle, /data-publication-series="en\/cms-series"/);
    assert.match(olderArticle, /CMS edited series/);
    assert.match(olderArticle, /data-series-previous[^>]*href="\/news\/cms-detail\/"/);
    assert.match(olderArticle, /data-publication-series="en\/cms-secondary"/);
    assert.match(olderArticle, /CMS article body/);
    assert.match(olderArticle, /<strong>formatted<\/strong>/);
    assert.match(olderArticle, /CMS older article SEO/);
    assert.match(olderArticle, /data-article-toc/);
    assert.match(olderArticle, /href="#cms-nested-heading"/);
    assert.match(olderArticle, /href="#cms-second-section"/);
    assert.match(olderArticle, /class="[^"]*\bastro-code\b/);
    assert.match(olderArticle, /<table\b/);
    assert.match(olderArticle, /CMS added article note/);
    await verifyInlineVideoBuild();
    assert.match(olderArticle, /data-primary-video/);
    assert.match(olderArticle, /data-youtube-player/);
    assert.match(olderArticle, /CMS saved primary video/);
    assert.match(olderArticle, /youtube-nocookie\.com\/embed\/ExampleID01\?start=42/);
    assert.doesNotMatch(olderArticle, /<iframe\b|<img\b[^>]*ytimg/);
    await verifySavedVideoBlock();
    await verifyRestoredLinkedTaxonomyBuild();
    assert.match(olderArticle, /data-publication-attachments/);
    assert.match(olderArticle, /href="\/downloads\/cms-fixture\/config\.toml"/);
    assert.match(olderArticle, /download="config\.toml"/);
    assert.match(olderArticle, /CMS saved configuration/);
    assert.doesNotMatch(olderArticle, /href="\/downloads\/cms-fixture\/example\.txt"/);
    assert.equal(await readFile(join(workspace.directory, 'dist/downloads/cms-fixture/config.toml'), 'utf8'), 'enabled = true\n');
    assert.equal(await readFile(join(workspace.directory, 'dist/downloads/cms-fixture/example.txt'), 'utf8'), 'Synthetic public attachment.\n');
    assert.match(olderArticle, /CMS saved supplemental article content/);
    const savedReadingSource = await readFile(join(workspace.directory, 'src/content/articles/en/cms-older.md'), 'utf8');
    assert.match(savedReadingSource, /^showToc: true$/m);
    assert.match(savedReadingSource, /CMS added article note/);
    const newsReading = await readFile(join(workspace.directory, 'dist/news/cms-detail/index.html'), 'utf8');
    assert.match(olderArticle, /<h3\b[^>]*\bid="cms-nested-heading"[^>]*>\s*CMS nested heading/);
    assert.match(olderArticle, /href="#cms-nested-heading">CMS jump to this article section<\/a>/);
    assert.match(newsReading, /href="\/articles\/cms-older\/#cms-nested-heading">CMS jump from news to the article section<\/a>/);
    assert.match(newsReading, /CMS news Markdown body/);
    assert.match(newsReading, /CMS news supplemental content/);
    assert.match(newsReading, /CMS news attachment/);
    assert.match(newsReading, /CMS news video/);
    assert.doesNotMatch(newsReading, /<iframe\b/);
    assert.doesNotMatch(newsReading, /data-article-toc/);
    const ruReading = await readFile(join(workspace.directory, 'dist/ru/articles/cms-created/index.html'), 'utf8');
    assert.doesNotMatch(ruReading, /data-article-toc|CMS added article note|data-primary-video/);
    assert.match(ruReading, /Прикреплённые файлы/);
    assert.match(ruReading, /Пример файла/);
    for (const kind of ['articles', 'news']) {
      const taxonomyHtml = await readFile(join(workspace.directory, 'dist', kind, 'cms-taxonomy/index.html'), 'utf8');
      assert.match(taxonomyHtml, /CMS renamed category/);
      assert.match(taxonomyHtml, /CMS renamed tag/);
      assert.doesNotMatch(taxonomyHtml, /src\/content\/(?:categories|tags)\//);
      const markdown = await readFile(join(workspace.directory, 'src/content', kind, 'en/cms-taxonomy.md'), 'utf8');
      assert.match(markdown, /src\/content\/categories\/en\/cms-taxonomy-category\.md/);
      assert.match(markdown, /src\/content\/tags\/en\/cms-taxonomy-tag\.md/);
    }
    assert.match(ruReading, /Инженерия/);
    assert.match(ruReading, /Тест/);
    assert.doesNotMatch(ruReading, /CMS renamed category|CMS renamed tag/);
    const newsDetail = await readFile(join(workspace.directory, 'dist/news/cms-created/index.html'), 'utf8');
    assert.match(newsDetail, /href="https:\/\/example\.invalid\/cms-news"/);
    const ruNewsDetail = await readFile(join(workspace.directory, 'dist/ru/news/cms-created/index.html'), 'utf8');
    assert.match(ruNewsDetail, /href="\/ru\/articles\/cms-created\/"/);
    console.log('[cms] Saved Markdown, site, theme, logo, locale, collection sources, publication details and fresh static build verified');
    // The fixed visual fixture replaces content and disables Russian.
    phase = 'news article reference build';
    const beforeReferenceProbe = contentStatus(workspace.directory);
    await verifyNewsReferenceBuild(workspace, group);
    assert.equal(contentStatus(workspace.directory), beforeReferenceProbe, 'The reference probe must leave no content edits');
    console.log('[cms] News links resolve unique same-language keys and omit ambiguous or other-language targets');
    phase = 'localized publication, mini-site and public SEO output build';
    const beforeLocaleProbe = contentStatus(workspace.directory);
    await verifyLocalizedOutputBuild(workspace, group, disabledLocaleConfig);
    assert.equal(contentStatus(workspace.directory), beforeLocaleProbe, 'The locale probe must leave no content edits');
    console.log('[cms] Localized publication and mini-site output verified in both locale modes; public publication SEO verified');
    if (visual) {
      phase = 'fixed-content functional and visual regression';
      await runVisualFixture(workspace, group, { browserExecutable, reportRoot: repositoryRoot, functional: true });
    }
    phase = 'reserved Blog route build';
    await verifyReservedPageBuild();
    phase = 'duplicate project page route build';
    await verifyDuplicateProjectPageBuild();
  }
} catch (error) {
  if (process.env.GITHUB_ACTIONS === 'true') {
    // Surface the failing phase even when the job logs require sign-in.
    // Avoid exposing assertion values or the child process environment.
    const location = error?.stack?.match(/check-isolated-build\.mjs:\d+:\d+/)?.[0];
    console.error('::error title=Isolated CMS checks::' + phase + (location ? ' (' + location + ')' : ''));
  }
  throw error;
} finally {
  try {
    await group.cleanup();
    assert.deepEqual(await Promise.all(protectedPaths.map(optionalBytes)), originalFiles,
      'Original editorial documents changed during isolated checks');
    if (originalStatus !== undefined) assert.equal(contentStatus(repositoryRoot), originalStatus);
  } finally {
    process.removeListener('SIGINT', interrupt);
    process.removeListener('SIGTERM', interrupt);
    await workspace.cleanup();
    console.log('[cms] Disposable workspace removed');
  }
}
