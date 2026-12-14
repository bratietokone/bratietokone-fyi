# Contributing

Issues and focused pull requests are welcome. For substantial architectural, content or visual changes, open an issue or discuss the proposal before implementation.

## Development

- Use the Node.js version in `.nvmrc` and install dependencies with `npm ci`.
- Read [README.md](README.md), [AGENTS.md](AGENTS.md), and the [architecture baseline](docs/architecture.md).
- Preserve the Widget Registry, content schema and locale boundaries.
- Keep changes focused and include relevant tests.
- For content, use the existing locale directories and translation keys. A translation is not required for every publication.

Before submitting a pull request, run the relevant checks from the [quality gate](AGENTS.md#quality-gate) and [testing guide](docs/testing.md). At minimum for changes to application code or dependencies, validate the tracked tree, locked dependency audit, Tina schema, widget inventory and static build; run relevant offline and browser regressions. Every PR must pass the full required `validate` CI at its current revision. Do not update visual references or security exceptions just to make CI pass. Document tests not run and limitations. Merge only with maintainer approval.

Stage new files before running the tracked-tree check. Do not include generated files, deployment credentials, private configuration, unpublished personal data or third-party assets without permission.

## Licensing

By contributing material you have the right to submit, you agree to license it under the applicable license described in [LICENSES/README.md](LICENSES/README.md). Identify third-party material, its origin and license. Do not submit reserved brand or third-party material without authorization.

For security vulnerabilities, follow [SECURITY.md](SECURITY.md).
