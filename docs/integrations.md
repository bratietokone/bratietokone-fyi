# Integration requirements

Planning baseline: 2026-12-14. No integration credentials, account identifiers or new workflows are introduced by this document.

## GitHub Releases

Editorial project data (description, features, screenshots, status, documentation, roadmap and related publications) is controlled through Tina. Automatic project version information comes only from published GitHub Releases: version/tag, release date, release notes, history and release assets. Ordinary commits, PRs, branch changes or README edits must not update this information. No automatic blog news.

Provide per-project configuration: repository, synchronization enablement, inclusion of prereleases, display toggles for version/history/notes/downloads and optional asset filtering. Stable and prerelease channels are clearly distinguished; draft releases are never exposed. The source of truth is GitHub release metadata rather than branch tags alone. Locale variants of the same upstream repository reuse one technical snapshot, with localized presentation around it.

Separate acquisition, normalization, validation, storage and rendering. Store a validated last-known-good snapshot for static builds; no GitHub API calls from visitors. Handle pagination, rate limits, timeouts, missing assets and malformed/untrusted release notes. Do not render unsafe HTML or execute any downloaded code. Only allow safe public release/download links; no credentials in snapshots. Missing or unavailable upstream data must not replace good data with an empty result. Retry or manual correction must not create spurious releases. Provide manual resynchronization for corrected or withdrawn releases; reconcile removal deliberately. Only changed release data should propose a content update; no unnecessary validation runs on unchanged snapshots.

Initial manual synchronization, versioned per-repository snapshots and per-project CMS settings are implemented; see [release snapshots](releases.md). Page Builder release blocks are implemented as well. Manual synchronization is sufficient for the initial version (decision 2026-12-15); automatic release-event dispatch is deferred. No scheduled polling is enabled. Prefer a least-privilege read-only acquisition step and reviewed changes through the normal protected PR/CI workflow. Do not bypass the existing full validation or publish from a project repository directly. Any cross-repository secret configuration requires explicit approval.

## YouTube

The author manually adds a YouTube URL to an article after a video is available, or includes it when writing about a prior video/stream. Support regular videos and recordings of streams through the same video model. No channel-wide automatic import and no separate video collection. Support a primary video, multiple inline videos, optional timestamp, title, language, description and custom thumbnail. Validate and normalize supported YouTube URL forms to a safe video identifier; do not accept arbitrary iframe code. Reuse the project-owned Page Builder video contract where appropriate.

Implemented foundation: the optional Primary video group on Articles and News and the existing Page Builder Video block share a single YouTube renderer. The latter preserves Vimeo and self-hosted handling when YouTube is not selected. No parallel widget or collection. YouTube accepts bare 11-character IDs for legacy blocks, HTTPS watch, youtu.be, live, Shorts and embed URLs, with optional t/start query parameters (seconds or h/m/s) and an explicit whole-second override. Unknown query parameters are discarded; arbitrary hosts, credentials, fragments and ambiguous timestamps are rejected. Only one source is allowed in a YouTube block. Optional title, description, language and local raster poster under /images/ are editor-managed. Empty primary URL renders nothing.

Load the privacy-enhanced youtube-nocookie.com iframe only after explicit visitor action, with autoplay disabled. Before activation use local artwork or a local placeholder, never a remote thumbnail. Accessible button and external YouTube link remain separate; the fallback works without JavaScript and remains available if embedding is disabled by the video owner. No API credentials, metadata fetching or visitor-time API calls. Loading or following the link connects to YouTube; do not claim anonymity after activation. Tests intercept player navigation locally rather than contacting YouTube. Inline videos use an explicit ordinary Markdown link, for example:

```md
[YouTube: Demonstration](https://youtu.be/ExampleID05?t=12)
```

Create a separate paragraph with only that link in the Tina visual editor (link text starts with the literal `YouTube: ` prefix, followed by the desired title). Multiple such paragraphs work in both article and news bodies. Each link supplies a title and optional URL timestamp. Ordinary links, mixed-text paragraphs, quoted examples, code and invalid video references remain unchanged. The shared player component provides the inert local template, and a client enhancement replaces only matching paragraphs using the same URL normalization and click-to-load behavior. No JavaScript means the original links remain readable and usable. For custom artwork, language and descriptions use Primary video or the Page Builder Video block; inline links intentionally keep the plain Markdown contract. Dedicated rich-text embeds would require additional MDX/shortcode support and are not introduced. The future discovery filter must account for inline markers as well as primary/block videos; the existing pure primary/block presence helper is not yet a complete publication filter.

## Author support and social links

External links only; no embedded payment scripts, widgets or local payment processing. The editor manages arbitrary platforms, URLs, brand icons/local assets, localized descriptions, enabled/placement flags and order. Footer support icons are distinct from social links; the Support page describes enabled ways to help. Reuse the same platform data in optional article/project/Page Builder blocks. Hide disabled/empty placements. Use accessible names, validated HTTP(S) links (prefer HTTPS), safe external-link handling and reviewed brand-asset licensing. Non-monetary support can include feedback, sharing or contributing.

Concrete platforms, profile URLs, public contact information and logos are intentionally undecided. Do not publish fake or placeholder payment links.
