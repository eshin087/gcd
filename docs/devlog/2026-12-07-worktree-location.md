## 2026-12-07 — Worktrees live in .claude/worktrees only (docs/worktree-location)

The owner found nine worktrees beside the checkout (`gcd-ci-savings`, `gcdAbyss-killfx`, ...), several GB,
made by agents that ran `git worktree add` with a sibling path. CLAUDE.md said when to remove a worktree but
not where to make one. It now says: only `.claude/worktrees/<name>` (git-ignored), never beside the repo, in
the session scratch folder or in another tool's folder.

Cleaned the same day: the merged or clean worktrees (the sibling ones and the merged `.claude/worktrees`
ones), the finished `.claude/*-review` folders, `dist/`, and about 20 GB of old session scratch. Left alone:
worktrees with uncommitted work, and the owner's other projects next to the repo.

**Files:** `CLAUDE.md` (the "Go easy on the owner's PC" bullets).
**Tested by:** docs only; nothing automated covers it.
