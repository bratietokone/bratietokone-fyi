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

## Languages

Write and publish each language independently. Russian is the YouTube language; a translated article may omit a video, include the Russian video with a language label, or link a different video. Link only genuine translations. Do not generate content placeholders solely to fill another language.

## Content vs operational verification

Use [testing](testing.md) and [AGENTS](../AGENTS.md). Routine editorial changes should not require refreshing fixed visual references. Current live deployment and VPS setup require independent verification; a green PR is not evidence that content is live.
