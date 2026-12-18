# Architecture and maintenance baseline

Verified 2026-12-14 against main revision `26e4192d29799dba98f4fbe8fa4e73a9c913f0fe`, including PR #38. The full PR validation [run 49259194630](https://github.com/bratietokone/bratietokone-fyi/actions/runs/49259194630) passed 105 counted tests. This is a technical checkpoint, not a release number or a declaration that all security risks are resolved. Source and lockfile are authoritative when this dated inventory ages.

## Responsibilities and extension points

| Layer | Source of truth / boundary |
| --- | --- |
| Editorial files | `src/content/{pages,projects,services,articles,news}/{en,ru}/`; Markdown/MDX in Astro, Markdown editing in Tina; no separate production CMS database |
| Collection validation | `src/content.config.ts`, settings collection and `src/widgets/schema.ts` |
| Page Builder contract | `src/widgets/registry.ts`; generates both block validation and `tina/widget-templates.ts` |
| Data resolution | `src/lib/content.ts`, `src/widgets/source.ts`, `src/lib/publications.ts`; published localized entries, manual/collection sources and validated publication targets |
| Routing | `src/pages/`, `src/lib/page-routes.ts`, `src/i18n/{config,paths}.ts`; required managed pages, ordinary single-slug routes, separate article/news routes |
| Site chrome | `src/components/layout/`, `src/content/settings/{en,ru}.json`; localized header, footer, announcement, navigation and logo configuration |
| Presentation | `src/components/widgets/WidgetRenderer.astro`, project layouts/UI and `src/styles/global.css`; semantic registry controls translated to AstroWind |
| Theme | `src/config/theme/theme.json`; global theme/palette controls with visitor preference and logo fallback behavior |
| Upstream | `src/config/astrowind-upstream.json`, `scripts/sync-astrowind.mjs`, `src/integrations/`; exact pinned source in disposable `vendor/astrowind/` |
| Editing | `tina/config.ts`, `tina/site-settings.ts`, `tina/fields/`; local editor changes the same repository files |
| Security | `scripts/audit-dependencies.mjs`, `scripts/audit-policy.mjs`, `config/dependency-audit-policy.json`; full report, explicit expiring high exceptions |
| Verification | `tests/`, pinned Playwright and Node tests; actual site plus isolated editor and reference data |
| Delivery | `.github/workflows/ci.yml`, reusable `deploy.yml`; tested static artifact only, separate deployment permissions |

The content and UI contracts are project-owned. New widgets or presets should extend the registry rather than duplicate schemas. Keep data acquisition separate from presentation; split modules by responsibility and practical extension needs, not arbitrary line counts. A future upstream adapter migration is a design goal, not an already tested migration. See [AGENTS.md](../AGENTS.md) for implementation rules.

## Verified dependency inventory

| Component | Locked version |
| --- | --- |
| Node.js (reference runtime) | 22.23.4 |
| Astro / MDX integration | 7.4.14 / 8.1.0 |
| AstroWind | `14e1a691f80548dcc36370847b1a02c0d0b12821` |
| TinaCMS / Astro integration | 3.15.2 / 0.7.1 |
| Tina CLI / GraphQL | 4.0.5 / 4.1.0 |
| Tailwind CSS / Vite integration | 4.3.5 / 4.3.5 |
| React | 19.3.1 |
| TypeScript | 6.0.3 |
| Playwright | 1.66.0 |
| Node type definitions | 25.9.9 |

Node type definitions do not currently match the Node 22 runtime major. Review alignment in a focused dependency PR, not as an incidental documentation change. Do not automatically adopt Node 26 types simply because Dependabot proposes them. Astro uses Zod 4.6.7; Tina still resolves Zod 3.25.76 in four nested locations. See [SECURITY.md](../SECURITY.md) for the scoped Typography override, outstanding upstream advisories and review deadline. Locked versions, supported ranges, and latest upstream releases are distinct.

## Editorial and locale workflow

English is enabled by default without a prefix. Russian is present but disabled; enable it deliberately only after its required home, services, projects and publications pages are ready and published. Maintain translation keys; optional translations may be absent. Drafts are excluded from generated routes but are visible in this public Git repository. Articles and news have detail pages, and projects can opt into a mini-site with a dedicated overview and nested pages. Services retain listing cards without dedicated detail routes. Use localized settings and constrained semantic Page Builder controls, not arbitrary raw HTML or parallel content stores.

Normal content work changes project-owned documents/settings. The real-site browser suite follows the actual generated routes, while reference fixtures and reviewed screenshots remain stable. Update reference data only for deliberate changes in the tested UI contract with explicit review.

## Verification and release

- Required CI runs offline tests, the live npm advisory gate, clean installation, Tina/registry checks, static build, output sanitization, actual public Chromium checks, and isolated CMS plus fixed functional/visual checks.
- The verified baseline contains 105 tests (27 offline, 6 actual public, 11 editor, 39 reference functional, 22 visual). The actual public count grows as pages are added. Additional build/script checks are not counted as test cases.
- Development and CMS test servers are local. Tests export committed source and do not write to the original editorial data. Process and environment isolation is not a security sandbox.
- Deployment is opt-in from successful current main validation, using its exact sanitized artifact. No independent rebuild, no published admin. Actual VPS/environment setup, remote file state and deployment success were not verified in the referenced PR; see the [deployment guide](vps-deploy.md). In-place rsync is not an atomic release switch.
- Maintainer approval and exact current-head CI are required before merging. Do not automatically replace approved PNGs, security exceptions or upstream pins.

## Remaining work and limits

- Content: populate actual projects, services, articles and news; review copy, accessibility, links and layout as content grows. Russian remains disabled until separately approved.
- Security: the 2026-12-17 local audit of the proposed semver patch reported 19 affected package entries (0 critical, 8 high, 9 moderate, 2 low); these are not 19 independent advisories. See [SECURITY.md](../SECURITY.md) for the dated Vite and semver patch history and validation status. High exceptions expire on 2027-02-01 UTC. Review upstream TinaCMS and SVG/CSS dependency fixes before that date. GitHub security alerts, secret scanning and third-party supply-chain integrity are separate checks; the audit does not establish absence of other risks.
- Tests: Chromium only; no comprehensive Firefox/WebKit, fragment/external link validation, complete accessibility audit, populated-card visual baseline, all widget variants, exhaustive rich-text/MDX editing or deletion tests. Real route discovery does not independently enumerate every expected catch-all route or detect entries already collapsed by the content loader. CMS navigation instability was mitigated and repeated checks passed, but absence of future flakes is not guaranteed.
- Architecture: `src/widgets/source.ts` still has loosely typed source/return values; tighten when changing that boundary, rather than broad unrelated refactoring. New functionality should have focused regression tests.
- Operations: actual environment protection, deploy opt-in, VPS permissions and migration of any older deployment workflow need maintainer verification before production enablement. The manual AstroWind update path and artifact/SSH deployment path are not established by a successful PR test. The complete CI requires public registry/upstream network access; a future dedicated test VM can reproduce its commands but is not yet a verified environment.

## Documentation map

- [README](../README.md): install, local workflow, content model, commands.
- [AGENTS](../AGENTS.md): implementation, collaboration and quality rules.
- [Testing](testing.md): coverage, isolation, visual approval, limitations.
- [Security](../SECURITY.md): reporting, dependency risk and policy.
- [VPS deployment](vps-deploy.md): opt-in and operational setup.
- [Contributing](../CONTRIBUTING.md), [licensing](../LICENSES/README.md), [third-party notices](../THIRD_PARTY_NOTICES.md): public contribution and material boundaries.
