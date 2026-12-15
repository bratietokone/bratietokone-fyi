# GitHub release snapshots

Implemented: public acquisition, deterministic storage, offline validation and per-project CMS settings. Four Page Builder blocks render the snapshots on project mini-sites. No automatic workflow or cross-repository token is configured.

## Manual synchronization

Run from the website checkout using the pinned Node version:

    npm run releases:sync -- owner/repository

The command only reads public GitHub REST Releases and release-assets endpoints. It never uses credentials, branches, commits, tags endpoints or repository files. It does not download assets. Review the resulting Git diff before proposing a PR. No changes means no rewrite. Normal CI validates the committed snapshot without contacting GitHub for release data.

Each repository has one lower-case owner/name identity and one file in src/config/releases/owner/name.json, shared across locale variants. A versioned, canonical JSON structure contains published release IDs, tags, titles, dates, prerelease flags, raw notes (untrusted plain text), validated release links, and uploaded asset IDs, names, sizes and validated download links. Sorting is by published date then release ID, not semantic-version interpretation or GitHub's mutable Latest designation. The default latest helper excludes prereleases; an explicit option includes them. Authors, uploaders, counters, target branches and fetch timestamps are not stored. Do not render raw notes as HTML.

Both endpoint lists are paginated; redirects and unexpected pagination URLs are rejected. Anonymous requests are subject to GitHub's unauthenticated rate limit, especially for repositories with long release histories. A failed, incomplete, invalid or rate-limited fetch does not replace existing data. The command writes a temporary file then renames it after validation. If a previously saved release or asset disappears, the normal command fails without changing the last-known-good file. Review the upstream correction or removal, then explicitly run:

    npm run releases:sync -- owner/repository --allow-removals

Only use this flag for deliberate reconciliation after inspecting upstream. No file is created for a previously unseen repository with zero published releases.

## Project settings in Tina

In each localized Projects document, open GitHub Releases. Enter a public repository as owner/name, not a URL. Repository identity is canonicalized case-insensitively when reading a snapshot or selecting sync targets. Both languages can point to the same snapshot with independent settings; no translation is required. All switches default to off.

- Enable release synchronization opts the project into future event-driven updates. Turning it off retains the stored snapshot and display choices. Manual sync remains available.
- Include prereleases permits a separate preview version and prerelease history entries. It never replaces the latest stable version with a prerelease.
- Show latest version, Show release history, Show release notes / changelog and Show release downloads are independent display switches.
- Asset filename suffixes optionally filters downloads with case-insensitive literal OR matching. For example, .rpm or -linux.tar.gz. An empty list includes all uploaded assets; no glob or regex syntax. The limit is 32 filters.

An enabled switch requires a valid repository; the editor validates repository and suffix syntax and the content schema enforces the full contract. Missing snapshots or empty matching assets produce empty data, not API requests or invented versions. Draft projects do not contribute synchronization targets. The pure selection helper deduplicates enabled repositories across supplied localized documents. Notes and assets are filtered from the view when disabled, without changing the stored snapshot. The presentation layer must honor the independent version/history switches. No acquisition is triggered by editing these settings.

## Page Builder

Add Latest release, Release downloads, Release changelog or Release history from Publishing to any project overview or nested page. Each uses its owning project's settings and the same validated local snapshot. All four blocks support title, subtitle, tagline, spacing and normal enabled controls. Latest, downloads and changelog show the latest stable and optionally latest preview separately. History lists all eligible versions by publication date. Downloads use only uploaded matching assets, and changelog renders untrusted notes as escaped plain text (no HTML, Markdown execution, or remote media). Dates are localized in UTC. Empty, disabled, or non-project blocks render nothing. No runtime network requests; asset links are normal explicit navigation to GitHub. No automatic blocks are injected.

## Offline verification

    npm run test:releases

Synthetic fetch responses and temporary directories test normalization, pagination, unsafe and malformed data, rate limit/network failures, stable and prerelease behavior, removal protection, deterministic unchanged output and offline validation of tracked snapshots. The existing CI gate invokes this command as part of tina:check.

The project-settings unit tests cover opt-in defaults, repository validation, shared snapshots, sync deduplication, separate stable/preview versions, visibility and literal suffix filters. The isolated CMS scenario edits/reopens the settings and verifies locale independence and the subsequent clean static build. The isolated CMS scenario also creates a release block and checks real rendered versions, filtered downloads, escaped notes, nested routes and locale isolation. Fixed visual workspaces replace live snapshots with an empty fixture. Initial release integration is complete with manual synchronization. Event-driven updates are deferred by the maintainer; no new workflows, scheduled polling or cross-repository credentials are needed.

Reference: https://docs.github.com/en/rest/releases/releases
