## ADR-ci-cancel-retry — A cancelled CI run is retried, not read as red; the test shares get 30 minutes (2026-12-01)

**Context.** The owner kept asking chats to "continue merging" although Keep moving (ADR-325) and auto-merge
were on. On 2026-12-01 #285 sat BLOCKED: its dispatched CI run ended *cancelled*, not failed. Shares 1-3
passed in 7-11 minutes; share 4 ran into the job's `timeout-minutes: 20` and was cancelled, so
`test-and-build` failed. Share 4 takes 10-16 minutes on a normal runner (measured over the last ~25 CI
runs; the comment in ci.yml still said "about 6 minutes"), so a slow runner tips it over. Keep moving's
`ciState` read the cancelled run as `red`, and a red PR is "left to its author": no one was coming, and the
PR waited until a person noticed. Keep moving also ignored a `workflow_run` that ended cancelled, so even the
wake-up was dropped.

**Decision.**
- `ci.yml`: the test shares get `timeout-minutes: 30` (was 20), still far below GitHub's 6 hours, so a hung
  test is still stopped. `movecheck` holds it at 30 or more.
- `scripts/keep-moving.mjs`: a head commit whose newest real CI run ended `cancelled` or `timed_out` is in a
  state of its own, `cancelled`. Up to date: CI is dispatched on it again (no update needed; these go before
  the behind ones). Behind: it is updated like a green one (the update starts a fresh run anyway). At most
  `CANCEL_RETRIES` (2) cancelled runs per head commit are retried; after that it is skipped like a red one
  ("needs a look"). A failed run is still red and still left to its author.
- `keep-moving.yml`: a CI run that ended cancelled wakes the bot (only `skipped` is ignored now). A run
  cancelled because a newer push superseded it costs one short job that finds the newer run running.

**Consequences.** A slow runner no longer parks a PR until someone asks. A person who presses Cancel on a
run sees the bot start it again (twice at most per commit); to stop a PR, use the `hold` label or a draft,
as before. Merging this PR changes files under `.github/workflows/`, which the bot's token may not push into
a branch: the open PRs need one `gh pr update-branch` by a person afterwards (the bot comments when it hits
one). Not solved here: share 4 is the slowest by ~5 minutes (the shares are dealt unevenly; rebalancing
`tests/run.mjs --shard` would cut the wait per PR), and the merge queue stays one PR at a time (`strict`
kept, ADR-325).
