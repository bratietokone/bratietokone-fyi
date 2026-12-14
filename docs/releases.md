# GitHub release snapshots

First slice: public acquisition, deterministic storage and offline validation. No release is displayed on the site yet and no automatic workflow or cross-repository token is configured.

## Manual synchronization

Run from the website checkout using the pinned Node version:

    npm run releases:sync -- owner/repository

The command only reads public GitHub REST Releases and release-assets endpoints. It never uses credentials, branches, commits, tags endpoints or repository files. It does not download assets. Review the resulting Git diff before proposing a PR. No changes means no rewrite. Normal CI validates the committed snapshot without contacting GitHub for release data.

Each repository has one lower-case owner/name identity and one file in src/config/releases/owner/name.json, shared across locale variants. A versioned, canonical JSON structure contains published release IDs, tags, titles, dates, prerelease flags, raw notes (untrusted plain text), validated release links, and uploaded asset IDs, names, sizes and validated download links. Sorting is by published date then release ID, not semantic-version interpretation or GitHub's mutable Latest designation. The default latest helper excludes prereleases; an explicit option includes them. Authors, uploaders, counters, target branches and fetch timestamps are not stored. Do not render raw notes as HTML.

Both endpoint lists are paginated; redirects and unexpected pagination URLs are rejected. Anonymous requests are subject to GitHub's unauthenticated rate limit, especially for repositories with long release histories. A failed, incomplete, invalid or rate-limited fetch does not replace existing data. The command writes a temporary file then renames it after validation. If a previously saved release or asset disappears, the normal command fails without changing the last-known-good file. Review the upstream correction or removal, then explicitly run:

    npm run releases:sync -- owner/repository --allow-removals

Only use this flag for deliberate reconciliation after inspecting upstream. No file is created for a previously unseen repository with zero published releases.

## Offline verification

    npm run test:releases

Synthetic fetch responses and temporary directories test normalization, pagination, unsafe and malformed data, rate limit/network failures, stable and prerelease behavior, removal protection, deterministic unchanged output and offline validation of tracked snapshots. The existing CI gate invokes this command as part of tina:check.

Next slices: project-specific repository/visibility/asset filtering in Tina, static rendering of snapshots, and event-driven synchronization with protected PR updates. Do not introduce a scheduled poll or cross-repository write credentials until the event/permission design is agreed.

Reference: https://docs.github.com/en/rest/releases/releases
