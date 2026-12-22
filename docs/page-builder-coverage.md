# Page Builder coverage

Generated from the Widget Registry by `node scripts/page-builder-coverage.mjs`.
Use `node scripts/page-builder-coverage.mjs --check` to detect stale inventory.

33 blocks. This is an inventory and evidence index, not a coverage percentage.
Preset/layout controls and explicit selectable data sources come from the registry. A dash in the source column does not rule out an implicit project or shared data source.
Tina schema presence does not establish editor persistence, rendered output or visual coverage.
For each block, track add/edit/reorder/disable/re-enable/remove/reopen, supported variants, fields and source modes, empty/boundary/long values, themes and responsive behavior.
Only list assertions that run in disposable test workspaces. Do not refresh approved screenshot baselines to prove new coverage.

| Registry block | Group | Presets / layouts | Selectable sources | Required fields | Recorded behavioral evidence (partial) |
| --- | --- | --- | --- | --- | --- |
| `hero` | Openers | `preset`: `centered`, `split`, `text` | — | — | [widget settings](../tests/cms/widget-settings.spec.ts): text preview/inheritance, split and centered save/reopen/preview; centered fresh build. |
| `socialProof` | Openers | `layout`: `strip`, `badges` | — | — | [openers](../tests/cms/openers.spec.ts): strip to badges, nested rating saved and reopened, preserved ordered linked logo, rebuilt markup. |
| `quickStart` | Openers | — | — | — | [openers](../tests/cms/openers.spec.ts): nested command save/reopen, escaped visible text, exact multiline clipboard payload excluding prompt and comments, clean build. |
| `countdown` | Openers | — | — | — | [openers](../tests/cms/openers.spec.ts): invalid date blocks Save without changing the file; corrected UTC timestamp and expiry text round-trip, deterministic expiry boundary and first load after expiry, UTC fallback in clean build; second same-type block add/reorder/hide/re-enable/delete preserves the original composition. |
| `features` | Content | `preset`: `grid`, `cards`, `compact` | `source.type`: `manual`, `services`, `projects`, `articles`, `news`, `blogCategories`, `blogTags` | — | [home topics](../tests/cms/home-topics.spec.ts): cards preview, compact and grid save/reopen with tags; grid at 4/1 columns on desktop/mobile and in the fresh build. [Features sources](../tests/cms/features-sources.spec.ts): manual → categories → manual, saved card data/order and source settings retained in preview and fresh build. |
| `featureTabs` | Content | `orientation`: `vertical`, `horizontal` | — | — | [tabs and Bento](../tests/cms/tabs-bento.spec.ts): reversed vertical preview; horizontal save/reopen, edited tab fields, keyboard selection and initial static panel visibility. |
| `bento` | Content | — | — | — | [tabs and Bento](../tests/cms/tabs-bento.spec.ts): 3/4 desktop columns, mobile column, saved card spans, image/link and added icon card; fresh-build markup. |
| `content` | Content | `layoutMode`: `split`, `text` | — | — | [Page Builder](../tests/cms/page-builder.spec.ts): disable/re-enable, byte-identical restoration, reopened fields, output order and delete; [widget settings](../tests/cms/widget-settings.spec.ts): split/text save/reopen, retained image fallback, live and clean-build markup. |
| `steps` | Content | `preset`: `vertical`, `horizontal` | — | — | [steps and timeline](../tests/cms/steps-timeline.spec.ts): vertical/horizontal save/reopen, edited item order, vertical illustration and horizontal numbered list in live and rebuilt output. |
| `timeline` | Content | `layout`: `vertical`, `alternate` | — | — | [steps and timeline](../tests/cms/steps-timeline.spec.ts): vertical/alternating save/reopen, new dated ghost entry, responsive layout and rebuilt order. |
| `gallery` | Content | — | — | — | [gallery and integrations](../tests/cms/gallery-integrations.spec.ts): lightbox keyboard navigation, saved caption/alt/columns, disabled lightbox on reopen, responsive/static grid. |
| `projects` | Content | — | `source.type`: `manual`, `services`, `projects`, `articles`, `news` | — | [collection sources](../tests/cms/collection-sources.spec.ts): manual and projects source, empty state, featured filter, limit and locale independence. |
| `video` | Content | — | — | — | [YouTube video](../tests/cms/youtube-video.spec.ts): Page Builder player stays inactive until clicked. |
| `integrations` | Content | — | — | — | [gallery and integrations](../tests/cms/gallery-integrations.spec.ts): saved logo alt/link/description, icon fallback, five desktop and two mobile columns, rebuilt markup. |
| `note` | Content | `variant`: `info`, `success`, `warning` | — | — | [Page Builder](../tests/cms/page-builder.spec.ts) and [article reading](../tests/cms/article-reading.spec.ts): add/edit and public output; article reopen. |
| `stats` | Proof | — | — | — | [proof widgets](../tests/cms/proof-widgets.spec.ts): count-up off/on, formatted amount saved and reopened, reduced-motion value and rebuilt markup. |
| `brands` | Proof | `variant`: `grid`, `marquee` | — | — | [proof widgets](../tests/cms/proof-widgets.spec.ts): grid/marquee, saved grayscale, boxing and linked logo; duplicate excluded from keyboard focus and hidden in reduced motion. |
| `testimonials` | Proof | `layout`: `grid`, `masonry` | — | — | [testimonials and team](../tests/cms/testimonials-team.spec.ts): grid/masonry, saved nested review and rating, preserved logo icon and rebuilt markup. |
| `quote` | Proof | — | — | — | [proof widgets](../tests/cms/proof-widgets.spec.ts): saved quote and attribution, rating at 1/5 endpoints, rebuilt figure and rating label. |
| `team` | Proof | — | — | — | [testimonials and team](../tests/cms/testimonials-team.spec.ts): edited nested social URL/label and image alt, preserved second member, responsive layout and rebuilt links. |
| `pricing` | Proof | — | — | — | [offer widgets](../tests/cms/offer-widgets.spec.ts): single-rate prices including zero, optional period cleared, ribbon and CTA after save/reopen and fresh build; no dual-rate editing coverage. |
| `comparison` | Proof | — | — | — | [offer widgets](../tests/cms/offer-widgets.spec.ts): feature matrix to Versus, group, ordered yes/no/text values, sticky mobile row heading, nested row add/reorder/remove with byte-exact restoration and fresh build. |
| `faq` | Proof | — | — | — | [offer widgets](../tests/cms/offer-widgets.spec.ts): saved accordion open index, exclusive keyboard opening and matching optional FAQPage data; saved always-open grid with long text, 3/1 columns, both site themes, empty variant, live and rebuilt output. |
| `cta` | Conversion | `layout`: `card`, `banner` | — | — | [offer widgets](../tests/cms/offer-widgets.spec.ts): card to banner, persisted link target and unchanged action order, new-tab link attributes in preview and clean build. |
| `contact` | Conversion | — | — | — | [offer widgets](../tests/cms/offer-widgets.spec.ts): saved email field, label, retained textarea and disclaimer, preview and rebuilt markup; no submission endpoint. |
| `newsletter` | Conversion | `layout`: `band`, `card` | — | — | [offer widgets](../tests/cms/offer-widgets.spec.ts): band to card, persisted form action/method, local email validation and rebuilt markup; no submission. |
| `stickyCta` | Conversion | — | — | — | [offer widgets](../tests/cms/offer-widgets.spec.ts): saved mobile scroll threshold, reveal/hide around the boundary, mobile link visibility and desktop suppression, rebuilt markup. |
| `support` | Conversion | — | — | — | [support settings](../tests/cms/support-settings.spec.ts) and [fresh build](../tests/cms/check-isolated-build.mjs): ordered placement links, locale separation, project overrides; block placement switches and reopens without rewriting the registry. |
| `releaseLatest` | Publishing | — | — | — | [project releases](../tests/cms/project-release-settings.spec.ts): add/edit and render against a synthetic snapshot. |
| `releaseDownloads` | Publishing | — | — | — | [clean build](../tests/cms/check-isolated-build.mjs): asset markup and filters; [release builder](../tests/cms/release-builder.spec.ts): add/title/save/reopen, reordered live and rebuilt asset links. |
| `releaseChangelog` | Publishing | — | — | — | [clean build](../tests/cms/check-isolated-build.mjs): fixture release notes; [release builder](../tests/cms/release-builder.spec.ts): add/title/save/reopen, reordered live and rebuilt notes. |
| `releaseHistory` | Publishing | — | — | — | [project releases](../tests/cms/project-release-settings.spec.ts): rendered history follows project settings; [release builder](../tests/cms/release-builder.spec.ts): add/title/save/reopen, live visibility toggle and deletion, rebuilt absence. |
| `publications` | Publishing | `preset`: `latest`, `highlighted` | `publicationSource`: `all`, `articles`, `news` | — | [collection sources](../tests/cms/collection-sources.spec.ts): ordering, limit, type, featured and locale selection using fixtures. [Widget settings](../tests/cms/widget-settings.spec.ts): latest/highlighted and all/news/articles save/reopen, empty featured-news state, responsive grid and rebuilt output. |
