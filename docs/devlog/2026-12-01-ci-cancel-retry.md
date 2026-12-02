## 2026-12-01 — Keep moving retries a cancelled CI run; the test shares get 30 minutes (build/ci-timeout-retry, ADR-ci-cancel-retry)

**What changed.** `ci.yml`'s test shares time out at 30 minutes (was 20). Keep moving (`scripts/keep-moving.mjs`)
reads a run that ended cancelled or timed out as `cancelled`, not `red`: an up-to-date PR gets CI dispatched
again, a behind one is updated as if green, twice per head commit at most. `keep-moving.yml` now wakes on a
cancelled CI run too. `tests/movecheck.mjs`: 4 new cases, 5 new CI-state checks, the timeout and the wake-up.

**Why.** The owner asked why auto-merge needed them to keep telling chats to merge. #285's run was cancelled
by share 4 hitting the 20-minute limit (share 4 takes 10-16 minutes; shares 1-3 7-13), and the bot treated
that as a failed test and skipped the PR for good.

**Checked.** `node tests/movecheck.mjs .` green; `node scripts/keep-moving.mjs --dry` on the live PRs listed
#285 as a rerun and #283 / #286 as next, #280 in flight.

**Next / open.** Once this merges, each open PR needs one `gh pr update-branch` by a person (the bot's token
cannot push a workflow change into a branch). Share 4 is the slowest; balancing the shares in
`tests/run.mjs` would shorten every PR's wait. The queue is still one PR at a time (~10-16 minutes each).
