# Implementation roadmap

Planning baseline: 2026-12-14. This is the proposed delivery sequence for the agreed author-blog direction. Implementation proceeds in focused PRs; status of completed slices is recorded below; the existing verified technical baseline remains [architecture](architecture.md). Each phase is split into focused PRs as needed and requires exact-head CI and maintainer approval before merge.

## 0. Preserve the baseline

- [ ] Merge this documentation baseline after review.
- [ ] Retain the existing dependency/security policy, local CMS, static build, upstream adapter, deployment gates and fixed regression data.
- [ ] Track pending upstream advisories and review the existing high-severity exceptions before 2027-02-01 UTC; no automatic extensions. Resolve Node runtime/type alignment separately.
- [ ] Review current schema/routes/editor before changing each boundary. No speculative framework or broad unrelated refactor.

## 1. Shared support capability

- [ ] Design a validated shared support registry with localized presentation and Tina editing.
- [ ] Render footer icons, optional reusable support block and localized Support page. No fake platform links, external payment scripts or duplicated platform data.
- [ ] Test editing/persistence, visibility/order, disabled/empty states, invalid URLs, accessibility and locale separation.

## 2. Project mini-sites

- [ ] Extend the current project schema with stable localized detail identities, overview builder and optional owned nested pages; maintain catalog compatibility.
- [ ] Implement dedicated routes, local navigation, optional project-specific branding and support, metadata and related-publication extension points.
- [ ] Verify CMS creation/editing, optional translations, nested routes, draft parents/children, route collisions, navigation, links and static output. Do not relax ordinary-page guards.

## 3. Release snapshots

- [x] Agree on manual synchronization for the initial version, snapshot ownership/format and correction/removal policy. Automatic release-event updates deferred; no cross-repository tokens or workflow needed.
- [x] Add release-only acquisition, normalized stable/prerelease snapshots, optional assets/history/notes presentation and manual resync.
- [x] Test with local synthetic API fixtures (no live credentials), including no change, outage, invalid input, draft/pre-release and shared locale snapshot. Only meaningful release changes should produce update proposals. CI remains mandatory for actual updates.

## 4. Article, video and editorial model

- [ ] Extend Articles/News state and metadata, compatibility for existing drafts and publication dates. Archive remains direct-linkable and indexed, excluded from active lists and feeds. Search archive inclusion optional; scheduling deferred.
- [ ] Add reusable validated click-to-load YouTube/stream block and article primary/inline placement, safe fallback and video filter metadata.
- [ ] Add localized category/tag/series management and publication-to-project references. Derive related content in both directions from one source.
- [ ] Test CMS round trips, rendering, state filtering, localization, no third-party requests before playback and safe external content handling.

## 5. Blog and discovery

- [x] Build the chronological blog with type/video filters, categories, tags and series while retaining existing article/news URLs.
- [x] Add static local search and localized RSS with correct public visibility; verify links, empty states, visibility and locale separation in isolated fixtures.
- [x] Add Blog to the English header. Keep `/publications/` as a working standalone page without redirecting it.
- [ ] Review accessibility with launch content and determine whether real publication volume warrants pagination. No separate video collection.

## 6. Site composition and content

- [ ] Build home from editor-controlled hero, featured projects, recent publications, topic navigation and optional support.
- [ ] Prepare About and Support copy, navigation and footer; hide Services from main navigation without deleting existing capability.
- [ ] Populate representative projects, articles and news. English remains default; approve Russian required pages before enabling /ru/.
- [ ] Review final content, visual direction, brand assets and both themes with real content. Approve deliberate screenshot updates separately.

## 7. Release readiness

- [ ] Run complete CI, expand isolated CMS and route tests for new contracts, retain fixed reference tests and evaluate new populated-page visual/browser coverage. Review accessibility, metadata, feeds, security and external links.
- [ ] Independently verify production environment settings, VPS setup, static artifact/rollback procedure and publication path before enabling deployment.
- [ ] Publish only validated sanitized output; local Tina remains excluded.

## Launch handoff

The synthetic homepage composition in [testing](testing.md#author-blog-homepage-composition) exercises the proposed section order without editing the live home document. It is not approval of copy, visual design or publication. For the first release:

1. Agree on the English homepage, About and launch content. The English header links to Blog; the old Publications page remains available at its original URL. The repository has no production project/article/news entries yet. Keep Russian disabled until its required pages and navigation are approved.
2. Either leave support off or confirm the platform links and placement; the support registry is currently empty. Review the populated desktop and mobile layouts in both themes before approving visual changes.
3. Validate the final sanitized artifact, check the production environment and rollback path, and obtain explicit approval before enabling deployment. The local Tina editor is not part of the production artifact.

## Open decisions

Final text and slogan, support platform/account selection, exact taxonomy/series field semantics, optional future release-event synchronization and permissions, search archive filter UX, optional future scheduling mechanism, project navigation depth UX, legacy route migration and final visual branding. Decide these at the relevant phase before committing to a contract. The ordering is a planning choice, not a fixed deadline; keep each feature independently testable and avoid implementing unrelated speculative features.

See [vision](vision.md), [site structure](site-structure.md), [content model](content-model.md), [editorial workflow](editorial-workflow.md), [integrations](integrations.md) and [design system](design-system.md).
