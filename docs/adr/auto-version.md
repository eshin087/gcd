## ADR-auto-version — The version is worked out from the changes, and Deploy live cuts the release (2026-12-30)

- **Context:** the game said v0.4.0 from 2026-11-02 on, through more than 300 merges: the number moved only when
  someone ran `npm run history -- release X.Y.Z` in a PR, and no one did. The owner: every merge should
  move it, with no step of theirs, by the industry's practice.
- **Decision:**
  - **Semantic Versioning, sized by the PR.** Each file in `changes/` says `bump: patch | minor | major` (the way
    Changesets does). `changelogcheck` fails on a file dated from 2026-12-31 without it; an older one is a patch.
  - **The number is worked out, never stored on `main`** (`scripts/version.mjs`): the newest `v*` tag behind HEAD,
    moved by the biggest bump of the change files that are not in that tag. While changes wait it is a
    pre-release, `0.6.0-dev.7`. Membership is by the tag's own list of files, not by dates, so a PR that
    waited a week counts in the release it really came in.
  - **A release is a deploy** (`scripts/release.mjs`, run by Deploy live): it tags main's commit, and points
    `live` at that commit plus one that adds `release.json` (the version, main's commit, which files came in
    which release), in one atomic push. Vercel clones with no tags, so the site reads that file. Then the
    GitHub Release, with the players' notes. `live` is no longer the very commit of `main`, but its child.
  - `package.json` and `GAME_VERSION` read `0.0.0-dev`, and `npm run history -- release` is gone.
- **Turned down:** a bot commit on `main` after each merge (it has to pass the branch protection and puts every
  open PR behind); a number in each PR (parallel PRs conflict on it); a plain count of changes (it cannot
  tell a boss from a fix); a release on every merge (the owner deploys on a button, to keep Vercel's cost
  down: ADR-319).
- **Consequences:** `changes/` is never emptied, and a released file must keep its name. `v*` tags are the record:
  none is made, moved or deleted by hand. A checkout with no tags says `0.0.0-dev`; so does a Vercel preview.
  A deploy with no new change file keeps its number, and a second press on the same main builds nothing.
  1.0 stays the owner's word (`bump: major`).
