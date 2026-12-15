# Editorial workflow

Planning baseline: 2026-12-14.

## Articles and video

There is no mandatory order. An article may be written first, a video script developed alongside or from it locally, then a published YouTube URL added to the existing article. Alternatively a video or stream can be published first and a structured article prepared afterwards. Either format may exist independently. Adding video must not change an article URL or require a duplicate publication.

An article is a reader-facing resource, not a production script. It may contain more detailed explanation, commands, results, references and screenshots than a video. Private scripts may include spoken wording, screen-recording instructions and editing notes. Keep scripts, research notes, raw recordings and internal production files outside the public repository, including Git history. Local tools such as a private notes workspace may be used. Draft status only controls website visibility; committed drafts in a public repository are public.

## Editing and publishing

1. Prepare content locally in the appropriate language and collection.
2. Use TinaCMS for editorial fields, Page Builder, taxonomy, project links, video links and preview.
3. Review sources, permissions, screenshots, links, claims, accessibility and privacy. Use trusted Markdown/MDX; no unreviewed external scripts.
4. Commit public-ready material only, validate the exact revision and follow normal PR/CI approval.
5. Publish through the approved static deployment path. Add/update the YouTube link when available; the opposite workflow is equally valid.
6. Retain the original publication date and set a last-substantial-update date when warranted. Archive obsolete content without unnecessarily breaking old links.

A new release snapshot does not imply a blog post; author decides whether to write an announcement. No mandatory publication cadence or complex editorial roles. Scheduled publishing remains a proposed capability requiring an actual build trigger. Comments, public accounts and visitor counters are out of initial scope.

## Editorial states and dates

Articles and news share Draft, Published and Archived. Drafts have no generated route and do not enter any public listing. Published material is active. Archived material retains its direct route, canonical metadata and sitemap eligibility, with a localized archive notice, but is absent from ordinary listings, featured blocks and automatic related items. Future RSS excludes archives; search may offer an explicit archive option. Explicit editorial links to old material can remain valid. Archiving and restoring are manual.

Tina exposes Editorial status, Created at, Published at, Updated at and Featured for both collections. Existing documents without editorialState retain legacy draft behavior. The old Draft checkbox is a safety lock: when checked, a document remains hidden regardless of the new status. Clear it when moving an old draft to Published or Archived. No existing files are migrated automatically.

A draft may omit all dates. Public materials require Published at; Created at is optional and private to the editor interface (not secret in Git). Updated at is optional and visible only when set. Creation cannot follow publication, and a substantial-update date cannot precede publication. Dates are not automatically rewritten on saves or state transitions. No scheduled publication: future dates do not defer visibility. Use Draft until ready. Build validation enforces these rules; save is not a production publish.

Use Markdown as the main article content, with optional Page Builder blocks below it. News also accepts an optional Markdown body and supplemental blocks while retaining the existing short summary and target. Reuse the shared Widget Registry for callouts, support, galleries and other suitable sections; project-specific release widgets still need an owning project. Existing publications without blocks retain their layout.

Articles have an optional Show table of contents switch (off by default); the generated outline uses the exact rendered H2–H4 heading IDs, with no duplicate slug generation and no client script required. Markdown tables, quotations and fenced code use Astro's existing Markdown pipeline. Code blocks in the publication body keep Astro's built-in syntax highlighting and offer a localized Copy code button when the Clipboard API is available. The button copies only code text and reports success or failure; unsupported browsers retain selectable code. No new runtime dependency or external service is needed. Supplemental blocks are outside the prose and outline.

Public file attachments require a separately validated public-asset contract. Inline/primary video, attachment editing, taxonomy and relationships follow in separate slices.

## Languages

Write and publish each language independently. Russian is the YouTube language; a translated article may omit a video, include the Russian video with a language label, or link a different video. Link only genuine translations. Do not generate content placeholders solely to fill another language.

## Content vs operational verification

Use [testing](testing.md) and [AGENTS](../AGENTS.md). Routine editorial changes should not require refreshing fixed visual references. Current live deployment and VPS setup require independent verification; a green PR is not evidence that content is live.
