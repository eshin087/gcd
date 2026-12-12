# gcd

Read `CLAUDE.md` and `HANDOVER.md` in this checkout and follow the project rules.
Run `npm run sync` at startup unless the session hook already reported for this checkout.
Review overlaps before editing. Keep merges manual and leave the root checkout alone.

For a new task run `npm run worktree -- <name> --codex`, then attach the printed path
to this chat and work there. For a handoff with a required starting commit, append
`--base <sha>`. Preserve existing work when resuming, including detached worktrees.
See [the worktree guide](docs/agent-sync.md) for older checkouts and failed fetches.
