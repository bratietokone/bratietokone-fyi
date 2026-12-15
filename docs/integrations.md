# Integration requirements

Planning baseline: 2026-12-14. No integration credentials, account identifiers or new workflows are introduced by this document.

## GitHub Releases

Editorial project data (description, features, screenshots, status, documentation, roadmap and related publications) is controlled through Tina. Automatic project version information comes only from published GitHub Releases: version/tag, release date, release notes, history and release assets. Ordinary commits, PRs, branch changes or README edits must not update this information. No automatic blog news.

Provide per-project configuration: repository, synchronization enablement, inclusion of prereleases, display toggles for version/history/notes/downloads and optional asset filtering. Stable and prerelease channels are clearly distinguished; draft releases are never exposed. The source of truth is GitHub release metadata rather than branch tags alone. Locale variants of the same upstream repository reuse one technical snapshot, with localized presentation around it.

Separate acquisition, normalization, validation, storage and rendering. Store a validated last-known-good snapshot for static builds; no GitHub API calls from visitors. Handle pagination, rate limits, timeouts, missing assets and malformed/untrusted release notes. Do not render unsafe HTML or execute any downloaded code. Only allow safe public release/download links; no credentials in snapshots. Missing or unavailable upstream data must not replace good data with an empty result. Retry or manual correction must not create spurious releases. Provide manual resynchronization for corrected or withdrawn releases; reconcile removal deliberately. Only changed release data should propose a content update; no unnecessary validation runs on unchanged snapshots.

Initial manual synchronization, versioned per-repository snapshots and per-project CMS settings are implemented; see [release snapshots](releases.md). Page Builder release blocks are implemented as well. Manual synchronization is sufficient for the initial version (decision 2026-12-15); automatic release-event dispatch is deferred. No scheduled polling is enabled. Prefer a least-privilege read-only acquisition step and reviewed changes through the normal protected PR/CI workflow. Do not bypass the existing full validation or publish from a project repository directly. Any cross-repository secret configuration requires explicit approval.

## YouTube

The author manually adds a YouTube URL to an article after a video is available, or includes it when writing about a prior video/stream. Support regular videos and recordings of streams through the same video model. No channel-wide automatic import and no separate video collection. Support a primary video, multiple inline videos, optional timestamp, title, language, description and custom thumbnail. Validate and normalize supported YouTube URL forms to a safe video identifier; do not accept arbitrary iframe code. Reuse the project-owned Page Builder video contract where appropriate.

Load external player only after explicit visitor action; no autoplay. Before activation use local artwork or a deliberate local placeholder (not a third-party thumbnail request). Provide accessible controls and an external YouTube link as fallback. No visitor-time YouTube API calls; video unavailability must not prevent reading. Optional metadata retrieval can be considered separately; not required for initial scope. Clearly identify external content and do not claim click-to-load makes the player fully anonymous after activation.

## Author support and social links

External links only; no embedded payment scripts, widgets or local payment processing. The editor manages arbitrary platforms, URLs, brand icons/local assets, localized descriptions, enabled/placement flags and order. Footer support icons are distinct from social links; the Support page describes enabled ways to help. Reuse the same platform data in optional article/project/Page Builder blocks. Hide disabled/empty placements. Use accessible names, validated HTTP(S) links (prefer HTTPS), safe external-link handling and reviewed brand-asset licensing. Non-monetary support can include feedback, sharing or contributing.

Concrete platforms, profile URLs, public contact information and logos are intentionally undecided. Do not publish fake or placeholder payment links.
