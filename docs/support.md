# Author support

Implementation in progress. The shared document at `src/config/support/support.json` is exposed in local Tina as Author support. The platform list order is display order. Each platform has one stable ID, name, public HTTP(S) URL, optional local Media Manager image and global enable flag. Configure descriptions and footer/page/embedded visibility independently under English and Russian; all flags default to off. No implicit locale fallback, no payment widgets, and no external image loading. Invalid IDs, URLs or logo paths fail validation.

The footer uses the shared list across all three layouts. The Author support Page Builder block can use the embedded or Support-page selection. An empty selection renders nothing. The initial EN/RU Support pages are drafts until actual links and public copy are approved. Publish them and add localized navigation entries through Tina when ready.

Automated checks cover data validation, selection and fixed-fixture isolation, plus synthetic static rendering in the isolated editor build. The isolated browser round-trip exercises adding, editing, reordering, disabling and deleting platforms, independent EN/RU descriptions and visibility, save/reopen, real dev rendering and a subsequent clean static build. Its execution must be verified by CI. Individual article support controls and project detail integration remain follow-up work. No existing public content, real payment links or approved visual screenshots are changed.

See [integrations](integrations.md) and [roadmap](roadmap.md).
