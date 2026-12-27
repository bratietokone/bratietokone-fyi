# Technical Hardening & Readiness

**Stage 0 baseline (2026-12-18):** main at `ab0bdd6bfb404b3409fc472cd7c75fb2499f24c5`.
[Main CI](https://github.com/bratietokone/bratietokone-fyi/actions/runs/50261222354)
completed with `validate: success`, `deploy: skipped`. Dependabot PR #7
(Node types major update) was the only open PR at inventory time; it is not
approved by this baseline or covered by current main's checks.

The goal is a reliable local editorial workflow in TinaCMS, not new public content.
Use disposable synthetic workspaces and keep the Astro/Tina/Widget Registry/AstroWind
boundaries. Do not edit actual editorial content, About, taxonomy, branding or visual
baselines; keep Services, the existing `/publications/` URL and the English navigation
contract. Russian stays disabled on main, and production deployment stays off.
Do not weaken mandatory checks or replace approved screenshots.

## Coverage inventory

“Covered” means the current suite asserts the listed scenario, not that every
variant or failure mode was exercised. The latest full baseline CI applies to
the baseline above. Local inventory checks passed: tracked tree, routes (37),
isolated workspace (7), fixed fixture isolation (1) and audit policy fixtures
(15). The local policy-fixture check is not a fresh registry advisory audit.

| Area | Implemented and exercised | Unverified or pending before handoff |
| --- | --- | --- |
| CMS and rich text | `editor-roundtrip`, `rich-text-links` and `inline-video` cover save/reopen, three native link edit cycles, persisted Markdown and rebuilt output. Collection sources cover draft-to-published changes. | Map create, repeated save, reopen after restart, rename, delete, recover and invalid input for every type. Cover formatting, lists, tables, code, images, paste and undo/redo; verify unchanged fields and dependencies. |
| Page Builder and AstroWind | Registry drives Astro validation and Tina templates; CI accounts for upstream widgets. `page-builder`, `widget-settings` and source tests cover representative edit/reorder/disable/delete, presets, spacing and collection sources. The synthetic home passes EN/RU composition tests. | Generate a matrix from registry block/field/preset/source definitions; assert each block and variant, including empty/long values, themes and responsive layout. Keep the approved baseline immutable. |
| Routes and relationships | Route guard tests, project nested pages, article/news lifecycle, local taxonomy and ordered series, project/publication relations, Blog/search/RSS. Existing Publications route and no redirect are browser-tested. | Audit source identities before loader deduplication where feasible; verify fragments, dependent edits, deleted/renamed/archived targets and diagnostics. Agree before defining new URL or redirect policy. |
| Media and downloads | Attachment path/type and missing file checks; Tina references round-trip and download without deleting shared files; YouTube loads on activation. | Tina media upload, reuse, replace, delete, large/odd-ratio images and missing-image behavior; inspect adaptive/lazy rendering and document validation limits. No automatic cleanup. |
| Localization and indexing | Bilingual CMS fixture, independent locale settings and navigation, localized Blog/search/RSS, metadata tests; actual published output checks disabled Russian root. | Check missing/draft/archived translations and locale isolation across all content types, metadata, hreflang, sitemap, robots, feeds and search. Confirm enabling a prepared locale needs no code change without enabling it on main. |
| Support and releases | Shared support registry, visibility and ordering, project overrides through Tina; manually synced release snapshots tested against offline API fixtures. | Include empty, populated and long labels in final visual checks; verify failure handling without live credentials. No automatic release sync. |
| Browser, accessibility and performance | Pinned Chromium checks actual public output and fixed synthetic functional/visual regression; current desktop/mobile baseline and light/dark coverage. | Add Firefox/WebKit and selected 340–1920px cases on a separate extended run; check keyboard/focus, contrast/semantics and overflow. Measure static build time, peak memory, output size, editor/search and asset behavior against 20/100/50, 50/500/200 and 100/1000/500 synthetic project/article/news datasets. |
| Security and release isolation | Tracked-tree guard, CI lockfile advisory policy, disposable editor, sanitization and opt-in deploy gate. Existing high-severity exceptions expire on 2027-02-01 UTC. | Verify advisory access, dependency and Node/types compatibility, allowlist scope, history hygiene, workflow permissions, media boundaries and archive contents for a public artifact. Never extend exceptions or test production without approval. |
| Recovery and operations | Fixture workspace lifecycle protects source files; CI installs locked dependencies and exercises the editor and sanitized build. | Rehearse Git recovery for content/assets, bad or interrupted saves, conflicts, clean install and update without content loss. Document backup/recovery. Validate the deployable artifact locally/CI without publishing; VPS, opt-in and production rollback are separate. |

## Stage 1 audit notes

- **Site origin:** the sitemap used Astro's configured `SITE_URL`, while
  default canonicals, relative Open Graph images and RSS used a fixed production
  URL. Resolve those metadata URLs from a shared configured site value
  (`SITE_URL` or the production default), not the request origin. The first PR run
  (50280947674) exposed a stale RSS test expectation: the isolated editor sets
  its public site URL to loopback. The bilingual browser test now asserts that
  exact configured origin, locale path and GUID. Explicit canonical overrides
  and public paths are unchanged.
  The public suite compares canonical, sitemap and RSS hosts; the existing
  isolated build exercises a non-production origin without an extra build.
- **Routes and relationships:** page and mini-site route validation, publication
  visibility and cross-document reference validation live in project-owned
  helpers. Verify source-level identity collisions and dependent changes in
  stage 4, not by weakening the route guards.
- **Editor and widgets:** the registry owns block templates and Astro schemas.
  Collection editor shapes are parallel to Astro collection validation and need
  saved-file and built-output round trips. The widget source projection still
  uses loose types; resolve with targeted tests when changing that boundary.
- **Localized data and build cost:** blog/topic and relationship lookups rebuild
  indexes at several route and rendering call sites. Measure this with the
  planned synthetic scale tests before adding caching; the local editor must
  see saved changes immediately.
- **Integrations and operations:** release acquisition is manual; local content
  and normalized snapshots feed rendering. Support presentation selects from
  one local registry. AstroWind remains an exact, replaceable presentation
  pin. The CI gate sanitizes output before any conditional artifact publication;
  privileged environment configuration and recovery remain separate checks.

## Stage 2 editor lifecycle checklist

Use existing required browser scenarios as evidence for the operations they
actually perform; a successful build alone does not establish editor coverage.

| Documents | Browser coverage already present | Still to exercise |
| --- | --- | --- |
| Ordinary pages and site settings | Create/publish a localized page; save, reopen, restart and retry an interrupted save; recover a deleted Page Builder page; edit theme/layout/logo settings; reject an invalid logo height; reindex and render saved theme settings after restart. | Broader settings recovery, including interrupted writes, in stage 10. |
| Projects, nested pages and services | Create/edit and verify visibility; restore a project, nested page and service; change a nested title/filename/translation key and reject an occupied filename; test release and support settings. | Dependent changes, invalid paths and public route policies in stage 4. |
| Articles, news and related data | Create/publish/archive; delete and restore a representative archived record of each kind; verify repeated mixed Markdown edits, plain-text paste, history, links, local inline image, video, attachments, taxonomy/series and related projects. | Linked taxonomy rename/delete and cross-document failure cases in stage 4, and additional clipboard/media workflows in stage 5. |
| Support and shared settings | Registry item add/edit/reorder/disable/remove, locale separation, invalid ID rejection and exact registry restore. | Additional invalid-field cases and operational recovery in stage 10. |

**First persistence slice:** the synthetic English page is edited in two independent
sessions through Tina. Check metadata, unchanged identity and Page Builder content
in the actual saved Markdown. Use live Astro rendering, stop both editor processes,
re-read the values through fresh Tina GraphQL and Astro instances, and assert the
restart did not rewrite the saved bytes. The existing final static rebuild still
verifies the edited page. This is representative and does not close stage 2.

**Interrupted save slice:** abort only the first synthetic page update in the
browser before it reaches local Tina. Require a visible failure, no success
notification, intact unsaved input and identical file bytes; Astro still serves
the original title. The pinned editor disables an unchanged retry after this
error. Close the failure dialog, edit the unsaved title and save again. Verify the successful write,
second edit, reopen, server restart and fresh static build. This covers
a request that never reached the backend, not a crash during a disk write or a
lost response after commit.

**Mixed Markdown slice:** a separate archived synthetic article keeps ordinary
feed/search and link/video fixtures independent. Paste plain text from the browser
clipboard, undo and redo the paste, and save. In a fresh editor session, edit the
paragraph again and type the quote shortcut to create a new block. Require the
original heading, inline formatting and code, a nested list, table, quote and
fenced JavaScript to survive both saves. Verify the new quote in the saved file,
reopened editor, live Astro preview and fresh static build. This covers one
native block insertion and one plain-text paste, not every toolbar tool or
clipboard format. The same article also inserts an existing local image using
Tina's native Media Manager, edits its alternative text, and verifies the
Markdown, reopened editor and both live and rebuilt HTML. Upload, replacement
and deletion of media files remain stage 5 checks.

**Recovery slice:** cancel a delete in Tina and verify the archived fixture
remains intact. Confirm a second delete in Tina; its file disappears and the
preview returns 404. Restore only that tracked fixture from the disposable Git
baseline, require identical bytes, re-open it in Tina and verify archive status
and body in a fresh build. The restored document also shows required-title
feedback when cleared, without changing its saved bytes. Existing collection tests cover archive/draft/publish
transitions and date retention; Node tests cover the date/visibility rules.
The same guarded browser flow covers an ordinary published Page Builder page.
It verifies the restored translation key and original route, both rendered blocks,
and byte-for-byte recovery in the browser fixture and the post-edit static build.
A separate synthetic mini-site demonstrates that deleting an owner leaves its
dependent files intact and the existing orphan guard blocks rendering until
restored. Deleting its nested page removes that route and navigation entry,
without changing the owner or intermediate page. Rename the nested page title
through Tina without renaming its file or changing its owner, translation key
or URL. Restore the original snapshot and verify parent navigation, the nested
route and exact bytes after a fresh build. This does not change filename or
redirect policy.
A synthetic service card disappears from the localized catalog when deleted,
then returns after exact recovery without leaking into Russian listings. An
independent archived news fixture loses its route on delete and restores its
archive state, body and external target, while remaining outside active lists.
Both results are checked in the fresh static build.
A series created and edited in Tina is also deleted and restored from its
exact pre-deletion snapshot (the file did not exist in the Git baseline).
Its topic route and reverse navigation disappear and return without editing
the linked publications or the other locale. Both survive a fresh build.
An unreferenced category and tag can each be cancelled during deletion, deleted
and restored byte-for-byte from Git, then opened with unchanged key and description.
Neither produces an empty public route after the rebuild. Deleting a term
that is still referenced is a separate stage 4 check.
This path is representative, not a bulk recovery test or a substitute for the
stage 10 recovery runbook. Do not use a whole-tree restore on working edits.

**Filename slice:** Tina's collection menu refuses an occupied filename
without changing either file. Rename the disposable nested project document
through Tina, then rename it back. Check the actual filename transition,
unchanged Markdown content apart from Tina’s added blank lines after YAML,
the translation key, owner, explicit path and existing navigation link. Restore
the fixture bytes and rebuild to verify the original mini-site routes. This does not claim that renaming a route-bearing project
or publication filename preserves its URL.
The same nested document also exercises a native edit of its translation key.
Reopen the original filename with the new key and require unchanged body,
owner, explicit path and parent navigation. Restore exact bytes before the
final build. Pairing translations and duplicate-key validation are stage 4
and stage 6 checks; this particular fixture has no translated counterpart.

**Shared settings slice:** try an invalid platform ID through Tina and verify
the disabled Save control and unchanged JSON. Correct it, temporarily edit
only the English description, and verify Russian settings and output stay
unchanged. Restore the synthetic registry from its exact Git snapshot and
confirm rendering and reopening before the regular settings scenario continues.
The singleton itself is never deleted. The checker retains the final static
assertions for both locales.

**Global theme and logo slice:** reject a header logo height below/above
the allowed range or non-integral, with Save disabled and the JSON unchanged.
Correct the field and verify the saved logo renders. After re-starting Tina
and Astro on the same isolated workspace, read the saved theme and both accent
palettes through fresh GraphQL and match the emitted stylesheet variables,
visitor switcher state and unchanged theme JSON. The fresh static build still
checks both settings. This does not simulate a crash while writing settings.

**Stage 2 acceptance:** the isolated baseline is recorded on
[main CI 50538688610](https://github.com/bratietokone/bratietokone-fyi/actions/runs/50538688610).
The suite covers representative creation, repeated edit/save/reopen, validation,
status, title/filename/key changes and deletion/recovery across supported
document families and editable singleton settings where applicable. It checks
actual files and fresh static output, with clean-process reindex and rendering
for a page and the global theme. Singleton settings are edited and restored,
not created or deleted. This is the editor baseline, not a readiness decision
for every combination or for production.

The remaining reference/route failure cases have their own acceptance in stage
4, media and additional clipboard formats in stage 5, locale pairing/isolation
in stage 6, browser differences in stage 7, and operational recovery in stage
10. The interrupted-save test does not determine whether an ambiguous response
was lost after a successful write.

## Stage 3 Page Builder evidence

Use the [generated coverage matrix](page-builder-coverage.md) to plan focused
slices. Hero coverage now distinguishes the original text-only preview,
split save/reopen with desktop placement, and centered save/reopen with a
fresh static build. This is not a full responsive, theme or lifecycle pass.
The Content block also has a saved hide/show round trip that preserves its
fields and position, followed by deletion and a fresh static build.

Pricing currently exposes a single string amount per plan. The pinned
renderer only shows its monthly/yearly selector for a two-amount object,
which the project schema does not accept. The pinned renderer's truthy-period
guard used to hide a whole card when Tina saved an empty period. The project
adapter now supplies an empty label without inventing a billing interval.
The focused regression clears the period in Tina and verifies the amount,
ribbon and CTA remain visible after save/reopen and a fresh static build.
The second plan retains both its zero price and its explicit period.
Dual-rate editing is outside this fix.

Contact currently renders a form without a configured action or method;
the editor check does not send anything. Newsletter exposes action and
method, but its `Field name` setting names the form, not the submitted
email input, which the renderer always names `email`. Neither check
validates a production provider or message delivery.

Countdown uses the same date validator in Tina and the content schema.
An unparseable target is rejected before the renderer (a clean build reports
the exact block field for hand-edited Markdown). The date remains optional;
the corrected UTC target is tested from editor save through a fresh build.
When opened after the deadline, the pinned renderer briefly showed both its
expiry message and a zeroed grid. A project stylesheet rule keeps those states
exclusive. A frozen-clock test covers the first render separately from crossing
the deadline, with the original static UTC fallback preserved.

### Stage 3 baseline and follow-on coverage

The baseline covers all 33 registered blocks with scoped evidence and
representative shared-control lifecycles in disposable workspaces. The
mixed reorder and card-source tests check the saved state in both preview
and fresh static output. [Main CI 51447490044](https://github.com/bratietokone/bratietokone-fyi/actions/runs/51447490044)
passed after the Video settings regression, with deployment skipped.
This does not certify every field, variant or browser. Address distinct
gaps found in subsequent work; keep broader browser and visual coverage in
stage 7 and reference integrity in stage 4.

| Form family | Existing evidence to reuse | Follow-on coverage |
| --- | --- | --- |
| Top-level block list | Note add/reorder, Content hide/show/remove, second Countdown full lifecycle, release blocks in a mini-site. The synthetic homepage checks repeated Projects and Publications title edits, byte-for-byte preservation of neighbors between saves, reader links and order, and unchanged Russian source. The [mixed reorder fixture](../tests/cms/home-composition.spec.ts) verifies ordering after drag, reopen and a neighboring edit in preview and fresh static output. | Other block-specific behavior is tracked below. |
| Nested records and manual sources | Steps reorder; Pricing and FAQ nested edits; feature tabs, team and gallery reopen; [Comparison rows](../tests/cms/offer-widgets.spec.ts) add/drag/remove with mixed cell values and exact restoration. | Verify empty and long data in renderers with different layout rules. |
| Collection and registry-backed blocks | Projects/manual filtering, Features topics and manual-source round trip, [collection cards for Features and Projects](../tests/cms/features-sources.spec.ts), Publications source choices, local release snapshot and support placement. Features project cards prefer local mini-sites and preserve legacy external destinations. | Check any distinct source-switch behavior not covered by the shared tests. Missing related entries and cross-document validation remain Stage 4. |
| Conditional and interactive fields | Countdown invalid date, FAQ empty/long/grid/accordion, Sticky CTA thresholds, Quick Start clipboard, gallery keyboard, [Video block edits](../tests/cms/youtube-video.spec.ts) with invalid URL rejection and explicit zero overriding the URL timestamp. | Check required/optional and boundary behavior specific to each renderer, including defaults not yet exercised. Keep form provider delivery outside CMS verification. |
| Responsive and theme rendering | Narrow/wide grids for multiple families and both site themes for FAQ. | Compare missing responsive/theme cases on composite fixtures without rewriting visual baselines; Firefox and WebKit stay in Stage 7. |

## Stage 4 route and reference evidence

**Linked taxonomy deletion and recovery.** In an isolated workspace,
Tina's native deletion rewrites referring publications, including drafts.
Deleting the category clears it; deleting the tag writes a null tag item
that the current article schema rejects in preview. Restoring only the term does not restore the links. Restore the term and
all affected publication files from the same pre-delete state. The browser
test checks both locale boundaries and exact file restoration; a fresh
static build confirms the restored labels and topic-to-article links.
Avoid using native delete on linked terms until those links have been
deliberately removed or reassigned. Pre-delete feedback remains open.

**Reserved ordinary page path.** A synthetic ordinary page named `blog.md`
is excluded while it is a draft. Publishing it makes the real Astro
build fail with `Reserved page route "en/blog": choose a different slug`,
rather than overwriting the application Blog route. The probe runs after
editor and visual checks, uses separate build outputs outside the disposable
source tree, and restores the content state on exit. The public route
policy is unchanged.

**Before deleting a term.** The current local Tina configuration has no
supported per-document pre-delete veto. Tina's [collection action setting](https://tina.io/docs/reference/collections)
is a collection-wide UI control, not a reference-aware guard. Do not rely
on it to prevent cascading writes. In the repository root, search both
tracked and newly created files for the exact reference before deletion,
for example:

```sh
git grep --untracked --exclude-standard -n -F -- 'src/content/tags/en/example.md' -- src/content/articles src/content/news
```

Replace the example with the term's actual path and locale. If there are
matches, remove or reassign the references deliberately in Tina, save,
then repeat the search before deleting the term. Take a Git snapshot
before deletion; restoring a referenced term requires the affected
publication files from the same snapshot as well.

**Duplicate mini-site page address.** A real Astro build serves the published
guide and omits a second document that is a draft with a distinct configured
path. Setting both documents to the same project and path fails with
`Duplicate project page route: cms-route-probe/guide` whether the second
document is a draft or published. Different filenames and translation keys
do not disambiguate the route. Choose a unique path even for a draft. No
replacement page is emitted, and the fixtures are removed after the check.

**News links to articles.** On a disposable bilingual checkout, a native
Tina save changes an article referenced by a news item from published to draft
and then archived. The live preview drops the link and returns 404 for the
draft, then restores the same localized link and direct archive route. Neither
state lists the article in the active Blog or RSS. The original source is
restored byte-for-byte; the news files and publication date stay unchanged.

**News reference resolution.** A separate bilingual static build verifies
that an unchanged article translation key resolves when the article
filename differs from the reference. Two published articles with the same key in the news item's
locale make the key ambiguous; a published article available only in the other
locale is not a fallback. In both cases the news remains readable and omits the
article button. This checks rendered links, not a Tina warning or redirect.

**Authored section links.** The current public link sweep checks response
status, not fragment targets. In the isolated content, a browser with
JavaScript disabled clicks a Markdown link within an article and another
from a news item to the same article section. Both must land on the rendered
heading, not just an HTTP 200 URL. A fresh static build must contain both
links and the target heading. This does not yet check every published anchor.

## Stage 5 media evidence

**Upload and reuse a local PNG.** In the disposable editor, upload a new
4096×384 PNG through the Media Manager while editing an article cover. Then
select the already uploaded image in a news item without uploading it
again. Both saved documents use the same path under `/images/`, both
preview pages load the actual image, and a fresh static build preserves
the exact bytes and saved references. The article and news detail images
fit their reading columns without distortion at viewport widths of 340
and 1440 CSS pixels. This synthetic PNG is compact on disk: the check
exercises pixel dimensions and aspect ratio, not maximum upload bytes,
responsive image variants, or cross-browser rendering. The source checkout and
the fixed
visual fixture remain untouched. Cover images are decorative; the inline
rich-text image test separately checks authored alt text.

**Replace a selected image without affecting reuse.** Select a different
existing file for the article cover, save and reopen the editor. The live
and freshly built article use only the replacement; the news still uses
the original PNG. The news source and both image files are unchanged.
This checks document-level replacement, not renaming, overwriting or
deleting a shared file.

**Measure bytes on a narrow device.** Upload a separate, deterministic
1024×512 PNG of about 1.5 MiB, save it as the article cover and reopen the
document. A fresh Chromium context at 340 CSS pixels and 2× device pixel
ratio requests the original eagerly and receives the same image bytes.
The fresh static build preserves those bytes and emits the same single
source without a responsive variant. Fitting the layout does not shrink
the download; prepare a suitably sized cover before importing it. This
is a measured example, not a local Tina upload limit or a site-wide
image policy.

**Remove and restore a referenced image.** In the isolated local Media
Manager, cancel deletion once, then confirm deletion of a separate
tracked PNG referenced by a synthetic archived news item. The image
returns 404, but the news still renders and retains its unchanged
reference. Restoring only the PNG from the disposable Git baseline
recovers the library entry, preview and fresh static output. Do not rely
on the native delete prompt to identify references. Find usages before
deleting a file, replace or remove those references intentionally, and
keep a Git snapshot so the exact file can be recovered. The test does
not change deletion policy.

## Stage 6 localization evidence

**Independent article translations in a bilingual build.** Test English
and Russian articles with a shared translation key but different slugs,
plus missing, draft and archived Russian counterparts. Published articles
keep their own URLs, document language, body and SEO metadata. Missing or
draft translations do not create a public route; an archived translation
remains available by direct URL with the localized archive notice. Blog,
its search data and RSS list only published articles in the current
language. The sitemap includes published paths and does not invent paths
for a missing or draft translation. This probe does not define archive
indexing or hreflang policy, and does not enable Russian on main.

**Disabled Russian with translations present.** Rebuild the same bilingual
fixture after restoring the isolated reference flag that disables Russian.
The Russian source files remain on disk unchanged, but no `/ru/` output
or sitemap entries are produced, and no Russian fixture appears in the
English Blog, search or RSS. English articles retain their own routes and
metadata in both builds. The probe restores the original bilingual
workspace config byte-for-byte; the real config is never edited.

**Independent mini-site translations.** Pair two project roots and nested
pages by translation key, with independent project slugs, filenames and
configured page paths. Only the local published paths enter each
mini-site menu or the sitemap. Test a missing Russian child, a draft
Russian child and the absence of routes invented from filenames, shared
keys or the other locale's paths. Each published page keeps its local
owner, language, canonical URL and active menu entry. The same source
files produce no Russian routes when the locale is disabled.

**Deferred localization indexing.** Published routes and canonical URLs
were verified for the isolated bilingual fixtures. The current head
does not emit `hreflang` alternatives, and the language switcher links
to language home pages, not paired documents. Review search-engine
pairing separately before enabling the Russian edition. This does not
block work on the currently enabled English edition.

## Stage 7 browser evidence

**Extended public functional checks.** An opt-in configuration runs the
same fresh-build page, navigation and metadata checks with Playwright
Firefox and WebKit, adding 1920px to the 340, 390, 768 and 1440px layout
checks. The first six-page English build passed all 18 cases on the
two engines, including the English Blog link and the legacy Publications
URL. The required Chromium run and approved visual baselines are
unchanged. This evidence does not cover the Tina editor, standalone
Safari or real mobile devices.

The opt-in fixed reference run also exercises the existing populated
synthetic pages in both engines, at 340, 390, 768 and 1440px. It checks
navigation, mobile menu Enter/Space activation, page fit and persistence
of a reader's theme across reloads. It uses a fresh isolated fixture
build without capturing or comparing screenshots. This is not a
full keyboard/focus or accessibility audit; those belong to Stage 8.

## Stage 8 accessibility baseline

The built Blog page lacked a keyboard shortcut past repeated site
navigation; the active header link was distinguished by styling only.
The shared layout now exposes a localized first-Tab link to the main
landmark. Browser tests check the visible focus target, actual focus
transfer on Enter and the next Tab inside the content, including with
JavaScript disabled. The fixed navigation test checks that just the
matching header item has `aria-current="page"`. The ordinary unfocused
appearance and the approved screenshots are unchanged. This is a
keyboard/navigation check, not a contrast or full accessibility audit.

### Stage 8 static scale measurement

The opt-in [static benchmark](testing.md#optional-static-build-scale-benchmark)
ran once per dataset on Debian 13 x86-64, AMD EPYC 9V74 (nine visible
logical CPUs, about 9.7 GiB visible RAM), Node 22.23.4, Python 3.12.16 and
Astro 7.4.14, on the post-keyboard baseline (`8ee1006`). Locked dependencies
and the vendor snapshot were prepared outside the timed builds. Logs were
redirected to a file. These are sample measurements, not budgets.

| Projects / articles / news | HTML pages | Full build | Peak child RSS, MiB | Output, MiB | Blog HTML, KiB raw / gzip |
| --- | ---: | ---: | ---: | ---: | ---: |
| 20 / 100 / 50 | 176 | 14.63 s | 831 | 6.00 | 114.6 / 7.8 |
| 50 / 500 / 200 | 756 | 16.88 s | 901 | 15.97 | 483.9 / 17.2 |
| 100 / 1000 / 500 | 1606 | 21.06 s | 903 | 30.55 | 1018.6 / 30.2 |

Bundled assets under `_astro/` stayed at 353,688 bytes; the fixed data does
not model large, varied images or downloads. The largest Blog renders 1500
rows. Gzip reduces transfer size but does not reduce the DOM the reader
must parse and filter. The next measurement should isolate browser
rendering and search latency. Tina indexing and save time, real network
transfer, accessibility and cache decisions are not covered by this run.

### Stage 8 Blog browser measurement

The opt-in [Blog browser benchmark](testing.md#optional-blog-browser-scale-benchmark)
ran three fresh browser contexts per scale on Debian 13 x86-64, AMD EPYC
9V74 (nine visible logical CPUs), Node 22.23.4, and headless Chromium
158.0.8127.0. The portable local browser was used because the pinned
Chromium download was unavailable on this host. Viewport was 1440 × 900,
loopback, without throttling. Dependencies and the pinned vendor snapshot
were prepared before the run. Values are median (min–max), in milliseconds.

| Publication rows | First contentful paint | Search controls | Final search key | No-match key | Reset |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 150 | 80 (64–104) | 87.3 (77.9–113) | 17.6 (11.2–22.1) | 14.7 (14–16.6) | 28.7 (27.7–28.7) |
| 700 | 112 (104–112) | 152.3 (147.6–160.5) | 14.5 (11–19.1) | 8.9 (8.4–9.7) | 54.1 (50.3–69.3) |
| 1500 | 196 (172–212) | 292.4 (289.4–342) | 9.3 (7.1–16.3) | 21.2 (17.2–22.9) | 165.2 (149.3–182.9) |

Every visit verified ten prefix matches, one exact article, the no-match
state and full restoration. The event timings include two animation-frame
callbacks (an opportunity to render), not physical paint timestamps or
INP. Reading conditions are synthetic: no network or CPU throttling, real
media or standalone mobile devices. No thresholds or optimization choices
follow from three samples on one host. Tina start, indexing and save time
still require a separate measurement.

### Stage 8 local Tina measurement

The opt-in [editor benchmark](testing.md#optional-tina-editor-scale-benchmark)
ran once per scale on Debian 13 x86-64, AMD EPYC 9V74 (nine visible
logical CPUs), Node 22.23.4, Tina CLI 4.0.5, Astro
7.4.14 and headless Chromium 158.0.8127.0 at 1440 × 900. Dependencies and
the pinned vendor snapshot were prepared outside the timed run; a portable
local Chromium was used because the pinned download is unavailable on
this host. Each stage is elapsed seconds in the isolated loopback harness.

| Projects / articles / news | Tina GraphQL ready | Astro preview/admin ready | First article open | Save to file | Reopen |
| --- | ---: | ---: | ---: | ---: | ---: |
| 20 / 100 / 50 | 9.45 | 4.62 | 5.86 | 0.43 | 2.59 |
| 50 / 500 / 200 | 8.92 | 6.49 | 5.71 | 0.76 | 2.64 |
| 100 / 1000 / 500 | 10.64 | 6.88 | 6.65 | 0.57 | 2.67 |

Each run saved the title of the final article through the UI, read the
expected Markdown file, and reopened the same record to confirm the saved
title. Timings are observations, not thresholds. Tina schema generation,
indexing and polling are included in GraphQL readiness; Astro readiness is
measured from its separate process start. This is not a measurement of
the end-user launcher, a large media library, authoring every content
type or production network latency.

### Stage 8 focused contrast measurement

The previous theme toggle ring used 40% opacity. On the built Blog header,
a rendered pixel through the ring measured 1.86:1 (light) and 2.60:1
(dark) against the underlying header at 1440px in Chromium 158. The
keyboard-focused button now uses an opaque two-pixel outline with a
two-pixel offset, using the existing heading color. Unfocused styles
and theme tokens are unchanged.

Six fixed-reference browser checks cover both themes: Blog title,
subtitle and RSS link; Services introduction; and the actual rendered
theme-switch focus outline at 390px and 1440px. The lowest measured
text contrast across the samples was 5.31:1 (light RSS). The new
outline's top-edge sample was 21.00:1 (light) and 19.13:1 (dark) in
Chromium 158 at both widths. These are sample points, not proof about
every edge, viewport, component, color scheme or editable theme.

Text samples use computed color and an opaque solid ancestor backdrop,
converted to sRGB; the focus test compares rendered pixels over the
translucent header. Thresholds follow the W3C guidance for
[minimum text contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)
and [non-text contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)
for the author-defined focus indicator. Images, gradients, forced colors
and the rest of the accessibility criteria are outside this check.

### Stage 8 publication SEO in static output

The isolated CMS editor suite checks a public copy of the existing
Russian-disabled test build, with the admin directory excluded as in
the public test harness. A synthetic article uses its cover for its
absolute Open Graph image. A synthetic news entry overrides the share
image and canonical; the canonical and Open Graph URL share the
override, including an escaped query separator, while sitemap and RSS
keep the real public route. Both image files exist in the public copy.
An unpublished news draft produces no HTML, sitemap entry or RSS item.

An archived news item is still a direct public page with an archive
notice and no RSS item. The observed default is that its route appears
in the sitemap and its HTML has no robots meta tag; the test logs these
two observations rather than setting a new archive indexability policy.
No public routes, indexing directives, or editorial content changed.
This check does not verify how search engines index pages, or add
language alternates.

## Execution order and acceptance

- [x] **0. Inventory:** check main, open PRs, CI, existing delivery history, source/test contracts and stale roadmap entries.
- [x] **1. Architecture:** audit subsystems and shared contracts against runtime and editor behavior. Record confirmed issues, severity and reproduced evidence; fix root causes, not speculative abstractions.
- [x] **2. Tina stability baseline:** isolated lifecycle, rich-text persistence, validation and restart evidence recorded above. Cross-stage acceptance remains open.
- [x] **3. Page Builder baseline:** scoped registry-driven coverage independent of production documents; continue targeted regressions when gaps surface.
- [ ] **4. Integrity:** test route, identity, relationship and link failures with explicit, actionable outcomes.
- [ ] **5. Media:** verify supported editor flows, download boundaries and image rendering; document limitations without deleting assets.
- [ ] **6. Localization:** exercise both locales in isolation and disabled Russian on main.
- [x] **7. Browser/visual baseline:** separate opt-in Firefox/WebKit runs for public output and populated fixtures; approved PNGs and mandatory Chromium CI unchanged. Real Safari and mobile devices are outside this baseline.
- [ ] **8. SEO, accessibility and performance:** automate applicable WCAG 2.2 AA checks, review what requires keyboard/manual checks, and record dataset, environment and measurements.
- [ ] **9. Security:** review dependencies, public output and CI boundaries; ask before accepting risks, new exceptions or scope changes. If privileged settings cannot be read, record what could and could not be verified.
  The shipped CI preparation in #143 rejects known local-only paths and excludes
  the generated editor from the actual public tree. Exact main run 52170101440
  passed the output check and dependency audit under the existing policy; the
  release artifact and deploy steps were skipped. Code review confirms the
  release path requires a successful opted-in main build and deploy consumes
  that artifact without rebuilding. Production environment settings, VPS,
  credentials, file contents and archive members were not inspected. Existing
  dependency exceptions still require review before 2027-02-01 UTC.
- [ ] **10. Data recovery:** rehearse restoration in a disposable workspace and record [operator steps](tina-recovery.md).
- [ ] **11. Final stabilization:** verify clean install and update, repeat complete test suites, resolve blockers, and deliver an operator guide and readiness report with evidence, residual limitations and no production deployment.

Keep each PR focused. Check current main before editing, run the focused local
checks, require full successful CI for the exact PR head, and verify main CI after
merge before proceeding. Recheck approved behavior and stop for decisions on
incompatible changes, new public behavior, approved baselines, access or risk.
After each stage record what was checked, defects, fixes, tests, PRs and next work.
Do not declare readiness while known blockers remain or begin content work without
a separate decision.
