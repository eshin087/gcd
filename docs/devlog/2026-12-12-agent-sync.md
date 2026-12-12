## 2026-12-12 — Check agent worktrees at startup (codex/agent-sync, ADR-agent-sync)

Claude and Codex now share a startup report and a fresh-main worktree command.
The helper supports explicit handoff pins and reports overlapping paths without merging.
Restored the history command that the startup checklist already names. Old checkouts can use
a standalone copy as described in the guide. Native worktree creation can still bypass the helper.

**Files:** `AGENTS.md`, `CLAUDE.md`, `.claude/settings.json`, `.codex/hooks.json`, `package.json`,
`scripts/gcd-sync.mjs`, `docs/agent-sync.md`, `tests/synccheck.mjs` and the test runner and selection rules.

**Tested by:** `npm test -- --only synccheck,changedcheck,changelogcheck`. The sync check creates temporary
Git repositories and exercises both layouts, pins, dirty paths, detached HEAD, locking and offline behavior.
