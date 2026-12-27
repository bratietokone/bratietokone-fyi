# Testing architecture and regression strategy

Current verified baseline (2026-12-14): [PR #38 CI run 49259194630](https://github.com/bratietokone/bratietokone-fyi/actions/runs/49259194630) passed all 105 counted tests, including the strict comparison of 22 approved screenshots and the dependency policy gate. The source now uses Node 22.23.4, Astro 7.4.14 and Playwright 1.66.0. `main` includes #38. This is a verified revision, not a promise that later content or dependency changes pass. See [architecture](architecture.md) for the current technical baseline and limitations.

| Test group | Cases at verified revision |
| --- | ---: |
| CMS workspace lifecycle | 7 |
| Visual workspace isolation | 1 |
| Route helpers | 4 |
| Audit report and policy | 15 |
| Actual public site | 6 |
| Isolated editor | 11 |
| Fixed reference functional | 45 |
| Fixed reference visual | 22 |
| **Total** | **105** |

The live public count is dynamic (one case per generated route plus asset/exclusion checks). Static scripts, build steps and post-editor file assertions are additional checks, not extra counted browser tests. No production publication was exercised by this PR.

## Historical baseline

The initial public source release is 0566e0d2a915aa7aff3809b6c0e16768250af4dc. Local and GitHub CI validation succeeded with Node.js 22.22.3 and npm 10.9.8: 37 upstream widgets accounted for, five static pages, no Astro type errors or warnings (six deprecation hints). This records the starting point of the regression-suite work, not the current runtime or diagnostic count. Continue separating framework upgrades from test infrastructure changes.

## Existing checks

| Check | Coverage | Direction |
| --- | --- | --- |
| check-public-tree.mjs | Tracked files and configured secret patterns | Retain; not a comprehensive secret scanner |
| check-tina-icon-picker.mjs | React static rendering and pagination | Retain, add browser interactions |
| check-theme-logo.mjs | Logo resolution and source/schema contracts | Retain, add computed-style and browser coverage |
| check-section-spacing.mjs | Spacing resolution and source contracts | Retain, add actual layout checks |
| check-favicon.mjs | PNG/ICO structure and HTML head references | Retain, add served asset checks |
| check-astrowind-widgets.mjs | Upstream inventory and dark-theme compatibility | Retain, add representative render tests |
| npm run tina:check | Local Tina build and existing smoke checks | Retain, add editor round-trip tests |
| astro check / astro build | Type checking and static compilation | Retain, add HTTP/browser checks of build output |

Source-pattern assertions are useful contracts but are not evidence of runtime behavior. The registry remains the sole Page Builder schema source. Tests must not introduce a parallel registry or duplicate the entire application configuration.

## Implemented layout

    tests/
      integration/       # offline workspace, route and audit tests
      public/            # dynamic actual-site browser checks
      e2e/               # fixed reference functional scenarios
      cms/               # local editor and persistence scenarios
      visual/            # strict screenshot specification and runner
      visual-baselines/  # reviewed PNGs and manifest
      fixtures/          # synthetic CMS and fixed visual data
      helpers/           # shared browser, server and isolation utilities
    playwright.config.ts            # actual public build
    playwright.reference.config.ts  # fixed reference functional build
    playwright.cms.config.ts        # isolated local editor
    playwright.visual.config.ts     # reference or optional public capture

Create additional directories only as their tests are implemented. Keep existing scripts and commands working; reorganize only when justified. Prefer Node's built-in test runner for pure logic where practical. Playwright Test is the browser runner, pinned in package.json and the lockfile. Avoid extra frameworks without a demonstrated need. Module boundaries follow responsibilities, not arbitrary line counts.

## Test environments and isolation

- Public E2E: serve a fresh static build over loopback, not the live site. Discover generated routes, require dedicated pages for each enabled locale, and test routes even when absent from navigation. The fixed reference build retains the original five routes.
- CMS E2E and alternate settings/locales: use a disposable checkout of the exact tested source, including its own content, Tina generated output and Astro cache. Use synthetic fixtures only. Do not edit the developer's checkout, existing publications or production data. Never copy ignored local configuration, archive history or credentials into the test checkout.
- Use an explicit allowlist of necessary environment variables for CMS processes; do not load real cloud or deployment credentials. Run local Tina and Astro on loopback. Reserve distinct ports, require readiness checks, and fail if another process owns the intended test endpoint. Use one worker for CMS mutations until each worker has its own checkout and backend.
- Use browser contexts with isolated storage. Wait on observable readiness and use web-first assertions; avoid fixed sleeps. Ensure teardown terminates owned processes and removes only test-owned directories. Failed runs must not modify the active content checkout.
- Tina's build generates `public/admin/index.html`. After building the actual site, CI runs `npm run prepare:public` on its generated `dist/`. This removes exactly the root admin entry, rejects symlinks, special files and recognized local-only names in the remaining tree, and checks the homepage and exact license notice bytes. `npm run test:public-output` runs the same command against disposable fixtures, without installing dependencies or using deployment credentials. The command modifies generated `dist/` only; rerun the build for a fresh local preview. The loopback helper still excludes admin defensively. Only a successful, explicitly enabled `main` run can upload the validated real build. Neither these checks nor isolated editor tests exercise a live deployment or inspect the contents of archives.

## CMS workspace foundation

The workspace helper exports the committed HEAD tree (regular files only)
using Git and tar into an independent temporary directory outside the source
checkout. Ignored and uncommitted files, source Git metadata and remotes are
not copied. The helper rejects known credential paths and tracked symlinks.
It creates a separate local Git repository with a synthetic identity for
the fixture baseline. The original source is never used as a mutation target.

The environment is explicitly allowlisted, with independent HOME, npm cache,
temporary files and empty user/global configuration. Tina Cloud credentials
are empty; the site URL points to loopback. npm ci and the pinned AstroWind
download require public network access. Environment isolation is not an OS
security boundary; only trusted code should run.

The synthetic page is copied into the exported content using exclusive
creation. Existing documents cannot be overwritten by fixture installation.
Seven fast Node integration tests cover environment filtering, export and
mutation isolation, forbidden tracked entries, independent workspaces and
isolated global settings, theme and locale fixtures.
A separate isolated-build command installs locked dependencies, executes the
existing local Tina checks, confirms generated admin output, builds Astro
and checks that the synthetic page renders. Both checks run in the existing
required validate job. The first four integration tests and isolated build passed before merging PR #15; the extended seven passed in the current baseline.

The workspace is removed on normal completion and handled errors. Forced
termination may leave a disposable directory; no changes to source are
expected.

## First editor round-trip

The editor runner reuses the isolated build preparation, then starts the
pinned Tina CLI and Astro in separately owned Linux process groups. It
rejects occupied ports (4329, 4401, 9401), verifies the local GraphQL fixture
and Astro page/admin response before browser startup, and stops all owned
process groups on completion or handled failure. Tina's default dev listener
and datalayer are loopback-only; Astro binds to 127.0.0.1 explicitly.
The browser uses the pinned installed Chromium executable and a fresh
context with external HTTP and WebSocket requests blocked.

Two single-worker browser cases check the English collection listing and
edit/save/reopen of the synthetic document's title and description.
The save assertion checks GraphQL errors, the actual Markdown, the editor
after reload, and the Astro dev page. The runner verifies only the fixture
content changed, stops both servers and builds again to check the persisted
static result. The original checkout's content status and homepage bytes
are checked in teardown, including on test failure. This does not constitute
a malicious-code sandbox or a complete byte-level audit of every file.

The existing isolated-build command remains available; CI uses the combined
editor command so baseline build checks are not dropped or unnecessarily
repeated in a separate workspace. The two initial editor cases passed CI before merging PR #16.

## Page Builder lifecycle

A separate synthetic document makes the block scenario independent of the
initial title/description round-trip. A shared browser fixture retains the
same local-only routing and mutation checks. The new browser case adds a Note
block, edits title/description, searches both icon libraries and selects a
Tabler icon, verifies save and re-open, drags the block ahead of the hero,
disables a content block and finally deletes it. Each mutation is saved and
verified against actual Markdown and/or the Astro response. The final build
checks the persisted icon, block order and absence of deleted content.
Both initial synthetic documents were verified in CI before merging PR #17.

## Widget settings round-trip

A third independent synthetic document checks the Hero text preset with
inherited compact page spacing, then switches to the centered preset and
spacious block override in the actual editor. Assertions cover the initial
and changed HTML, the preset-dependent anchor, saved Markdown, reopened
field values and a fresh static build. The scenario passed CI before merging
PR #18. It checks rendered spacing selection, not exact computed padding.

## Icon Picker interactions

A fourth independent synthetic page starts with a Note block and a saved
Tabler icon. The browser test checks first/previous/next/last controls,
page sizes and non-overlapping results, direct page entry and clamping,
search reset, both libraries, keyboard dismissal, and a Flat Color selection.
It saves and reopens that selection, replaces it by manual Tabler entry,
then clears the field and verifies the Markdown, reopened editor and served
page after each mutation. A fresh static build must contain the callout but
not any of the explicitly selected icons. This checks removal of the custom
icon, not absence of a widget-defined fallback. The scenario passed CI before
merging PR #19.

## Global Header and Footer settings

The editor workspace now replaces its exported English settings document
with a fixed synthetic JSON before committing the test baseline. The active
checkout and the standalone isolated-build command retain the original
settings. A fifth workspace integration test confirms replacement and cleanup
cannot change the source document; the runner also compares the original JSON
bytes during teardown. The existing CMS cases still use independent pages.
A fifth synthetic page exercises inherit/show/hide through the actual editor:
globally disable both sections, force-show both, globally enable both with a
new header style and footer text, and force-hide both. Each save is verified
against the persisted JSON or Markdown and actual served pages. The final
build must hide both sections on the override page and show the updated global
sections on an inheriting page. Only the five synthetic pages and the synthetic
English settings document were verified in CI before merging PR #20.

## Global theme settings

The editor workspace also installs a fixed synthetic theme JSON, with a
separate integration check and original-file byte comparison during teardown.
A browser scenario edits the actual theme settings document: system mode
tracks OS changes, Light and Dark defaults apply independently of OS, a
visitor override takes priority when enabled and is ignored when disabled.
The scenario saves a light accent preset and custom dark primary/background,
checks JSON and reopened editor values, computed CSS, color-scheme and theme
color metadata. The final static build must contain the saved palette and no
visitor toggle element. Five synthetic pages and the two synthetic settings
documents are the only allowed content/configuration mutations. The theme
scenario and isolation test passed CI before merging PR #21.

## Logo settings

The new browser scenario uses the existing synthetic English settings JSON
and the real Tina Media Manager to select three existing local images. It
checks text fallback, legacy image fallback, light image precedence, same
and inverted dark fallback, and dedicated dark image precedence. It changes
header preset and explicit logo heights, tests footer minimal default and
custom height, and forces a light footer on a dark page before restoring the
baseline footer layout and theme. It verifies saved JSON, reopened controls,
loaded images, computed heights and filters and both variants in the fresh
static build. No upload or deletion is performed. The scenario runs before
site-chrome and theme-settings in the existing single-worker suite; it leaves
their required header/footer visibility, style, text and global theme
baseline unchanged. The final JSON and static checks cover both logo variants
and heights. The logo scenario passed CI before merging PR #22.

## Localization

The isolated editor workspace activates Russian in its exported locale
config, installs synthetic Russian settings and the four required managed
pages, and leaves the original config and documents untouched. A workspace
integration test verifies this isolation. The standalone isolated-build
command and ordinary public tests keep the current English-only baseline.
The CMS browser scenario creates a Russian draft with the English fixture's
translation key, verifies it is not publicly routed, edits and publishes it,
updates Russian footer settings, and checks English files remain unchanged.
It enables the English switcher through the actual editor, follows both
locale home links and Russian internal navigation, and verifies language
attributes, canonical paths, locale-specific text and settings. The current
switcher intentionally links to each locale's homepage, not its matching
translation. The final build verifies Russian routes and content separation.
No real locale is enabled. The localization scenario passed CI before merging PR #23.

## Collection and widget sources

The disposable editor workspace seeds two source pages and independent
English/Russian collection records, including excluded drafts, a nonfeatured
project and an older article. A CMS browser scenario creates draft records in
Projects, Services, Articles and News using their real creation forms, selects
publication dates using Tina's calendar, edits and publishes each record,
reopens the documents and verifies the collection-backed widgets. It tests
the projects empty state, featured filter, limit, manual source and restoration
of collection source through the Page Builder. Publications checks source
selection, featured filtering, chronological ordering and limit. Both locales
are checked for content separation. The static build and precise permitted
mutations are checked. No production collection files are changed.

The collection/source scenario passed CI before merging PR #24.
Publication detail routes now have a separate browser scenario in the same
isolated workspace: English/Russian articles and news, draft/missing routes,
article Markdown, metadata, canonical URL, localized links, an external
news target saved through Tina and a localized article reference. Final
static output is checked as well. Project/service targets, malformed and
ambiguous references, rich-text editing and deletion are not yet exhaustively
tested. The separate detail scenario now uses preinstalled published fixtures and passed the current baseline; actual created-record detail assertions remain in the collection editor scenario.

## Fixed-content visual regression

The 22 reviewed public-site images from CI run 49151614033 (artifact
16692052353) and their matching manifest remain unchanged. The owner
approved them on 2026-12-13. The existing public content that produced them
is now frozen as a reference dataset under `tests/fixtures/visual/`.
It is test data, not a second production content source. This initial set
contains real public text copied once rather than newly invented text.

The visual build replaces the six editorial/settings directory trees,
theme JSON and image tree only inside the disposable exported workspace.
It normalizes the existing Russian enabled flag to false to preserve the
English reference scenario. It does not replace the content schema,
layouts, widgets, CSS, translations or dependencies. It clears the
generated Astro cache before the independent static build. New live
articles, news, projects, pages, service edits, branding and theme data
cannot enter the reference dataset. The original source and dist are not
changed by the fixture build. A Node integration test checks the
replacement of a modified source and the absence of an added live entry.

The required CI job reuses the already installed isolated CMS dependencies
after the editor and final static build checks. It builds the fixed dataset
with the current code, verifies the existing PNG hashes and compares all
22 images with updates disabled. The reference environment remains Ubuntu
24.04, pinned Chromium, UTC, en-US, reduced motion and a device scale of one.
Fonts and visible images must load; only the copyright year is normalized.
Reports on visual failure are copied to the ignored
`test-results/visual-fixture/` directory and uploaded for seven days.
The extra fixture build does not use a separate npm ci in CI.

For standalone strict comparison run `npm run test:visual` after committing
the source changes (it uses an independent installation). To produce
reviewable replacement candidates in the reference environment, run
`npm run test:visual:refresh` in the same manner; copy the resulting
`test-results/visual-fixture/visual-candidates/` PNGs and manifest only
after review. The strict comparison cannot generate new approved images.
To capture current real public content without comparing or updating
the fixture, build the real site and run `npm run test:visual:public`.
Those optional PNGs live in `test-results/visual-public/` and do not
produce an approval manifest. This is supplementary inspection, not a CI
requirement. Normal public functional and responsive checks run against
every generated real HTML route, with the enabled locale and actual theme
configuration. The 39 detailed component scenarios now run unchanged
against the same fixed reference build before the 22 visual cases.

The frozen set does not yet include populated project/article/news cards
or every widget preset; the CMS scenarios cover collection behavior and
additional visual fixture coverage can be added deliberately. Strict matching of the unchanged baselines passed in the verified current CI.

## Coverage matrix

| Area | Scenarios | Level |
| --- | --- | --- |
| Routing | Dedicated and catch-all route rules, five current routes, HTTP responses, links actually enabled in navigation, no duplicate paths | Unit, integration, E2E |
| Localization | English default without prefix; Russian disabled by default; enabled Russian with complete synthetic mandatory pages; translation keys and absent optional translations | Unit, integration, E2E |
| Content | Empty collections, draft exclusion for collection sources, locale filtering, manual and collection sources, featured filters and limits, Markdown/MDX fixture rendering | Integration, E2E |
| Page Builder | Registry/schema/template agreement, disabled blocks, representative presets, header/footer inherit/show/hide, ordering and spacing | Integration, CMS, E2E |
| Theme | Light/dark/system resolution, visitor switcher allowed/disabled, reload persistence, OS color scheme changes, theme metadata, palettes, logo fallback and dimensions | Unit, E2E, visual |
| Header/footer | Desktop/mobile navigation, accessibility state of menu, keyboard interaction, configured visible links, locale switcher, global and per-page overrides | E2E, visual |
| TinaCMS | Open editor and document, edit fields, add/remove/reorder blocks, search/select icon, save, confirm actual Markdown/JSON change and resulting page, reload editor | CMS |
| Output | Canonical, title, description, robots metadata, sitemap, favicon and assets, no unexpected local HTTP failures or uncaught page errors | Integration, E2E |
| Security | Tracked-file guard, dependency policy enforcement, sanitized publish tree, no admin output in validated release; no live deployment test | Static, integration |

Known current limitations are not requirements to invent functionality: project/service cards do not have dedicated detail routes; article/news detail routes use published locale-specific records. Treat such gaps as explicit findings, not a reason to silently ignore broken links or implement unrelated features in the test PR. Tina collections currently use Markdown format; test MDX support in the Astro content layer separately from the editor's supported formats. All 37 widgets are accounted for by static inventory, not yet verified in a browser.

## Initial suite

The initial suite defines six Chromium tests: one for each of five published routes, and one for the static assets and excluded routes. The page checks require HTTP 200, a visible main element, document title, English language, description, matching canonical pathname, and no uncaught page errors. The output check covers favicon files, sitemap, license notices, excluded admin paths, and disabled Russian root. Browser requests to external origins are blocked. The loopback server is a test harness, not a production Nginx simulator.

## Expanded public browser coverage

The second browser-test stage adds 33 cases (39 total with the initial six):
- Header and footer navigation, active header link state, returning home, and mobile menu click/keyboard activation and collapsed state after navigation.
- Visible same-site link destinations on all five published pages; external destinations and fragment-only controls are not contacted. Resolve same-site absolute links against the local test server without following redirects.
- System theme updates, manual light/dark toggles on desktop and mobile, persistence across reloads and navigation, system changes after an override, and clearing the override.
- Current header and footer logo variants, inversion fallback, actual CSS heights and loaded images.
- Horizontal document overflow at 340, 390, 768 and 1440 px on every current page, plus the expanded mobile menu at 340 px. A one-pixel tolerance accounts for rounding, not actual layout overflow.

Shared browser fixtures block external network requests, report uncaught page errors and local HTTP failures, and disable service workers. The original 39 tests now exercise the fixed reference settings rather than the live content. The new public suite discovers generated HTML routes (including article/news pages), requires the dedicated routes of every enabled locale, checks semantic metadata and configured theme, validates same-site HTTP link destinations on desktop and expanded mobile navigation, and checks layout at 340/390/768/1440 px. Explicit canonical overrides and hidden Header/Footer are valid. Missing dedicated pages, broken internal links and real layout overflow remain failures. The live suite has one scenario per generated route plus a static asset/exclusion scenario, so its count grows with the site. It does not test external sites, fragment targets, or independently enumerate all expected source-derived catch-all routes. The isolated CMS starts from the fixed reference dataset before installing its editor fixtures. It no longer requires real Russian pages or synthetic-named slugs to be absent in the original repository. The fixed functional and visual suites reuse one build and one isolated dependency installation.

All 39 cases passed CI before merging PR #11, including the narrow-screen header and footer fixes. CMS editing, alternate settings/locales, populated collection behavior and strict screenshots were subsequently added. Remaining gaps include fragment target checks, broader accessibility coverage, populated-card visual fixtures, additional widget presets and other browsers.

## Browser and visual policy

Run Chromium smoke and functional tests on every PR. Add Firefox and WebKit as an extended suite after the basic suite is stable. Use desktop and mobile viewport projects, accessible selectors and semantic assertions; add stable test identifiers only when necessary. Use deterministic fixture data, fixed viewport, fonts, locale, timezone, reduced motion and disabled animations as appropriate for screenshots. Generate and review reference images in a documented reproducible environment; do not automatically accept screenshot changes. Only synthetic public-safe screenshots, traces and reports may be uploaded to public CI, with short retention. Keep local reports, browser state and transient test workspaces ignored by Git.

## CI and local interface

Preserve the required GitHub Actions check named validate and its app binding. Integrate the browser suite into that job, or explicitly introduce a required aggregate check before splitting the job. Continue using read-only default permissions, SHA-pinned allowed GitHub actions, approval for external contributions, and no deployment secrets. Install browser binaries through the pinned Playwright CLI rather than adding an unreviewed external action. CI tests must fail on assertion failures, startup failures or missing required coverage; do not treat retries as a substitute for fixing flakes.

### Optional Firefox and WebKit checks

From a clean checkout, build once and run the same public functional
checks against that local output on the pinned Playwright Firefox and
WebKit engines. The extended run adds a 1920px layout check to the
existing 1440, 768, 390 and 340px widths. It does not update screenshots
or add work to the required Chromium validation.

```bash
npm ci --no-audit --no-fund
npm run test:e2e:extended:install
npm run build
npm run test:e2e:extended:built
```

If a supported Linux test machine is missing browser system libraries,
use `npx playwright install --with-deps firefox webkit` instead of the
browser-only install. This suite serves `dist/` over loopback, not the
live site; it does not test the installed Safari application, real
mobile hardware or the Tina editor.

To check the populated synthetic pages instead of your editorial content,
run the fixed reference functional suite on both engines:

```bash
npm ci --no-audit --no-fund
npm run test:e2e:extended:install
npm run test:e2e:extended:reference
```

Run from the desired committed checkout: the command exports Git HEAD
into an isolated workspace, installs fixed content and builds it there.
It checks layout from 340 to 1440px, mobile menu keyboard activation,
navigation and theme persistence. The 1920px check belongs to the separate
live-content suite above. This command neither takes screenshots nor
changes the original checkout, its dist or the approved visual outputs.
Test results appear in the terminal; the isolated workspace is removed
after the run.

Commands and exact CI order are documented in [README.md](../README.md#validate) and the [workflow](../.github/workflows/ci.yml). `npm run test:e2e:install` installs pinned Chromium; `npm run test:e2e` builds and checks actual routes; `npm run test:e2e:built` checks an existing fresh build. `npm run test:cms:workspace`, `npm run test:visual:workspace`, `npm run test:routes` and `npm run test:audit` run offline tests. `npm run test:cms:isolated` builds the isolated CMS fixture; `npm run test:cms:editor` additionally tests the editor; `npm run test:cms:editor -- --visual` adds the required fixed functional and visual suites. `npm run test:visual` is the standalone strict visual runner, `npm run test:visual:refresh` produces replacement candidates, and `npm run test:visual:public` captures optional current-site images. Do not directly run the reference-only built commands on actual dist; they require the isolated fixture marker. A compatible local Linux workstation or future test VM can run the relevant commands; screenshot approvals use the reference environment.

### Optional static build scale benchmark

On Linux with Python 3 and the pinned Node version, run from a committed
checkout:

```bash
npm ci --no-audit --no-fund
npm run test:performance:static
```

The runner exports Git HEAD and replaces content with a fixed synthetic
fixture. It tests 20/100/50, 50/500/200 and 100/1000/500
projects/articles/news in that order. Every project has a mini-site and
each publication references a project. No production files or visual
baselines are touched. This benchmark is not part of required CI.

The final JSON reports full clean-build time (including type checks),
maximum child-process RSS in KiB (not the process tree sum), static
output and `_astro` bytes, and raw and gzip-compressed Blog HTML bytes.
Dependencies, fixture creation, pinned vendor download and result
inspection are outside the measured interval. Astro data and Vite caches are reset between runs; filesystem caches are not. The runner
asserts 176/756/1606 HTML pages, one search row per publication and
representative routes. Use the same host and repeat trials before
comparing small changes. No thresholds are enforced.

### Optional Blog browser scale benchmark

From the committed checkout you want to measure, on the pinned Node version:

```bash
npm ci --no-audit --no-fund
npm run test:e2e:install
npm run test:performance:blog
```

The runner builds the same three synthetic datasets as the static benchmark.
The local static server serves only the isolated output. Chromium makes
three visits per scale, each in a fresh browser context at a 1440 × 900
viewport, without CPU or network throttling. Server and filesystem caches
are not reset across samples. The browser guard blocks external requests
and fails on page errors or failed local responses. The benchmark is opt-in
and does not change required CI, editorial files or approved screenshots.

The output includes each sample and the median/min/max by scale:

- **FCP:** Chromium's first-contentful-paint timestamp.
- **Controls:** time from navigation to detection of search controls followed
  by two animation frames, allowing a render opportunity.
- **Search, no matches, reset:** time from capture of the final real input or
  reset click event to the second animation-frame callback. This is a
  render-opportunity proxy, not a physical display measurement, INP,
  automation round-trip time or the duration of typing the whole query.

Each sample asserts the initial count (150 / 700 / 1,500), a ten-result
prefix, one matching article, a visible status with zero matches, and full
restoration. Versions, host, viewport and sample count are printed alongside
the results. Compare repeat runs under the same conditions; no latency
thresholds are enforced. The benchmark does not start Tina or measure
external transfer, real media, or the effect of a different layout.

### Optional Tina editor scale benchmark

From a committed checkout on the pinned Node version:

```bash
npm ci --no-audit --no-fund
npm run test:e2e:install
npm run test:performance:tina
```

This opt-in runner uses the same three synthetic content scales, with one
cold process start per scale. The test data is in a committed, disposable
export with no remotes. It clears the generated Tina admin and
Astro/Vite caches before each start; dependencies, filesystem caches and
the host remain in place. All editor requests stay on the fixture ports.
Those ports (4329, 4401 and 9401) must be free. No paid services,
production files, deployments or approved screenshots are involved.

The measurements separate:

- **Tina GraphQL:** process start to a successful query for the indexed
  readiness page. Includes setup, schema generation, local indexing and
  readiness polling; not a pure indexing measurement.
- **Astro admin:** separate Astro process start to both the expected page
  and generated admin being served. The two processes start sequentially
  in this harness, unlike timings you might observe from your local launcher.
- **Open, save, reopen:** editor route to title field; beginning the Save
  action to a successful mutation and the expected title in the Markdown
  file; and a fresh editor navigation to that title in the same browser context. Browser
  startup and fixture generation are excluded. The reopened tab can reuse
  browser caches.

Each sample edits the final synthetic article, checks that the original
body survives and confirms the new title after reopening. The runner prints
one observation per scale and host/runtime details, not a threshold or a
repeatability claim. There is no required CI benchmark and no changes
to the source checkout or saved authoring content.

## Historical delivery sequence and ongoing acceptance

1. Inventory and architecture (this document).
2. Add Playwright, lockfile, ignored output paths, server lifecycle and minimal Chromium smoke suite. Verify installation and test execution locally and in CI.
3. Expand public E2E and integration coverage: navigation, mobile, theme, SEO and sanitized output.
4. Add isolated CMS workspace and editor round-trip tests. Demonstrate that developer content stays unchanged, including on failure.
5. Add synthetic localized and collection fixtures, representative widget/preset coverage and settings overrides.
6. Add reviewed visual baselines and extended browser coverage.
7. Complete CI quality gate and documentation. Verify a deliberately failing test fails the gate before relying on it; never merge deliberately failing tests to main.
8. Modernize Node.js, Astro, TinaCMS, TypeScript and dependencies in focused PRs using the baseline suite to identify regressions. Re-audit security and licenses. Production deployment is opt-in; actual configuration and VPS behavior require separate verification and approval.

For each PR: fetch current main, preserve existing checks, inspect the diff for public-safe metadata and content, run the relevant local tests, require the green CI check, and document remaining gaps. Never claim planned coverage has already been implemented. Never weaken a failing test merely to make CI pass; investigate whether the expectation or implementation is wrong.

## Route safety

`npm run test:routes` exercises the shared route helpers before dependency installation. Required managed pages must be published (including home in every enabled locale); ordinary draft pages do not generate routes. Dedicated pages are not emitted again by the catch-all route. The single-segment Page Builder routes reject known reserved namespaces, locale prefixes including disabled locales, nested ordinary page slugs and duplicate case-insensitive slugs. Article/news rest routes remain separate. Existing CMS and reference browser tests continue to exercise valid routes and publication metadata, including the localized tag list. This does not independently enumerate every future public asset path or detect source documents that Astro's loader has already collapsed to the same entry ID.

## Dependency audit

The required CI job runs `npm run test:audit` (offline report-validation tests) and `npm run audit:dependencies` before `npm ci`. The latter performs a read-only npm audit against the committed lockfile, including development packages, with explicit JSON validation. The complete result and severity totals are in the CI log. The policy blocks every critical and new/changed high-severity finding, using explicit version/path/advisory-scoped expiring exceptions for reviewed high risks. Moderate/low/info findings remain visible. Offline tests cover policy decisions and malformed data; execution/registry/format/policy errors fail the job. No automatic remediation is performed. This is separate from Dependabot alerts, signature verification, secret scanning and testing the production VPS.

## CMS navigation stability and publication fixture independence

The editor helper starts a fresh document before each explicit editor navigation, eliminating reuse of the previous hash router or HMR connection. It checks the HTTP response and exact requested editor route, with bounded navigation timeouts and diagnostics. There is no navigation retry, added sleep or increase to the overall scenario time budget. Existing GraphQL mutation, persisted Markdown, reopen and fresh build assertions remain required. The publication-detail scenario now uses preinstalled published English and Russian fixtures; it no longer requires English records from the collection editor scenario. Actual creation, publication, detail links, metadata and external news targets remain checked in the collection editor scenario and final static build. This addresses the suspected navigation race and cascading 404 observed on main run 49172865208; the precise cause of that aborted navigation was not established. The repaired scenarios passed #36, subsequent main/PR CI and the current baseline; the observed flake is mitigated, not proven impossible.

### Development content-write stability

The Astro development server configures Vite's file watcher to wait for a stable file size (500 ms, polled every 50 ms) before emitting write events. This mitigates incomplete frontmatter reads during Tina's local file rewrites, which can otherwise leave the content store serving the preceding revision. This applies to normal local editing and the isolated browser suite, not the static build. The project appearance browser scenario checks actual rendered tokens after each save and reports observed tokens and HTTP status on failure. Schema validation, timeouts and strict static rebuild checks remain intact.


## Rich-text link stability probe

The standalone `rich-text-links.spec.ts` scenario exercises three consecutive ordinary link insertions through Tina's native Ctrl+K dialog, with selection, saving, reopening, persisted Markdown and public render checks. No YouTube renderer or live external requests are involved. It is part of the full required editor suite and records bounded per-phase diagnostics for unexpected browser exceptions. No exception filtering, retries or screenshot acceptance is used.

For local diagnosis only, run `npm run test:cms:editor -- --link-probe` on a committed revision. It uses the same isolated workspace and pinned browser, runs only the link scenario, verifies the exact modified fixture and builds the saved content again. It cannot run with `--visual` or in CI, where the complete suite remains mandatory. Compare the same probe on the baseline and candidate dependency graphs; a passing candidate alone is not proof of a causal fix.

The link scenario waits for Tina's floating selection toolbar (an observable indication that Plate has processed the native selection), then verifies the dialog's original text before replacing it. This prevents a race observed in a local trace, where an apparently selected paragraph was treated as a collapsed editor selection and the original text was left after the inserted link. Input is sent through native keyboard events; no fixed sleeps or retries. Local probe traces are retained in a unique ignored test-results/rich-text-probe-* directory outside the disposable workspace; only synthetic fixtures are recorded. The aligned-dependency probe at ad90b25 passed on Fedora (2026-12-16 local time), including all three cycles and a clean post-edit build. This is one successful run, not proof of long-term stability or of the independent effect of the Slate version override.

The local-only `npm run test:cms:editor -- --inline-video-probe` mode runs both ordinary-link and inline-video editor scenarios in the same disposable workspace, retains Playwright traces, verifies the exact two modified synthetic fixtures and repeats the static build with both sets of assertions. It is not a replacement for full CI. Native mouse selection is being evaluated after the keyboard selection sometimes failed to activate Plate's floating toolbar in a complex article. Selection readiness, dialog text, saved Markdown, public HTML, independent player activation and uncaught exceptions are still checked. No direct mutation of the editor selection or automatic retries.

The pointer-selection run at 6a3450b passed the inline-video scenario but the ordinary-link dialog captured only a prefix of the second paragraph. Inspection of the pinned slate-react@0.114.2 Editable source (https://github.com/ianstormtaylor/slate/blob/slate-react%400.114.2/packages/slate-react/src/components/editable.tsx) confirms a 100ms throttled selectionchange handler with a zero-delay debounce. The next local probe observes a focused, exact native range through a 200ms quiet window, resetting on selectionchange or boundary movement, before opening the link dialog. The quiet window is based on the pinned implementation, not a blind sleep; the floating-toolbar and exact dialog-text assertions still apply. The experiment is not yet validated.

Local verification on Fedora (2026-12-16, revision 5f7f4c4) passed both focused editor scenarios (inline video 10.8s, ordinary links 15.6s, total 27.6s), exact synthetic content changes and a fresh static build. This confirms one complete local run; full CI remains required. No functional site code or dependency changes were made in this probe.

## Project appearance navigation resilience and CI diagnostics

Main CI run 49917415918 passed the security gate and 20 of 21 editor scenarios; the project appearance scenario failed before any of its edits because locator.evaluate lost its execution context during a navigation. A repeated preview request immediately preceded the failure, consistent with a development-server reload (the exact cause is not established). Use Playwright's web-first toHaveCSS assertion, scoped to the requested data-theme, with an anchored exact CSS custom-property value allowing surrounding whitespace. Playwright 1.66.0 reads CSS through getComputedStyle(...).getPropertyValue. Preserve server-rendered token, HTTP status, theme, URL, metadata, persistence and pageerror checks. No retries of whole tests, reload suppression or extra sleeps. The candidate must pass the full CI gate.

CI editor runs preserve synthetic-only Playwright failure traces and error context in a unique ignored test-results/cms-ci-* directory outside the temporary workspace and upload them on isolated-step failure for seven days. The local rich-text probes retain their existing behavior. The full suite still runs and failures still block deployment; successful tests do not retain traces. This avoids losing the evidence when the temporary workspace is removed.

## Publication taxonomy foundation

The fixed reference tree includes empty category/tag directories, replaced in the disposable export just like article/news trees. The CMS dataset provides separate EN/RU labels and two dedicated archived taxonomy publications, avoiding changes to active-list fixtures. Route-level Node tests check stable identifiers, optional and multiple references, rename resolution, duplicate labels/keys/references, wrong kinds, missing terms and cross-language rejection. The browser scenario creates categories/tags through Tina, assigns them to both content kinds, adds/removes tags, renames labels, verifies saved paths and current rendered labels, and checks unchanged Russian documents. The isolated runner checks exact changed files and independently rebuilt static pages. Build-time cross-document validation covers drafts and disabled locales as well as published records; it does not prevent invalid data from being saved temporarily in the local editor. Full CI is required to verify the native reference UI on the pinned version.

## Publication series

Node checks cover mixed kinds, independent localized order, multiple memberships, empty series, hidden states, duplicate/missing/cross-locale references and Markdown/MDX file identity. The isolated CMS scenario creates a mixed series, saves and reorders it via native drag UI, changes status/title, checks public positions and previous/next links with archived entries skipped, verifies a second membership and Russian independence, and checks that publication source bytes remain unchanged during series editing. Fixed reference series directories are empty; exact change allowlist and fresh static build verify the saved series. Full CI is required to confirm the pinned browser UI.

The first series browser run (50122555397) selected the first publication successfully but timed out adding the second. Its retained synthetic trace showed Tina still inside the Publications item form, with the selected reference and the Create New parent breadcrumb. The test now explicitly returns through that breadcrumb after each selection and verifies the parent list is visible with the expected number of rows. This corrects the editor interaction, without changing application code, extending timeouts or retrying failed tests.

The second series run (50143823635) completed all three reference selections and received a successful createDocument response, but its retained trace showed the wrong relativePath `/CMS-reading-series.md` rather than `/cms-series.md`: returning from nested forms reset the manually edited filename to Tina's case-preserving title-derived default. The series collection now generates a read-only filename from its validated translation key using the pinned Tina 3.15.2 `ui.filename.slugify` API. The browser test checks the generated filename after each breadcrumb return, the actual create mutation's path and ordered references, and the saved file. It tolerates only temporary ENOENT during file creation polling; a wrong filename still fails. No change to public series identity, visibility rules, or dependency versions.

## Author-blog homepage composition

The isolated editor check installs the two home composition examples from
`tests/fixtures/home/` in its disposable bilingual workspace. The examples
put the hero, manually pinned project, recent publications, category links and
optional support through the actual Page Builder renderer. The tests verify
the section order, working links, locale separation, hidden support and mobile
width. This is a technical example, not approved launch copy or a production
preview URL. Normal builds do not install these files.
