# Recovering a local TinaCMS edit

A “Save Failed” message does not establish whether the write reached disk. A request can stop before it reaches Tina or lose its confirmation after the file was saved. Do not retry immediately.

1. Copy any unsaved form text somewhere private before closing or reloading the editor.
2. Check the exact source file on disk and inspect its Git diff. For a tracked page, for example:

   ```bash
   git status --short -- src/content/pages/en/example.md
   git diff HEAD -- src/content/pages/en/example.md
   ```

   Also read the file if the diff is empty. Git does not show the contents of an untracked file in that diff. Do not use the preview alone to decide whether the file was saved.
3. Reopen the document. If the intended data is already on disk and the editor shows it, do not submit it again. If it is not, reapply only the missing edits from your private copy, then confirm the resulting file and preview.
4. To discard just the unwanted version, stop the local editor and back up the current file outside the repository. Identify the known-good commit containing the file. Compare before restoring:

   ```bash
   git diff <known-good-commit> -- src/content/pages/en/example.md
   git restore --source=<known-good-commit> -- src/content/pages/en/example.md
   git status --short
   ```

   Replace the placeholders before running the commands. The restore overwrites that working-tree file; it leaves staged changes alone. If the file contains unrelated changes you want to keep, do not restore the whole file: save a separate copy and reconcile the changed fields. Do not use a whole-tree restore or reset. New files that were never committed require a backup.
5. Start with `npm run local`, reopen the document and check the preview. If a change rewrote references in other documents, inspect those paths separately before restoring anything else.

The browser suite rehearses both request outcomes on synthetic pages and restores one tracked page while preserving a separate pending edit. It does not simulate interruption in the middle of a filesystem write or prove atomic recovery for linked changes.


## If you need only one setting back

  Use the same disk-first check for settings. For example, global theme settings
  live at `src/config/theme/theme.json`. If you want to undo the default mode but
  keep newer palette changes, do not restore the whole file. Stop the editor,
  back up the JSON file, compare it with a known-good version and replace only
  the unwanted value. Review the diff before starting Tina again. Reopen Theme
  settings and check that the preview uses the recovered mode and still shows
  the newer palette. The isolated suite exercises both fresh process starts:
  first after the lost confirmation, and again after the one-field recovery.
