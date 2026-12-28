# bratietokone.fyi

Source code of [bratietokone.fyi](https://bratietokone.fyi/), an independently maintained website built with Astro and TinaCMS. The site is designed to publish software projects and technical material in English and Russian; its content and presentation will evolve separately from the technical foundation.

## Architecture

- Astro 7 + TypeScript
- AstroWind widgets behind a project-owned Widget Registry and adapter layer
- Tailwind CSS 4
- Markdown / MDX content
- Astro Content Collections
- TinaCMS for local visual content editing
- English and Russian directory structure from day one
- English is the current default locale and has no URL prefix
- Russian is present in the repository but disabled until it is ready
- Static production output

AstroWind is used under the MIT License. See `THIRD_PARTY_NOTICES.md`.

The important boundary is:

```text
Markdown / Tina
      ↓
bratietokone Widget Registry
      ↓
project adapters
      ↓
pinned AstroWind source snapshot
```

The content contract is independent of AstroWind's internal component API. An upstream migration should adapt the presentation layer without unnecessarily changing editorial Markdown; compatibility must be verified, not assumed.

See the [architecture and maintenance baseline](docs/architecture.md) for module responsibilities, current versions, implemented checks and remaining limitations.

## Requirements

Use the Node.js version pinned in `.nvmrc` (currently **22.23.4**). The declared minimum is 22.23.4; newer runtime versions are not part of the verified reference environment. npm and Git are required; Bash and tar are used by the local launcher and isolated checks.

If you use `nvm`:

```bash
nvm install
nvm use
```

## Install

```bash
npm ci
```

AstroWind itself is not installed as an application dependency. The project pins a specific upstream commit in:

```text
src/config/astrowind-upstream.json
```

On the first `dev`, `check`, `build` or Tina validation, the required upstream source is downloaded into the generated, git-ignored directory:

```text
vendor/astrowind/
```

The snapshot is reused while its pin remains current.

Manual refresh:

```bash
npm run sync:astrowind
```

Do not edit `vendor/astrowind/`; it is disposable upstream source.

## Fast local launch

A single launcher handles Node.js selection, incremental dependency installation and startup:

```bash
npm run local             # Astro + TinaCMS
npm run local -- astro    # Astro only, without TinaCMS
npm run local -- update   # Fast-forward origin/main, then start Astro + TinaCMS
npm run local -- check    # Tina, AstroWind coverage, and production build
```

The launcher reads `.nvmrc` (using nvm when installed) and reuses `node_modules/` unless dependencies are missing or package metadata has changed. Its incremental installation uses `npm install`, not the clean, lockfile-based `npm ci` used by CI. Review unexpected lockfile changes and do not commit them as incidental content edits. The existing AstroWind pin check also reuses `vendor/astrowind/` without downloading again.

The update mode runs only from the `main` branch, refuses to run if tracked files have local edits, and updates with `git merge --ff-only --no-overwrite-ignore`. It **never** resets, stashes, or deletes local content. Commit or stash your edits before updating. If Git cannot safely apply an update (including a collision with an untracked or ignored file), it stops.

For ordinary work, use `npm run local` without updating or clearing caches. Tina generates its local schema lock under `tina/`; it is not an editorial change and is ignored. The npm dependency lockfile remains tracked. See the [local TinaCMS guide](docs/tina-local.md) for a first edit, updates and recovery. The commands below remain available directly for advanced use.

## Development

Start Astro together with the local TinaCMS editor:

```bash
npm run dev
```

Astro: `http://localhost:4321/`  
TinaCMS: `http://localhost:4321/admin/`

Astro without TinaCMS:

```bash
npm run dev:astro
```

## Validate

For a focused local check (stage new files before the tracked-tree check):

```bash
node scripts/check-public-tree.mjs
bash -n scripts/local-dev.sh
npm run test:cms:workspace
npm run test:visual:workspace
npm run test:routes
npm run test:audit
npm run test:public-output
npm run test:local-update
npm run audit:dependencies
npm ci --no-audit --no-fund
npm run tina:check
npm run astrowind:check
npm run build
```

`npm run build` already includes `astro check`; use `npm run check` alone when only type checking is needed. The launcher `local -- check` runs only Tina, widget inventory and build checks; it is not the full required CI. For full browser coverage, install the pinned Chromium browser, run `npm run test:e2e:built` on the fresh build, then `npm run test:cms:editor -- --visual` against a committed revision. The latter exports committed HEAD, not working-tree edits. CI runs all these test groups and additionally runs `npm run prepare:public` on the real static output before browser checks and any publication. Run that command after the build to reproduce the CI boundary locally; it removes the generated root admin from `dist/`. See [testing](docs/testing.md) for coverage and reference setup.

`astrowind:check` verifies that every widget in the pinned upstream AstroWind snapshot is accounted for by our Widget Registry or a global adapter. A new upstream widget therefore cannot silently disappear from the local editing experience.

## Browser regression tests

The Playwright suite tests the public static build on a loopback-only
server. It does not start TinaCMS or contact the live website.

```bash
npm ci
npm run test:e2e:install  # install the pinned Playwright Chromium browser
npm run test:e2e          # build and run browser checks
```

On a supported Linux CI image, use the local Playwright CLI with
`npx --no-install playwright install --with-deps chromium` to install browser
system dependencies as well. Other Linux distributions may require additional
browser libraries.

Use `npm run test:e2e:built` only after a successful fresh build. The test
server copies the build to an isolated temporary directory, excludes the root
admin directory, rejects non-regular entries, and leaves the original build
and content unchanged. The live suite discovers generated HTML routes,
requires the dedicated pages for every enabled locale, and checks each
route's response, metadata, theme, local links and responsive layout at
340, 390, 768 and 1440 px. It does not require the original menu, logo,
page titles or theme mode. Port 41731 must be free; the suite never reuses a
running server. Reports are ignored by Git. The required CI job runs these
checks after the existing quality checks.

The original 39 detailed browser scenarios remain required, unchanged,
against the fixed reference build (navigation, keyboard menu, theme
persistence, logo variants, links and layout). The combined isolated editor
and reference command is `npm run test:cms:editor -- --visual`.

The required visual suite builds fixed reference content in a disposable
workspace, independent of actual editorial changes. It compares 22 approved
PNG snapshots (five routes, both themes, desktop/mobile and expanded menus).
CI reuses the isolated CMS installation rather than performing another npm ci.

```bash
npm run test:visual          # isolated reference build and strict comparison
npm run test:visual:refresh  # isolated candidates + repeatability + manifest
npm run test:visual:public   # optional snapshots of the real, freshly built dist
```

The first two commands use committed HEAD and an independent installation
when run standalone. Fixture outputs are in `test-results/visual-fixture/`;
optional public screenshots are in `test-results/visual-public/`.
Generate replacement candidates in the Ubuntu 24.04 reference configuration
with pinned Chromium and explicitly review changes before committing approved
PNGs and manifest. Routine editorial edits do not change the fixed reference
dataset. The real public functional checks remain required.

See [testing architecture](docs/testing.md) for implemented coverage and
the staged regression strategy.

## Isolated CMS checks

```bash
npm run test:cms:workspace  # fast workspace lifecycle tests (Node, Git, tar)
npm run test:cms:isolated   # independent npm ci, local Tina check, Astro build
npm run test:cms:editor     # same build checks plus local browser editor round-trip
```

These Linux-oriented checks export the committed HEAD into an independent
temporary directory outside the checkout; uncommitted changes and ignored files
are not copied. The temporary Git repository has no remotes or original
history. The runner uses a restricted environment, independent HOME, cache
and generated files, installs a synthetic page, and verifies that the local
CMS admin and page build successfully. It removes its temporary directory on
normal completion or handled failure. A forced process kill can leave a
temporary directory for manual cleanup. No production service is contacted.

The isolated build needs network access to the public npm registry and pinned
AstroWind snapshot; it is not an OS security sandbox. Run only trusted source.
Commit the changes to be tested before using the isolated build command.
Install Chromium first with npm run test:e2e:install. The editor check
uses the pinned browser executable with its own disposable browser context,
runs Tina and Astro locally (ports 4401, 9401 and 4329), rejects occupied
ports, and restricts browser HTTP and WebSocket requests to these test
origins. It opens the synthetic English page, edits and saves title and
description, checks the GraphQL mutation, reloads the document and verifies
the Markdown and fresh static build. A single worker owns mutations.
On failure the server processes and workspace are cleaned up. The full
CMS check runs in the required validate job with its own clean installation,
separate from the real-site installation. Subsequent fixed functional and
visual checks reuse that isolated installation. A separate synthetic Page Builder document exercises
block insertion, editing, drag reordering, disabling and deletion, icon library
search/selection and saved rendering. A third synthetic document checks the
Hero text and centered presets, page spacing inheritance and a block override,
including persistence and fresh static rendering. A fourth synthetic document
exercises icon pagination, direct page entry, search and library switching,
keyboard dismissal, selection, manual entry and clearing. The editor workspace
also uses a synthetic English settings document and a fifth page for global
Header/Footer visibility, style, text and per-page overrides. The original
settings are never replaced in the active checkout. A separate synthetic theme
JSON supports testing CMS theme modes, visitor overrides, accent presets,
custom colors and rendered metadata. Logo coverage uses Tina's Media Manager,
existing local assets, fallback precedence, per-section heights and a forced
footer theme. The editor workspace also activates Russian only in the exported
config, installs synthetic managed pages and settings, and exercises creation,
draft publication, language navigation and independent localized settings.
The isolated CMS starts from fixed editorial data before enabling the
Russian fixture; real published languages and records are not modified.
Collection coverage creates and
publishes synthetic projects, services, articles and news through Tina, checks
localized widget sources, drafts, filters, limits and manual source switching.
Publication detail checks also use independent preinstalled records so a failed
editor scenario cannot create a cascading missing-publication failure. Actual
editor-created publication links and fresh build output are still checked.

## Content model

Astro exposes six logical collections:

- `settings`
- `pages`
- `projects`
- `services`
- `articles`
- `news`

Editorial collections contain locale directories:

```text
src/content/<collection>/en/
src/content/<collection>/ru/
```

Long-form and page content stays in `.md` / `.mdx`. Page composition is stored in Markdown frontmatter; Tina edits those same files rather than a separate database.

Global localized site settings live in:

```text
src/content/settings/en.json
src/content/settings/ru.json
```

Global visual theme controls live in:

```text
src/config/theme/theme.json
```

Both are editable through TinaCMS.

## Widget Registry

`src/widgets/registry.ts` is the single UI contract for Page Builder widgets. It describes semantic controls such as presets, columns, images, icons, actions and data sources.

The registry generates both:

- Astro/Zod page-block validation through `src/widgets/schema.ts`;
- Tina Page Builder templates through `tina/widget-templates.ts`.

Do not maintain a second hand-written block schema.

The renderer in `src/components/widgets/WidgetRenderer.astro` translates our stable content model to the currently pinned AstroWind components.

Current registry coverage includes the AstroWind widget families for:

- Hero / Hero2 / HeroText
- Social proof
- Quick start
- Countdown
- Features / Features2 / Features3
- Feature tabs
- Bento
- Content
- Steps / Steps2
- Timeline
- Gallery
- Projects
- Video
- Integrations
- Note / callout
- Stats
- Brands
- Testimonials
- Quote
- Team
- Pricing
- Comparison
- FAQ
- Call to action
- Contact
- Newsletter
- Sticky CTA
- latest/highlighted publication presentation via our own articles/news adapter

AstroWind's system-level `Header`, `Footer` and `Announcement` are accounted for through global site adapters because our i18n, navigation and site settings remain authoritative.

### Presets instead of duplicated blocks

A semantic block can expose several AstroWind presentations without changing its content type. For example:

```yaml
- _template: features
  preset: cards
  columns: 3
  title: AI skills & engineering stack
  featureItems:
    - title: LLM tooling
      description: ...
```

Changing `preset` can switch the AstroWind presentation while the content remains the same.

### Data sources

Where useful, widgets may use manual items or project collections such as services, projects, articles and news. Presentation and source data are intentionally separate concerns.

Published articles and news have locale-aware detail routes
(`/articles/<slug>/`, `/news/<slug>/`, and enabled locale prefixes).
Drafts are not routed. Required managed pages (home, services, projects and
publications) must exist and be published for each enabled locale; a draft
required page fails the build rather than exposing it. Ordinary Page Builder
pages use a single slug per locale. Reserved route names (including locale
prefixes, admin, article/news namespaces and generated asset paths), nested
ordinary page slugs and duplicate routes fail with an explicit diagnostic.
Articles render Markdown/MDX, dates, author, optional
cover, tags and existing SEO fields. News renders its short description,
optional image and a related target when valid. Internal references use
the current locale's published slug or unique translation key; projects
link to a configured HTTP(S) website/GitHub URL or the Projects section,
services link to Services, articles link to their detail page, and external
targets require HTTP(S). Invalid or draft references show no target link.
No cross-locale fallback is performed.

## Theme settings

Tina exposes a global `Theme settings` document. Accent palettes currently include:

- Blue
- Green
- Orange
- Purple
- Fedora-like
- Ubuntu-like
- Custom

Custom mode accepts primary, secondary and accent CSS colour values. The resulting tokens are applied globally to AstroWind widgets and project UI rather than duplicated per block.

## Site settings

Localized `Site settings` control:

- site name, description and optional logo;
- optional global Announcement bar;
- navigation and external/new-tab behavior;
- Header enabled state, navigation position, sticky mode, width, Solid/Glass/Overlay style and logo size;
- optional Header CTA and language switcher;
- social/contact data;
- Footer enabled state, layout, `inherit` / light / dark theme and section visibility;
- Footer secondary links, headings and bottom text.

Page Builder documents additionally have independent Header/Footer overrides:

- `inherit`
- `show`
- `hide`

## AstroWind upstream updates

`.github/workflows/astrowind-sync.yml` checks AstroWind upstream only when manually started from `main`.

When upstream `main` changes, the workflow validates the update in a read-only job and opens a separate pin-update pull request only if validation passes. The write-capable job does not install dependencies or execute downloaded upstream code. The required CI check must also pass before merging; if GitHub does not start PR CI automatically for a bot-created branch, inspect the available approval or rerun mechanisms and ensure the required check is attached to the exact PR revision before merging. A manual dispatch does not by itself prove the required PR check was satisfied.

Validation checks:

1. Tina schema generation;
2. complete upstream widget coverage;
3. Astro type checking;
4. static production build.

If AstroWind adds a new widget or introduces an incompatible change, the update PR should fail visibly rather than silently changing the production site.

Our Markdown schema, collections, i18n, URLs and Tina data remain project-owned across upstream updates.

## Locales

Locale behavior lives in `src/i18n/config.ts`.

Current configuration:

```text
en: enabled, default, no prefix
ru: disabled, prefix /ru/
```

The Header language switcher appears only when at least two locales are enabled.

## Important conventions for agents

Read `AGENTS.md` before changing the project.

## Deployment

Production is a static Astro build served by Nginx. TinaCMS remains local and its admin output is excluded from publication.

Deployment is restricted to `main`, uses the `production` environment and is opt-in via the repository variable `PRODUCTION_DEPLOY_ENABLED=true`. Actual repository environment settings, opt-in state, server configuration and credentials are not established by this source tree. The recent verified PR validation skipped deployment; the live VPS and publication path have not been verified by that CI.

The read-only CI `validate` job runs the complete test suite against the site and isolated reference fixtures. Only a successful enabled `main` run uploads the sanitized public build for deployment. A separate runner retrieves that exact artifact, verifies it is still the current `main` revision and uses production credentials only for SSH/rsync. It does not rebuild, install dependencies or execute site code. For a manual deployment, run CI from `main`; validation cannot be bypassed.

See the [example deployment guide](docs/vps-deploy.md).

## Licensing

Original source code is [MIT](LICENSE). Original editorial text is [CC BY 4.0](LICENSES/CC-BY-4.0.txt). Original brand and visual assets are reserved unless stated otherwise. Third-party material retains its own terms.

See [licensing scope](LICENSES/README.md), [brand notice](LICENSES/BRAND.md) and [third-party notices](THIRD_PARTY_NOTICES.md).

## Dependency maintenance

Dependabot checks npm and GitHub Actions weekly. Version-update pull requests
are limited to two for npm and one for GitHub Actions; Tailwind-related packages
and GitHub Actions are grouped within their respective ecosystems.

Automatic rebasing is disabled to reduce repeated CI runs during active
development. Existing Dependabot PRs may retain the previous rebasing behavior
for 30 days from their creation. Update the selected dependency PR against
current main when it is ready for review, and require a successful `validate`
check before merging. Review grouped updates for compatibility and preserve
the full-SHA action pinning policy. No automatic merging is enabled.

These limits apply to version updates, not security alerts or the separate
security-update PR limit. Review security alerts independently and prioritize
fixes when needed. See the [Dependabot options reference](https://docs.github.com/en/code-security/reference/supply-chain-security/dependabot-options-reference).

Run `npm run audit:dependencies` for the lockfile-based advisory report (including development dependencies). CI runs the same command before installation; all critical and new or changed high-severity findings block CI; temporary reviewed high exceptions expire, and all other findings remain visible. Audit failure or invalid reports/policy also fail CI. See [SECURITY.md](SECURITY.md) for the policy. No dependencies are automatically changed.

## Contributions and security

See [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md).
