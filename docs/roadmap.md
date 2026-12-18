# Implementation roadmap

Planning baseline: 2026-12-14. This is the proposed delivery sequence for the agreed author-blog direction. Implementation proceeds in focused PRs; status of completed slices is recorded below; the existing verified technical baseline remains [architecture](architecture.md). Each phase is split into focused PRs as needed and requires exact-head CI and maintainer approval before merge.

## 0. Preserve the baseline

- [x] Retain the dependency/security policy, local CMS, static build, upstream adapter, deployment gates and fixed regression data.
- [ ] Review existing high-severity exceptions before 2027-02-01 UTC; no automatic extensions. Resolve Node runtime/type alignment separately.

## 1. Shared support capability

- [x] Implement the validated localized support registry, Tina editor, reusable support block, footer icons and localized Support page (#41, #42).
- [x] Verify representative editing, persistence, visibility, ordering and per-project overrides (#46). The production registry remains empty.

## 2. Project mini-sites

- [x] Implement localized project overview and nested routes, navigation, appearance and support without relaxing ordinary page guards (#43–#46).
- [x] Exercise creation/editing, nested routes and draft visibility in isolated Tina (#44). Real project entries are deferred.

## 3. Release snapshots

- [x] Agree on manual synchronization for the initial version, snapshot ownership/format and correction/removal policy. Automatic release-event updates deferred; no cross-repository tokens or workflow needed.
- [x] Add release-only acquisition, normalized stable/prerelease snapshots, optional assets/history/notes presentation and manual resync.
- [x] Test with local synthetic API fixtures (no live credentials), including no change, outage, invalid input, draft/pre-release and shared locale snapshot. Only meaningful release changes should produce update proposals. CI remains mandatory for actual updates.

## 4. Article, video and editorial model

- [x] Add article/news editorial states and publication dates (#50). Archived entries keep their direct routes; drafts are excluded.
- [x] Add click-to-load YouTube rendering and primary/inline placement (#53, #54).
- [x] Add localized categories, tags and series; derive reciprocal project/publication relations from publication references (#59–#61).
- [x] Add representative editor round trips, static rendering and lifecycle tests. Exhaustive lifecycle and accessibility checks are tracked in technical readiness.

## 5. Blog and discovery

- [x] Build the chronological blog with type/video filters, categories, tags and series while retaining existing article/news URLs.
- [x] Add static local search and localized RSS with correct public visibility; verify links, empty states, visibility and locale separation in isolated fixtures.
- [x] Add Blog to the English header. Keep `/publications/` as a working standalone page without redirecting it.
- [ ] Review accessibility with launch content and determine whether real publication volume warrants pagination. No separate video collection.

## 6. Technical Hardening & Readiness

- [x] Verify the editor-controlled homepage composition in isolated bilingual fixtures (#68, #69). Do not apply synthetic content to the production homepage.
- [ ] Complete the [technical readiness plan and coverage matrix](technical-readiness.md) before beginning editorial work. Keep actual content, approved branding/visual baselines, and production settings unchanged.

## 7. Editorial launch and publication (deferred)

- [ ] Agree on and prepare actual site content, project mini-sites, About and support. Keep Services functionality; approve any navigation or branding changes separately.
- [ ] Review real content in both themes and across responsive layouts. Approve Russian content before enabling its public routes.
- [ ] Verify production environment, VPS, artifact and rollback before enabling deployment; obtain explicit approval before publication.

## Launch handoff

The synthetic homepage composition in [testing](testing.md#author-blog-homepage-composition) exercises the proposed section order without editing the live home document. It is not approval of copy, visual design or publication. Only after the technical-readiness phase and a separate editorial decision:

1. Agree on the English homepage, About and launch content. The English header links to Blog; the old Publications page remains available at its original URL. The repository has no production project/article/news entries yet. Keep Russian disabled until its required pages and navigation are approved.
2. Either leave support off or confirm the platform links and placement; the support registry is currently empty. Review the populated desktop and mobile layouts in both themes before approving visual changes.
3. Validate the final sanitized artifact, check the production environment and rollback path, and obtain explicit approval before enabling deployment. The local Tina editor is not part of the production artifact.

## Open decisions

Final text and slogan, support platform/account selection, exact taxonomy/series field semantics, optional future release-event synchronization and permissions, search archive filter UX, optional future scheduling mechanism, project navigation depth UX, legacy route migration and final visual branding. Decide these at the relevant phase before committing to a contract. The ordering is a planning choice, not a fixed deadline; keep each feature independently testable and avoid implementing unrelated speculative features.

See [vision](vision.md), [site structure](site-structure.md), [content model](content-model.md), [editorial workflow](editorial-workflow.md), [integrations](integrations.md) and [design system](design-system.md).
