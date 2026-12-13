# Security policy

## Reporting a vulnerability

Please use GitHub's private vulnerability reporting feature (Security → Report a vulnerability) when it is available. If it is not available, request a private reporting channel from the maintainer without disclosing vulnerability details in a public issue or pull request.

Include a description, affected revision, reproduction steps and impact. Do not include live credentials or unnecessary personal information. Please allow the maintainer to investigate before publishing details.

## Deployment and secrets

- Never commit credentials, private keys, live infrastructure configuration or unredacted logs.
- Production credentials belong in the protected GitHub environment, not in source files or repository variables.
- Do not test against the live website without authorization.
- The production website is static; the local TinaCMS editor is not published.

The tracked-tree check is a small preventive guard, not a substitute for a dedicated secret scanner or a security audit. If a secret is committed, revoke or rotate it promptly; removing it from the latest revision is not sufficient.
