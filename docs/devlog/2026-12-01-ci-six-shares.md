## 2026-12-01 — CI runs the tests in six shares (build/ci-six-shares, ADR-ci-six-shares)

**What changed.** `ci.yml`'s test matrix is `1/6` … `6/6` (was four shares); share 1 still builds. The notes
that said four (ci.yml's header, keep-moving.yml, `tests/run.mjs`'s bossmotion comment, CLAUDE.md) say six.

**Why.** The owner asked how to make PR merges smoother. PRs merge one at a time, each waiting for its CI,
and a CI run lasts as long as its slowest share: 2421 s of tasks in four shares, 1503 s in six (`node
tests/run.mjs . --list --shard 1/6`). Actions minutes are free on this public repository.

**Checked.** The six-share deal is even to within 1 %; `npm test -- --only movecheck,gatecheck,changelogcheck`.

**Next / open.** Measure the first six-share runs (shares' minutes) against the ~13 minutes of four. Open PRs
need one `gh pr update-branch` after this merges (a workflow change).
