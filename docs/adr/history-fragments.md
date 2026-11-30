## ADR-history-fragments — The history docs are written one file per entry; new ADRs are named, not numbered (2026-11-30)
- **Context:** every PR must keep history (CLAUDE.md), and all of it went to the same five places: an
  entry at the top of `docs/DEVLOG.md`, an ADR at the end of `docs/DECISIONS.md`, a headline at the top
  of `CHANGELOG.md` → [Unreleased] plus the count line above it ("One hundred and seventy-two pieces of
  work since 0.4.0:", rewritten by every PR and already one short), the WHAT'S NEW entry at the top of
  `src/ui/changelog.js`, and a section near the top of `docs/ROADMAP.md`. Measured on `main` 2026-11-30:
  of 66 merges in three days, 62 edited the DEVLOG, 56 DECISIONS, 55 CHANGELOG, 49 changelog.js, 47 the
  ROADMAP. Any two open PRs conflicted as soon as one merged, and with the branch protection's
  up-to-date rule every PR was asked to "fix the conflicts and merge again". The ADR numbers collided
  too (ADR-314 and ADR-319 were each claimed by two PRs open at once), as did the ROADMAP's milestone
  numbers (M1.106, M1.107).
- **Decision:** new entries are files of their own, which never conflict: `changes/<date>-<slug>.md`
  (the CHANGELOG headline and, under `## What's new`, its WHAT'S NEW notes: one file, so the same title
  by construction), `docs/devlog/<date>-<slug>.md`, `docs/adr/<slug>.md`, `docs/roadmap/<date>-<slug>.md`.
  Each folder's README.md has the format. `scripts/history.mjs` reads them all.
  - **WHAT'S NEW** stays current with no generated file in the repo: `src/ui/changelog.js` imports
    `./whatsNew.gen.js` (a dynamic import, so a missing one is no error), which the dev server
    (`scripts/serve.mjs`) makes on each request and the build (`scripts/build.mjs`, an esbuild plugin)
    bundles; the changes lead the LATEST release, newest file first. Headless tests see only the
    entries written in the file; `tests/changelogcheck.mjs` reads the folder itself. The build fails if
    the newest change's title is missing from the bundle.
  - **The count** is computed (`npm run history -- changelog`; the release writes it under the
    version's heading). The hand-kept line is gone.
  - **ADR ids:** a new ADR is `ADR-<slug>`, its file `docs/adr/<slug>.md`. A name cannot be claimed
    twice without git seeing it (two PRs adding the same file conflict), and `changelogcheck` fails on
    an ADR number past 325 anywhere and on a cited `ADR-<slug>` with no file. ADR-001 – ADR-325 stay
    where they are and keep their numbers (code and docs cite them). Turned down: numbers kept and
    checked for uniqueness by a test (the up-to-date rule would catch a clash before the merge, but
    every agent picks the next free number, so clashes would stay routine and each one is a rename
    across code and docs); the PR's number (known only once the PR is open, and 255 is already an ADR
    number); a bot that numbers at merge (more machinery for a label).
  - **The big files are closed, not moved.** Their entries stay; `changelogcheck` fails if one gets a
    new entry at the top (DEVLOG.md, CHANGELOG.md [Unreleased], changelog.js LATEST: the top entry must
    stay the one it was at the close), an ADR number past 325, or a new `## ` section in ROADMAP.md (114
    at the close), and says where the entry goes. Moving 18 000 lines of DEVLOG and DECISIONS into files
    would conflict with every PR open against them, for no gain in conflicts after.
  - **The ROADMAP's boxes stay** in place: ticking one edits one existing line, and two PRs rarely tick
    the same one. What conflicted was the new section each PR added at the same spot; those are files.
  - **The release** (`npm run history -- release <x.y.z>`) folds `changes/` into `CHANGELOG.md` (a
    `## [x.y.z]` section with the count) and `src/ui/changelog.js` (the LATEST release becomes the
    version), bumps `GAME_VERSION` and package.json, and empties the folder. DEVLOG, ADR and ROADMAP
    files stay where they are for good.
- **Consequences:** two PRs that each keep history merge into each other with no conflict (shown on
  two scratch branches before this merged). Readers look in two places (the big file and its folder);
  `npm run history` prints either view. A PR that changes only docs or fragments skips CI (`ci.yml`'s
  docs-only rule), so a malformed fragment in such a PR is caught by the next PR's `changelogcheck`, as
  a stray CHANGELOG headline was before; the dev server serves the other entries meanwhile. The PRs
  open at the change (253, 255, 239) write into the closed files; they move those entries to
  fragments when they next update from main (the check's message says where).
