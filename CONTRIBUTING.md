# Contributing

Issues and focused pull requests are welcome. For substantial architectural, content or visual changes, open an issue or discuss the proposal before implementation.

## Development

- Use the Node.js version in `.nvmrc` and install dependencies with `npm ci`.
- Read [README.md](README.md) and [AGENTS.md](AGENTS.md).
- Preserve the Widget Registry, content schema and locale boundaries.
- Keep changes focused and include relevant tests.
- For content, use the existing locale directories and translation keys. A translation is not required for every publication.

Before submitting a pull request, run:

~~~sh
node scripts/check-public-tree.mjs
npm run tina:check
npm run astrowind:check
npm run build
~~~

Stage new files before running the tracked-tree check. Do not include generated files, deployment credentials, private configuration, unpublished personal data or third-party assets without permission.

## Licensing

By contributing material you have the right to submit, you agree to license it under the applicable license described in [LICENSES/README.md](LICENSES/README.md). Identify third-party material, its origin and license. Do not submit reserved brand or third-party material without authorization.

For security vulnerabilities, follow [SECURITY.md](SECURITY.md).
