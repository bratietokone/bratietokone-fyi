# Static-site deployment

Production uses a static Astro build served by Nginx on a VPS. TinaCMS is a local editor, not a public server-side CMS. This guide contains examples only; keep actual infrastructure details and private operational notes outside the public repository.

## Deployment contract

- Push to `main` or manually run the [CI workflow](../.github/workflows/ci.yml) from `main`. The reusable [deployment workflow](../.github/workflows/deploy.yml) has no separate push or manual trigger.
- Deployment is disabled unless the repository variable `PRODUCTION_DEPLOY_ENABLED` is `true`. Leave it unset during migration. The source does not establish the current variable or environment settings. The verified PR #38 run skipped deployment; this is a guide, not evidence that the actual VPS publication path has been tested.
- Configure a GitHub environment named `production`, restricted to branch `main`. Store deployment credentials as environment secrets.
- The required `validate` job uses Node.js from `.nvmrc`, `npm ci`, tracked-file checks, offline workspace/route/audit tests, the mandatory live dependency policy, TinaCMS and AstroWind checks, a sanitized production build, public browser checks, isolated CMS tests and fixed functional/visual regression checks. It has read-only repository access and no production environment or credentials.
- Only after the entire validation succeeds on `main`, and deployment is explicitly enabled, does CI upload the already-tested public static output as a run-scoped artifact (one-day retention, hidden files excluded). The deployment job depends on successful `validate` and receives its exact artifact ID. A separate runner checks that artifact and publishes using the `production` environment. It never checks out source, installs npm dependencies, rebuilds or executes the artifact.
- Immediately before publication, the runner verifies that its commit is still the current `main` head. Superseded reruns fail without reaching the SSH step. Main workflows and production publishing are serialized and a new push does not automatically cancel an active rsync. This check is not a transactional lock on the Git branch: a push may still occur during publication, and a later successful CI will publish the newer version.
- The artifact is intended to contain public website files only. Do not put credentials, private content or source backups in `public/` or `dist/`.
- Only `dist/` is published to the fixed document root `/var/www/html/`. The local TinaCMS admin is removed from the output and excluded from rsync. Existing remote admin files are removed. ACME challenges remain protected.
- The workflow does not modify Nginx configuration, DNS, TLS configuration or system packages; it needs no root access.
- The deployment is an in-place rsync, not an atomic release switch. Back up the website before first publication.

**Important:** verify that the fixed document root belongs exclusively to this site. `rsync --delete` can remove unrelated files. Do not change the destination without reviewing the workflow.

## VPS preparation

Use a dedicated unprivileged SSH account, with no sudo permissions, and grant access only to the required website files. Check ownership and any existing shared directory before making changes. Do not change ownership of the ACME challenge directory.

Create a new dedicated Ed25519 key on your own workstation; keep the private key outside the repository:

~~~sh
ssh-keygen -t ed25519 -f ~/.ssh/site-actions -C 'site-github-actions' -N ''
~~~

Install only its public key for the deployment account. Configure SSH restrictions appropriate to the deployment method; for example, the authorized_keys `restrict` option disables forwarding and PTY allocation but does not restrict which commands the account can run. Verify the account's effective filesystem permissions and access. Keep the prior credential valid until the replacement has been tested.

Use a separately trusted administrative session or provider console to obtain the server's SSH host-key fingerprint:

~~~sh
sudo ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub
~~~

On the workstation, obtain the host key using the actual server address locally. This example hostname is a placeholder:

~~~sh
ssh-keyscan -t ed25519 deploy.example.com > /tmp/site-known-hosts
ssh-keygen -lf /tmp/site-known-hosts
~~~

Compare fingerprints using the trusted source. Never disable strict host-key checking or blindly trust ssh-keyscan.

## GitHub configuration

In Settings → Environments → production, restrict deployment to `main` and configure the following environment secrets. Use actual values in GitHub only; never commit them.

| Secret | Value |
| --- | --- |
| DEPLOY_SSH_KEY | Full dedicated private key |
| DEPLOY_KNOWN_HOSTS | Verified known_hosts contents |
| DEPLOY_HOST | Actual server hostname or IPv4 address |
| DEPLOY_USER | Dedicated SSH username |

Set repository variable `PRODUCTION_DEPLOY_ENABLED=true` only after the environment and VPS have been configured and the previous repository's automated deployment has been disabled. Prefer an initial manual run of CI from `main`. All checks must pass before publishing. Verify the site and confirm the old credential is revoked after successful migration.

Environment protection features depend on repository visibility and GitHub plan; configure branch restrictions before enabling a public repository's deployment.

Never print secret values or upload deployment logs containing private information. GitHub masks registered secrets on a best-effort basis, not as a substitute for safe logging.

## Troubleshooting

If deployment is skipped, check the selected branch, the opt-in variable and the result of `validate`. If an artifact has expired or the revision is superseded, run full CI again on current `main`. For SSH failures, verify the account permissions, key and trusted host fingerprint. For build failures, reproduce the CI checks locally. Keep production credentials out of support requests.
