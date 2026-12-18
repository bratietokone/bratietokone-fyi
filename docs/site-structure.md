# Site structure and localization

Target structure, agreed 2026-12-14. Paths below describe the intended public routes, not the current build.

| English | Russian | Default locale route |
| --- | --- | --- |
| Home | Главная | / |
| Projects | Проекты | /projects/ |
| Blog | Блог | /blog/ |
| About | Об авторе | /about/ |
| Support | Поддержать автора | /support/ |

Russian equivalents have the /ru/ prefix. The logo links to the localized home. Keep the main navigation compact; the footer contains site navigation, social links and separately configurable support links. Services stays available as an existing capability but is hidden from the main public navigation; do not assume hidden navigation makes a route private.

## Localization

English has no prefix and remains default. Russian is currently disabled; enable only after the required localized pages and navigation are ready and approved. Editorial entries, menus and home page composition are independent per locale. A project, article, news entry, category or series may exist in only one edition. Use stable identities and optional translation keys; translations must not be required. No cross-locale content fallback or links to missing translations. Offer a valid locale-level destination when appropriate, clearly distinct from a page translation. Exclude absent, draft and disabled-locale content from route generation, feeds, indexes and related-content queries. Localize shared UI labels using the existing i18n architecture.

## Home

Editable Page Builder blocks: hero, featured projects, recent publications, topic/category navigation and optional support. Provide manual selection and collection-backed sources where appropriate, ordering, item limits, visibility and presets. Allow pinned editorial choices; do not require editing home to show new content. Hide empty dynamic sections or use a deliberate localized empty state. A standalone latest-video feed is unnecessary. The Features block offers collection sources for active blog categories or tags, preserves the configured limit, and hides when the selected topic source is empty. Editors can still use manual items to pin specific links. Exact copy and visual arrangement remain editable.

## Projects

Each project has a stable detail route such as /projects/example/ and optional nested pages such as /projects/example/documentation/install/. Preserve the parent site chrome and allow a project-local navigation menu. Overview, features, gallery, downloads, documentation, changelog, roadmap, related publications and support are optional content, not mandatory routes. A small project can start with one page and grow without changing its main URL. Use localized catalogs, not a hardcoded list of projects.

## Blog

The initial static feed is available at /blog/ and at the localized route when its locale is enabled. It lists active articles and news newest-first using their original publication dates and links to their existing detail routes. The existing managed /publications/ page, site menus and redirects are unchanged.

One chronological list of articles and news, with a video-presence filter rather than an independent video collection. Keep existing article/news detail URLs where practical. Categories, tags, series and related project links are navigational views. The Blog links to and advertises a static RSS feed at `/blog/rss.xml` (with the locale prefix where applicable). It lists active publications in the same order as the Blog and links to their internal detail pages. Local search filters the current locale and view by title, summary, category, tags and up to 8,000 characters of rendered Markdown text where available. It combines with publication type and video filters without a network request. Archives and drafts are excluded; the chronological list remains readable without JavaScript. Use stable routes and pagination or bounded lists as needed.

## Migration constraints

The present route guards deliberately reject nested ordinary page slugs; project subroutes must have a dedicated contract, not relaxed global validation. Reserve namespaces and validate normalized paths, collisions, parent ownership and draft visibility. The existing required /publications/ and /services/ contracts and tests remain until changed deliberately in a migration PR. The English header links to /blog/. The legacy /publications/ page remains directly accessible and editable, with no redirect or menu entry. Existing article and news URLs remain unchanged. Do not silently break existing links or change fixtures merely to make CI pass.
