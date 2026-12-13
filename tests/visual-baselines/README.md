# Reviewed fixed-content visual baselines

The owner reviewed and approved these 22 public-site PNGs on 2026-12-13.
Source: [CI run 49151614033](https://github.com/bratietokone/bratietokone-fyi/actions/runs/49151614033), artifact 16692052353. Both candidate capture and repeatability comparison passed.

The manifest preserves the original CI provenance and SHA-256 of every PNG.
The required CI comparison builds the frozen reference data in
`tests/fixtures/visual/` using the current source, not the live editorial
content. Run `npm run test:visual` for standalone comparison or
`npm run test:visual:refresh` for explicitly reviewable candidates in
the reference Ubuntu/Chromium environment. Review and approve any new
images and manifest before committing. Optional real-site captures
never overwrite these baselines.
