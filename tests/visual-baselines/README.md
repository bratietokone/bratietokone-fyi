# Reviewed public visual baselines

This directory is intentionally empty of images during bootstrap. The
first CI capture produces candidates, not approved screenshots.

Copy the 22 reviewed PNGs and their matching `manifest.json` from the
public visual candidate artifact into this directory. Review every image
before committing. Keep this directory out of capture/update commands.
After installing the baseline, switch the existing CI step to
`npm run test:visual:built` (see docs/testing.md). A missing or modified
baseline must fail comparison, not silently generate a replacement.
