# Security policy

## Reporting a vulnerability

Please use GitHub's private vulnerability reporting feature (Security → Report a vulnerability) when it is available. If it is not available, request a private reporting channel from the maintainer without disclosing vulnerability details in a public issue or pull request.

Include a description, affected revision, reproduction steps and impact. Do not include live credentials or unnecessary personal information. Please allow the maintainer to investigate before publishing details.

## Deployment and secrets

- Never commit credentials, private keys, live infrastructure configuration or unredacted logs.
- Production credentials belong in the protected GitHub environment, not in source files or repository variables.
- Do not test against the live website without authorization.
- The production website is static; the local TinaCMS editor is not published.
- Production publication requires the exact public artifact from a successful full CI run on `main`. Never introduce an independent path that bypasses validation.
- A draft in this public Git repository is not confidential, even if excluded from the generated website.

The tracked-tree check is a small preventive guard, not a substitute for a dedicated secret scanner or a security audit. If a secret is committed, revoke or rotate it promptly; removing it from the latest revision is not sufficient.

## Dependency advisory review

Run `npm run audit:dependencies` locally or inspect the corresponding required CI step. The audit queries the public npm registry using the committed lockfile, explicitly including development, optional and peer-installed packages. It does not install, execute or modify dependencies. The JSON report and counts are printed to the run log. Initial rollout is report-only for advisory findings, not a declaration that all dependencies are safe; an unavailable audit service, invalid report or command failure fails CI. Review each finding and its build-time exposure, prioritize critical/high issues, and choose a blocking policy after the initial review. Do not use `npm audit fix --force`, blanket overrides or suppress advisory findings to get a green check. Check GitHub Dependabot security alerts separately. npm advisory data is not a comprehensive vulnerability or supply-chain integrity audit.
