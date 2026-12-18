# Target content model

Agreed direction, 2026-12-14; field names and storage details are design work, not an implemented schema. Start from the existing collections and registry. Tina edits the same files that Astro validates and publishes.

## Projects

Localized project metadata: stable identity, slug, optional translation key, title, summary, logo/cover, technology stack, supported platforms, status, featured flag, external links, SEO and publication state. Possible project status labels include experiment, development, beta, stable and archived; final vocabulary is configurable.

Each project owns a Page Builder overview and optional nested Page Builder pages with stable relative paths, labels, ordering, navigation visibility, SEO and draft state. Validate parent/project ownership, reserved paths, normalized path uniqueness and localized published references. Support project-specific accents and optional support overrides without duplicating templates. New projects and pages should be creatable in Tina, without code edits. Preserve the existing project collection and listing adapter where possible.

## Publications

Keep Articles and News. Articles are standalone long-form Markdown/MDX content, optionally with a primary video and additional inline videos. News is short announcements or updates; a software release does not automatically create a news item. No Videos collection is required. Video blocks also work on Page Builder pages and project pages. See [integrations](integrations.md).

Shared editorial metadata: stable slug/identity, optional translation key, title, summary, cover, creation date (optional, not displayed), first publication date, last substantial update (optional), SEO, featured state, taxonomy and zero or more related projects. Use a single authoritative relationship and derive reverse links; validate locale and publication visibility. A publication may be useful without any related project.

In Tina, add **Related projects** to an article or news entry. Each item stores a native reference, for example `relatedProjects: [{ project: src/content/projects/en/example.md }]`. Editors set links only on publications. The project overview lists active linked articles and news newest first; drafts and archives never appear there. Published publications show linked project pages (or an existing safe project website/GitHub destination); projects without a destination do not produce dead links. Build validation rejects missing, duplicate and cross-locale references even in hidden material, and rejects active publications linked to draft projects. No project content or legacy news CTA is rewritten.

Editorial states: draft (not publicly generated), published, archived (old URL remains available; excluded from ordinary active listings). Archived items remain eligible for sitemap/indexing and explicit links, but are excluded from active lists, featured content, RSS and automatic related items. Search may offer explicit archive inclusion. The shared editorialState is compatible with legacy draft booleans (a true legacy draft overrides other states). Public materials need a publication date; drafts may be undated. Scheduled publishing is deferred. See [editorial workflow](editorial-workflow.md).

## Taxonomy and series

Categories describe broad topics; tags identify specific technologies or subjects. Both are editor-managed, with independent locale documents rather than a hardcoded list. Articles and news may have zero or one category and zero or more distinct tags. Projects and services retain their existing unrelated category/tag fields.

- Each term lives in `src/content/categories/<locale>/<slug>.md` or `src/content/tags/<locale>/<slug>.md`. The filename is a stable locale-local slug (lowercase ASCII letters, digits and hyphens; no subfolders). Title and optional description are localized. Categories additionally support an optional icon and integer order (default 0). A stable translationKey associates optional translations within the same term kind; neither translation nor publication assignment is mandatory.
- Tina's native single-document reference stores the repository-relative category path. Tags use the native list of objects with one required tag reference per item, because the reference field itself does not support a list UI. The options are queried from the matching locale collection, not generated from a static topic list. The term's editable title is shown in the selector; the stored filename remains stable.
- Example article frontmatter (synthetic):

```yaml
category: src/content/categories/en/engineering.md
tags:
  - tag: src/content/tags/en/rust.md
  - tag: src/content/tags/en/linux.md
```

- Rename the **title**, not the filename or translation key. A label change then applies to all associated publications without rewriting them. Before deleting a term, remove its references from every article/news document, including archived material and drafts. The build rejects dangling, duplicate, malformed, wrong-kind or cross-locale references and duplicate normalized labels or translation keys within a locale/kind. There is no implicit fallback to another locale and no automatic relinking. Tina can save a document before cross-document validation; invalid edits are blocked by the build/CI, not silently repaired. The native list does not prevent duplicate choices at selection time.
- Publication detail and generic collection-backed widget sources resolve labels from the same authoritative term index. Blog links to locale-local topic feeds at `/blog/category/<slug>/` and `/blog/tag/<slug>/` (with the locale prefix where applicable). A topic gets a page only if it has an active article or news entry in that locale. Topic feeds keep the original publication ordering and type/video filters. The current article/news paths and global navigation stay unchanged. No production topics are seeded.

Series are independent localized documents in `src/content/series/<locale>/<slug>.md`, with title, stable translation key, description, optional cover and status (ongoing/completed). When creating a series in Tina, the filename is generated from its required ASCII translation key and is read-only in the creation form. This avoids title-based invalid filenames (including Cyrillic titles) and accidental filename resets while editing nested items. Keep the key and existing filename stable afterwards; independently localized member lists remain supported. The ordered `items` list contains native Tina references to articles or news in the same locale:

```yaml
status: ongoing
items:
  - publication: src/content/articles/en/setup.md
  - publication: src/content/news/en/update.md
```

The series is the sole owner of membership and order. The same publication can belong to multiple series; reverse membership is derived. Use the actual repository-relative publication file path, not its normalized Astro URL. Drafts and archived publications remain in the editor's sequence but are skipped in public navigation; archived publication pages do not show series navigation. The public position and previous/next links are calculated after filtering hidden items. Empty series have no public members. Missing, duplicate or cross-language references fail the build even for hidden publications and disabled locales. Remove references before deleting or renaming publication files; title changes do not break references. Tina does not yet prevent invalid saves before build validation. The Blog lists nonempty series in the current locale. Each has a static page at `/blog/series/<slug>/` (with the locale prefix where applicable), with visible members in editorial order. Publication navigation links back to the series page. Series with no public members do not get a public route.

## Shared support

One authoritative platform registry drives footer icons, Support page and optional blocks on articles, project pages and other applicable pages. Entries have a stable identity, platform name, public URL, accessible icon/logo, localized description, enabled state, placement flags and order. Shared URLs should not need duplicate editing for each placement; localized text and per-locale visibility can differ. Project-specific choices may select/override relevant entries. See [integrations](integrations.md).

## Public derivations

Catalogs, featured items, blog lists, filters, related material, search indexes and RSS should be derived from validated public content, not manually duplicated. Build-time generation and lightweight client-side filtering/search maintain static hosting. Article reading features include optional table of contents, syntax highlighting, copyable code, public attachments and related links. Validate public assets and never include private working files. Reuse semantic registry controls, constrained layouts and existing schema generation; do not expose arbitrary HTML/CSS/JS through CMS fields.
