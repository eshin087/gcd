## 2026-12-01 — A hung test is killed and named; Keep moving retries a cancelled CI run (build/ci-timeout-retry, ADR-ci-cancel-retry)

**What changed.** `tests/run.mjs` on CI kills a task that runs past twice its usual time (5-20 minutes), prints
it as HUNG and runs it once more; the summary lists every hang. `ci.yml`'s test shares time out at 45 minutes
(was 20). Keep moving (`scripts/keep-moving.mjs`) reads a run that ended cancelled or timed out as
`cancelled`, not `red`: an up-to-date PR gets CI dispatched again, a behind one is updated as if green, twice
per head commit at most. `keep-moving.yml` now wakes on a cancelled CI run too. `tests/movecheck.mjs`: 4 new
cases, 5 new CI-state checks, the timeout and the wake-up.

**Why.** The owner asked why auto-merge needed them to keep telling chats to merge. #285, #287 and #290 all
had share 4 run into the job's time limit (13 minutes when it passes; the same #285 commit passed in 12.7 on a
rerun), so a task there hangs now and then. GitHub keeps no log of such a job, and the bot treated the
cancelled run as a failed test and skipped the PR for good.

**Checked.** `node tests/movecheck.mjs .` green; `node scripts/keep-moving.mjs --dry` on the live PRs listed
#285 as a rerun and #283 / #286 as next. The watchdog on a scratch copy with a 0.2 s limit: the task was
killed, run again, killed again and failed with "hung twice", the summary naming it; at the real limits
`CI=1 node tests/run.mjs . --only changelogcheck,movecheck` passes.

**Next / open.** Find the hanging task: search the next share-4 log for `HUNG`. Once this merges, each open
PR needs one `gh pr update-branch` by a person (the bot's token cannot push a workflow change into a branch).
The queue is still one PR at a time (~13 minutes each).
