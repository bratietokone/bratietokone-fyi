# Product vision

Planning baseline: 2026-12-14. This document records the agreed direction, not implemented functionality. Current technical behavior is documented in [architecture](architecture.md); implementation is tracked in [roadmap](roadmap.md).

## Purpose

bratietokone is an independent, author-led technology blog and home for original software projects. It combines hands-on development, research, experiments, technical writing and a Russian-language YouTube channel. The website is a useful resource in its own right, not a corporate landing page, CV or mirror of a video channel.

- Website: project mini-sites, articles, news, supplementary material and voluntary support.
- YouTube: Russian-language videos and streams, demonstrations, commentary and practical experience.
- GitHub: source code, issue tracking and software releases where applicable.
- Support platforms: optional external ways to support the author's work.

Themes include software engineering, applied AI and LLMs, Linux and open source, infrastructure and homelab, game development, and technology experiments. These are starting topics, not a fixed taxonomy.

Use an accessible first-person voice, real results and limitations rather than marketing claims. Keep the public identity under the brand; do not disclose unnecessary personal information. Preserve the existing Helsinki footer attribution. Exact About copy, slogan, public contact details, account links and platform choices remain subject to editorial approval.

English remains the default website language. Russian content uses /ru/; neither edition is obliged to mirror the other. See [site structure](site-structure.md).

Support is voluntary and unobtrusive. No paid services, account registration, comments, visitor counters or monetization infrastructure are required for the initial scope. Preserve the existing service capability without putting it in the main navigation.

## Engineering commitments

Retain Astro, static output, TinaCMS, Markdown/MDX, project-owned contracts and the replaceable AstroWind adapter. Extend the existing architecture rather than rebuild it. Keep the editor local, public and private material separate, integrations isolated, and all required validation in place. See [AGENTS](../AGENTS.md), [security](../SECURITY.md) and [testing](testing.md).
