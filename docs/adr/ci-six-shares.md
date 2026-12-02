## ADR-ci-six-shares — CI runs the tests in six shares, not four (2026-12-01)

**Context.** A PR merges only once `test-and-build` is green on a branch up to date with `main`, and Keep
moving (ADR-325) brings them up to date one at a time, so the PRs in line wait for each other's CI in turn.
A CI run lasts as long as its slowest share. With four shares, `tests/run.mjs --shard I/4 --list` dealt
2096 / 2051 / 2421 / 2421 s of tasks, and share 4 took ~13 minutes on a runner (2026-12-01), so five PRs
in line took over an hour. The repository is public, so GitHub Actions minutes cost nothing; each extra
share adds about a minute of runner setup (checkout, `npm ci`).

**Decision.** `ci.yml` runs six shares (`--shard 1/6` … `6/6`). The deal (longest task first, each to the
lightest share) gives 1495 / 1495 / 1501 / 1503 / 1494 / 1501 s, even to within 1 %, and each share's
slowest is ~38 % less than four shares' slowest. Share 1 still builds the release and store files. The
required check is still `test-and-build` alone, so branch protection does not change.

**Consequences.** About 5 minutes less per PR in line (an estimate from the task seconds; measure the
first runs). Six runners start per PR instead of four. The change touches `.github/workflows/`, so the open
PRs need one `gh pr update-branch` by a person after it merges (the bot's token may not push a workflow
change into a branch). Seven or eight shares would shorten it further, but the two longest single tasks
(~590 and ~430 s) set a floor near what six already reach.
