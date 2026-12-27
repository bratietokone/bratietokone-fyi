# Security policy

## Reporting a vulnerability

Please use GitHub's private vulnerability reporting feature (Security → Report a vulnerability) when it is available. If it is not available, request a private reporting channel from the maintainer without disclosing vulnerability details in a public issue or pull request.

Include a description, affected revision, reproduction steps and impact. Do not include live credentials or unnecessary personal information. Please allow the maintainer to investigate before publishing details.

## Deployment and secrets

- Never commit credentials, private keys, live infrastructure configuration or unredacted logs.
- Production credentials belong in the protected GitHub environment, not in source files or repository variables.
- Do not test against the live website without authorization.
- The production website is static; the local TinaCMS editor is not published.
- The CI public-output check rejects symlinks, special entries and recognized local-only filenames (including dotenv and key files) outside the removed root Tina admin. It does not scan file contents or inspect archives.
- Production publication requires the exact public artifact from a successful full CI run on `main`. Never introduce an independent path that bypasses validation.
- A draft in this public Git repository is not confidential, even if excluded from the generated website.
- Files under `public/downloads/` are published directly, regardless of editorial status or references. Review their contents, archive members, metadata and licenses before committing. The download path/type guard does not inspect malware or prove that a file is safe. Do not use this directory for private drafts, credentials or unreviewed files.

The tracked-tree check is a small preventive guard, not a substitute for a dedicated secret scanner or a security audit. If a secret is committed, revoke or rotate it promptly; removing it from the latest revision is not sufficient.

## Dependency advisory review

Run `npm run audit:dependencies` locally or inspect the corresponding required CI step. The audit queries the public npm registry using the committed lockfile, explicitly including development, optional and peer-installed packages. It does not install, execute or modify dependencies. The JSON report and counts are printed to the run log. The required CI check blocks every critical finding and every new or changed high-severity finding. The complete JSON is printed before enforcement. Moderate, low and informational findings remain visible and require review but do not alone block CI. An unavailable audit service, malformed report, invalid policy, lockfile mismatch or command failure fails CI. Do not use `npm audit fix --force`, blanket overrides or suppress advisory findings to get a green check. Check GitHub Dependabot security alerts separately. npm advisory data is not a comprehensive vulnerability or supply-chain integrity audit.

## Temporary, scoped dependency override

`@tailwindcss/typography@0.5.20` pins `postcss-selector-parser@6.0.10`, affected by [GHSA-rj75-hqrm-r3gf](https://github.com/advisories/GHSA-rj75-hqrm-r3gf). The patched 6.x release is 6.1.5 or later; 6.1.6 already occurs elsewhere in this lockfile. This override pins the direct Typography dependency to its already locked version 0.5.20 (npm requires the direct dependency spec and version-scoped override selector to agree), and overrides only the parser dependency of that exact release to 6.1.6. Review and remove both the temporary pin and override together when adopting a fixed upstream release. It is an explicit exception to normal dependency resolution, not an upstream-supported version range. The preparation audit on 2026-12-14 removed the parser and Typography advisory entries (21 to 19 affected packages; eight high remain). The npm-generated lockfile consolidates parser copies into 6.1.6 and drops the now-unused cssesc dependency. The full CMS/static/visual suite passed before merge. Recheck on each Typography update and remove the override when an upstream fixed version can be adopted. Do not copy this approach to incompatible major versions or introduce global overrides.

The remaining advisory chains are upstream-blocked at the versions reviewed on 2026-12-14: SVGO 4.1.0 uses css-what 7.x and css-select 6.x (css-what fixes require 8.1.0); TinaCMS 3.15.2 and CLI 4.0.5 use Zod 3 (fix 4.6.6; [migration issue](https://github.com/tinacms/tinacms/issues/7953)), Altair 7.x (fix 8.5.8), and Mermaid 11.x / KaTeX 0.16.x (KaTeX fix 0.18.2). Do not downgrade packages to bypass npm's meta-vulnerability calculations or force those major-version changes. Keep local editor and build inputs trusted, never expose the development CMS or GraphQL endpoints publicly, and review upstream releases regularly. These are known remaining risks, not an assertion of non-exploitability.

## December 2026 patch-level advisory maintenance

- [GHSA-p4f5-76q4-ffq7](https://github.com/advisories/GHSA-p4f5-76q4-ffq7) (critical, network-exposed Vite development server): main CI [49891639254](https://github.com/bratietokone/bratietokone-fyi/actions/runs/49891639254) correctly blocked deployment. PR #56 updated only the nested Tina CLI Vite 7.3.7 to 7.3.8, within the declared dependency range. Astro's Vite 8.4.2 was unchanged. Full main CI [50016830400](https://github.com/bratietokone/bratietokone-fyi/actions/runs/50016830400) passed with zero critical, eight reviewed high, ten moderate and two low affected package entries. Keep development services local.
- [GHSA-rfgr-cjwv-66j6](https://github.com/advisories/GHSA-rfgr-cjwv-66j6) (moderate, semver range-parsing ReDoS): the npm-generated update changes the single 6.3.1 instance to 6.3.2 and four 7.8.5 instances to 7.8.6 (node-abi, sharp, typescript-auto-import-cache and volar-service-typescript). All parent ranges permit these patch versions. No overrides or other dependency changes are needed. The maintainer's 2026-12-17 local audit of the updated lockfile, including the already merged Vite patch, passed with 19 affected package entries (0 critical, 8 high, 9 moderate, 2 low); the local branch switch had been blocked by existing lockfile edits, so these exact semver entries were transferred to the current main base. Full CI on the proposed revision remains required.

The remaining reported findings retain the upstream constraints described above. These counts are affected package entries, not independent vulnerabilities; they are dated observations, not a guarantee of current security. Neither patch changes the reviewed high-severity exceptions or their expiry.

## Reviewed high-severity exceptions

The versioned [policy file](config/dependency-audit-policy.json) is based on successful CI run [49254541132](https://github.com/bratietokone/bratietokone-fyi/actions/runs/49254541132) (19 affected package entries, zero critical, eight high, nine moderate, two low). All eight high entries trace to [GHSA-mrhx-c7xc-m3w5](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5) through TinaCMS. They are temporarily accepted until **2027-02-01 UTC**, not indefinitely or by severity count. The gate matches each high package name, its affected lockfile locations and exact versions, and its advisory identifiers/ranges or propagated package references. Additional causes or locations, changed versions and all critical findings block CI. Improvements/removals are permitted; unused exceptions are reported for cleanup. Review is required before the date; an expired active exception blocks CI (a clean report does not).

Review the policy and upstream fixes with the maintainer; never auto-refresh exceptions from a failing audit or extend the deadline simply to make CI green. Any exception change needs explicit approval and documented exposure, remediation and review date. The risk is accepted only for the current trusted local editor/build workflow, not a public CMS. The gate covers npm's reported dependency findings, not unknown vulnerabilities, malicious dependency changes, or GitHub Actions advisories. It does not replace Dependabot or protected review of policy changes.
