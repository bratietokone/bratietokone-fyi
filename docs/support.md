# Author support

Implementation in progress. The shared document at `src/config/support/support.json` is exposed in local Tina as Author support. The platform list order is display order. Each platform has one stable ID, name, public HTTP(S) URL, optional local Media Manager image and global enable flag. Configure descriptions and footer/page/embedded visibility independently under English and Russian; all flags default to off. No implicit locale fallback, no payment widgets, and no external image loading. Invalid IDs, URLs or logo paths fail validation.

The footer uses the shared list across all three layouts. The Author support Page Builder block can use the embedded or Support-page selection. An empty selection renders nothing. The initial EN/RU Support pages are drafts until actual links and public copy are approved. Publish them and add localized navigation entries through Tina when ready.

Automated checks cover data validation, selection and fixed-fixture isolation, plus synthetic static rendering in the isolated editor build. The isolated browser round-trip exercises adding, editing, reordering, disabling and deleting platforms, independent EN/RU descriptions and visibility, save/reopen, real dev rendering and a subsequent clean static build. Its execution must be verified by CI. Project support controls reuse this registry; individual article controls remain follow-up work. No existing public content, real payment links or approved visual screenshots are changed.

See [integrations](integrations.md) and [roadmap](roadmap.md).

## Project support

In the localized project document, open Project support. Inherit (the default) uses the normal block placement rules. Selected uses an explicit list of stable platform IDs from Author support, with global registry order; it can display a project-specific profile whose global placement flags are all off. Set the profile's locale presentation and global Enabled flag. Disabled hides all Author support Page Builder blocks on that mini-site. Every child inherits the owning project's settings. The global footer and Support page remain independent. Blocks are placed explicitly through Page Builder; no automatic duplicate section is added. Unknown or removed IDs and globally disabled or untranslated profiles are ignored; an empty selection renders nothing. IDs are references rather than duplicate URLs. A profile can be dedicated to one project by keeping its global placement flags off and selecting it only there. No cross-locale fallback or external scripts.
