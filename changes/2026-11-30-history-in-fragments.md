- **The history docs are written one file per entry** (2026-11-30, ADR-history-fragments). *Changed:* a PR
  no longer adds its entry at the top of `CHANGELOG.md`, `src/ui/changelog.js`, `docs/DEVLOG.md`,
  `docs/ROADMAP.md` or the end of `docs/DECISIONS.md`, where any two open PRs conflicted: each entry is a
  file in `changes/`, `docs/devlog/`, `docs/adr/` or `docs/roadmap/`. WHAT'S NEW reads `changes/` through
  the dev server and the build (`scripts/history.mjs`). The [Unreleased] count is computed (`npm run
  history -- changelog`), new ADRs are named (`ADR-<slug>`), and `npm run history -- release <x.y.z>`
  folds the changes into a version. The big files keep their entries and take no new ones (`npm test`
  says where an entry goes).

## What's new
- Behind the scenes: each change's notes are now kept in a file of their own, so updates reach the site
  with fewer hold-ups.
