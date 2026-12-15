# Target content model

Agreed direction, 2026-12-14; field names and storage details are design work, not an implemented schema. Start from the existing collections and registry. Tina edits the same files that Astro validates and publishes.

## Projects

Localized project metadata: stable identity, slug, optional translation key, title, summary, logo/cover, technology stack, supported platforms, status, featured flag, external links, SEO and publication state. Possible project status labels include experiment, development, beta, stable and archived; final vocabulary is configurable.

Each project owns a Page Builder overview and optional nested Page Builder pages with stable relative paths, labels, ordering, navigation visibility, SEO and draft state. Validate parent/project ownership, reserved paths, normalized path uniqueness and localized published references. Support project-specific accents and optional support overrides without duplicating templates. New projects and pages should be creatable in Tina, without code edits. Preserve the existing project collection and listing adapter where possible.

## Publications

Keep Articles and News. Articles are standalone long-form Markdown/MDX content, optionally with a primary video and additional inline videos. News is short announcements or updates; a software release does not automatically create a news item. No Videos collection is required. Video blocks also work on Page Builder pages and project pages. See [integrations](integrations.md).

Shared editorial metadata: stable slug/identity, optional translation key, title, summary, cover, creation date (optional, not displayed), first publication date, last substantial update (optional), SEO, featured state, taxonomy and zero or more related projects. Use a single authoritative relationship and derive reverse links; validate locale and publication visibility. A publication may be useful without any related project.

Editorial states: draft (not publicly generated), published, archived (old URL remains available; excluded from ordinary active listings). Archived items remain eligible for sitemap/indexing and explicit links, but are excluded from active lists, featured content, RSS and automatic related items. Search may offer explicit archive inclusion. The shared editorialState is compatible with legacy draft booleans (a true legacy draft overrides other states). Public materials need a publication date; drafts may be undated. Scheduled publishing is deferred. See [editorial workflow](editorial-workflow.md).

## Taxonomy and series

Categories and tags are editor-managed and localized, not hardcoded topic lists. Categories describe broad topics; tags are specific technologies/subjects. Series can mix articles and news (including articles with videos), with editor-defined ordering independent of publication date. Give series a localized description and listing route. Use stable references and handle rename/removal without stale links or accidental cross-locale fallback. Exact cardinality, slug policy and route names should be reviewed before implementation.

## Shared support

One authoritative platform registry drives footer icons, Support page and optional blocks on articles, project pages and other applicable pages. Entries have a stable identity, platform name, public URL, accessible icon/logo, localized description, enabled state, placement flags and order. Shared URLs should not need duplicate editing for each placement; localized text and per-locale visibility can differ. Project-specific choices may select/override relevant entries. See [integrations](integrations.md).

## Public derivations

Catalogs, featured items, blog lists, filters, related material, search indexes and RSS should be derived from validated public content, not manually duplicated. Build-time generation and lightweight client-side filtering/search maintain static hosting. Article reading features include optional table of contents, syntax highlighting, copyable code, public attachments and related links. Validate public assets and never include private working files. Reuse semantic registry controls, constrained layouts and existing schema generation; do not expose arbitrary HTML/CSS/JS through CMS fields.
