# Agent rules for bratietokone.fyi

## Scope

This repository is the source of truth for the website. Keep changes understandable in Git and friendly to both humans and coding agents.

## Before editing

1. Read `README.md`, `docs/architecture.md`, `docs/testing.md` and `SECURITY.md` as relevant to the task. Fetch the current `main` and inspect open PRs before editing.
2. Inspect `src/widgets/registry.ts` before changing Page Builder capabilities.
3. Inspect the relevant collection schema in `src/content.config.ts`.
4. Preserve the boundary between project-owned content/schema and the AstroWind presentation adapter.

## Engineering principles

- Design extension points and module boundaries at the beginning of a feature. Separate responsibilities, data contracts, presentation, external integration and persistence; avoid monolithic scripts or arbitrary limits on line count or file size.
- Prefer the simplest design that supports the agreed scope and future extension. Do not introduce speculative dependencies or parallel implementations of existing contracts.
- Automate reproducible tests at the appropriate layer. Keep test data isolated from production editorial files and make failures observable. Never hide a failure by weakening a test, accepting screenshots automatically, or adding indiscriminate retries.
- For a substantial architectural, dependency, security, deployment or visual change, agree on the approach before implementation. Keep PRs focused and obtain maintainer approval before merging; do not make unrelated content changes.

## Content

- Editorial and page content stays in `.md` / `.mdx` unless there is a clear structural reason otherwise.
- Do not hardcode editorial content into `.astro` components unless it is truly structural.
- Keep English and Russian content in separate files.
- Use the same `translationKey` for translations of the same entity.
- A translation may be absent.
- Draft pages, projects and services use `draft: true`. Articles/news use `editorialState: draft` or the legacy `draft: true` safety lock. Archived publications keep direct routes but never enter active listings. The public Git repository is not confidential.
- Required managed pages (home, projects, services, publications) must be published for enabled locales. Ordinary Page Builder pages use one non-reserved slug per locale; the shared route guards reject collisions. Use separate article/news routes for publications.
- Tina edits repository files; do not introduce a parallel content database.

## i18n

- Never hardcode shared English UI strings in components.
- Put structural shared labels in `src/i18n/translations/en.ts` and `ru.ts`.
- Global Header/Footer/Announcement content and navigation are localized in `src/content/settings/en.json` and `ru.json` and editable through TinaCMS.
- Use locale-aware path helpers from `src/i18n/paths.ts`.
- English is currently default; do not assume it will remain default forever.

## Widget Registry and Page Builder

- `src/widgets/registry.ts` is the authoritative Page Builder UI contract.
- `src/widgets/schema.ts` generates Astro/Zod block validation from the registry.
- `tina/widget-templates.ts` generates Tina templates from the same registry.
- `src/components/widgets/WidgetRenderer.astro` is the presentation adapter from our stable widget model to the pinned AstroWind components.
- Do not create parallel one-off block components under `src/components/blocks/`; that directory should only contain the Page Builder dispatcher.
- Prefer a new semantic preset/control on an existing registry widget when the content role is the same.
- Add a genuinely new registry widget only when the semantic role is different.
- Keep presentation and data source separate. Where appropriate, use the registry `source` model instead of creating separate visual blocks for services/projects/articles/news.
- Respect `enabled: false`.
- Page-level Header/Footer visibility belongs in the page `layout` settings (`inherit`, `show`, `hide`).
- Do not expose arbitrary raw HTML, CSS, margins, font sizes or class strings to Tina. Prefer constrained semantic controls such as preset, columns, alignment, spacing mode and source.

## AstroWind upstream

- AstroWind is a replaceable presentation backend, not the owner of our content, i18n, routing or SEO architecture.
- The pinned upstream commit is stored in `src/config/astrowind-upstream.json`.
- `vendor/astrowind/` is generated, git-ignored and disposable. Never edit or commit files inside it.
- `scripts/sync-astrowind.mjs` materializes the exact pinned source snapshot.
- `scripts/check-astrowind-widgets.mjs` must account for every upstream widget through the Registry or an explicit global adapter.
- Do not import AstroWind's demo routing, blog data model or full application configuration.
- The compatibility bridge may provide only the virtual configuration needed by widgets; project routing/i18n/site config remain authoritative.
- Upstream updates are handled manually through `.github/workflows/astrowind-sync.yml`. Do not float against AstroWind `main` during normal builds.

## Styling and theme

- Tailwind CSS 4 is the primary styling system.
- AstroWind widget source is explicitly included in Tailwind scanning through `@source` in `src/styles/global.css`.
- Global accent controls live in `src/config/theme/theme.json` and are editable as `Theme settings` in Tina.
- Project design tokens continue to flow through CSS variables such as `--aw-color-primary`, `--aw-color-secondary` and `--aw-color-accent`.
- Preserve AstroWind responsive/layout conventions rather than inventing a parallel visual system.
- Shared project UI primitives live in `src/components/ui/`.
- Keep layouts responsive and accessible.

## Global data and site chrome

- `src/content/settings/*.json` is the source of truth for localized global content/presentation: site metadata, Announcement, navigation, social links, contacts, Header and Footer settings.
- `src/config/theme/theme.json` is the source of truth for global accent palette settings.
- `src/config/site.ts` contains technical site configuration and safe fallbacks such as the production URL.
- Header/Footer remain project adapters because our locale-aware navigation and global settings model are authoritative.
- Global Header/Footer can be disabled; pages may force either element to show or hide via layout overrides.

## Quality gate

Use `.nvmrc` and the committed lockfile. Run the relevant focused checks while developing. The required `validate` CI job is the final quality gate for every PR; do not substitute a local build or previous green run for the current PR revision.

```bash
node scripts/check-public-tree.mjs
bash -n scripts/local-dev.sh
npm run test:cms:workspace
npm run test:visual:workspace
npm run test:routes
npm run test:audit
npm run audit:dependencies
npm ci --no-audit --no-fund
npm run tina:check
npm run astrowind:check
npm run build
npm run test:e2e:built
npm run test:cms:editor -- --visual
```

Stage new files before the tracked-tree check and install pinned Chromium before browser tests (`npm run test:e2e:install`). `build` includes type checking. Isolated CMS/reference tests export committed HEAD; commit the intended changes before running them. CI additionally sanitizes the real build and validates release files. See `docs/testing.md` for platform requirements and limits. Use automated checks for everything they cover; ask for manual review only for genuinely unverified behavior or deliberate visual/editorial approval. Report which checks ran, which did not, and any known gaps.

- Treat `config/dependency-audit-policy.json` as a reviewed security contract. Critical and new/changed high findings block CI; temporary exceptions expire. Do not regenerate exceptions from a failing audit, extend the review date, or force incompatible dependencies without explicit maintainer approval. Keep the full advisory report visible.

## Git / deployment

- Fetch current `main` before significant writes; the user may also be editing locally or through another agent.
- Keep commits focused; use a feature branch and PR, verify the exact head CI result, obtain approval, and use squash merge. Reconcile concurrent changes without overwriting user work.
- Do not add secrets, private infrastructure details, personal data or unredacted logs. Use placeholders in public documentation.
- Run `node scripts/check-public-tree.mjs` after staging new files. Review media and content manually; the check is not a complete secret scan.
- Follow `LICENSES/README.md`; preserve upstream notices and asset-specific rights.
- Keep production deployment opt-in, restricted to `main` and the `production` environment. Deployment must depend on successful full CI and consume that run's validated static artifact without rebuilding. Do not expose TinaCMS admin or deployment credentials.
- Do not add VPS deployment logic until deployment architecture is explicitly approved.
