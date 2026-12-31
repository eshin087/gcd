- **The version number keeps itself up to date** (2026-12-30, ADR-auto-version). *Added:* a `bump:` line in every
  change file; Deploy live tags the release, writes its GitHub Release and shows its number on the site; a
  checkout of `main` shows the version to come (`0.5.0-dev.7`). *Changed:* WHAT'S NEW lists changes by release.
  *Removed:* `npm run history -- release`.
bump: minor

## What's new
- The version on the title screen now moves with every update.
- WHAT'S NEW groups the changes by the version they came in.
