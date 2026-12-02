## ADR-ci-cancel-retry — A hung test is killed and named; a cancelled CI run is retried, not read as red (2026-12-01)

**Context.** The owner kept asking chats to "continue merging" although Keep moving (ADR-325) and auto-merge
were on. On 2026-12-01 #285, #287 and this PR (#290) sat BLOCKED the same way: test share 4 ran into the
job's `timeout-minutes` (20; 30 on #290) and was cancelled, so `test-and-build` failed. Shares 1-3 took
7-13 minutes. Share 4 takes ~13 minutes when it passes, and a rerun of the very same #285 commit passed in
12.7, so it is not slowness: some task in share 4 hangs now and then. GitHub keeps no log for a job that
hits its time limit, and `tests/run.mjs` had no per-task limit, so nothing said which task. On top of that,
Keep moving's `ciState` read the cancelled run as `red`, and a red PR is "left to its author": no one was
coming, and the PR waited until a person noticed. Keep moving also ignored a `workflow_run` that ended
cancelled, so even the wake-up was dropped.

**Decision.**
- `tests/run.mjs` (CI only): a task running past `HANG_LIMIT(est)` (twice its usual seconds, 5 to 20
  minutes) is killed, printed as `HUNG` with its output, and run once more. A second hang or a failure
  fails it; a pass lets the run go green, and the summary still lists the hang as a `##[warning]`, so the
  task can be found and fixed. Not on the owner's machine, where tasks queue at low priority and run slower.
- `ci.yml`: the test shares get `timeout-minutes: 45` (was 20), room for one kill and rerun; it still stops
  a run that hangs outside a task. `movecheck` holds it at 30 or more.
- `scripts/keep-moving.mjs`: a head commit whose newest real CI run ended `cancelled` or `timed_out` is in a
  state of its own, `cancelled`. Up to date: CI is dispatched on it again (no update needed; these go before
  the behind ones). Behind: it is updated like a green one (the update starts a fresh run anyway). At most
  `CANCEL_RETRIES` (2) cancelled runs per head commit are retried; after that it is skipped like a red one
  ("needs a look"). A failed run is still red and still left to its author.
- `keep-moving.yml`: a CI run that ended cancelled wakes the bot (only `skipped` is ignored now). A run
  cancelled because a newer push superseded it costs one short job that finds the newer run running.

**Consequences.** A flaky hang no longer parks a PR until someone asks, and the next one names its task in
the log (search a run for `HUNG`); the hang itself is not fixed here. A person who presses Cancel on a run
sees the bot start it again (twice at most per commit); to stop a PR, use the `hold` label or a draft, as
before. Merging this PR changes files under `.github/workflows/`, which the bot's token may not push into a
branch: the open PRs need one `gh pr update-branch` by a person afterwards (the bot comments when it hits
one). The merge queue stays one PR at a time (`strict` kept, ADR-325).
