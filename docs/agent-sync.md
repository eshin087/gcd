# Starting a gcd task

From the checkout you intend to work in, read the startup line or run `npm run sync`.
It shows your HEAD, commits behind and ahead, the origin/main snapshot and the merge base.
A file overlap is a reason to read both diffs. Different lines of the same file can merge cleanly.

## New work

Run one of these from any gcd checkout with these scripts. Choose a short, unused name.

```sh
npm run worktree -- tail-pass --codex
npm run worktree -- arena-light --claude
```

The helper fetches main, then creates a new branch and folder from that exact commit.
It stops if it cannot refresh or the destination exists. It never copies edits from the calling checkout.
Use the printed path as your working directory. In Codex attach it to the chat with `attach_worktree`.
Read `CLAUDE.md` and `HANDOVER.md` there. Install dependencies there if needed.

- Codex uses `codex/<name>` in `$CODEX_HOME/worktrees/<name>/<repo>` (default home `~/.codex`).
- Claude uses `claude/<name>` in the primary checkout's `.claude/worktrees/<name>`.
- With no flag, a Codex thread ID selects Codex. Otherwise the default is Claude.
- Native worktree buttons and raw Git commands can bypass the helper. Check the starting commit before editing.
  Resume existing work where it is, including detached checkouts. Never reset someone else's changes.

## Pinned handoffs

Only when a handoff requires a particular commit, append `--base <sha>` to the creation command.
Use the SHA in the handoff's `BASE_COMMIT`. The commit must already exist locally.
The helper records the pin in the new checkout's private Git directory, even when the handoff lives elsewhere.
Sync skips a checkout with that marker or a `BASE_COMMIT` in its top folder.
To locate a private pin run `git rev-parse --git-path BASE_COMMIT` there.
Keep the marker until the owner releases the pin. A handoff directory by itself never freezes other worktrees.

## Reports and checks

- SessionStart in Claude and Codex runs the report once. Review and trust the hooks in your client when prompted.
  The report shows up to three paths. `npm run sync` lists them all.
- Reports reuse a successful main fetch for up to one minute across linked worktrees.
  A failed fetch is labelled STALE when an older snapshot exists. Retry with permission if the sandbox blocks Git metadata or network access.
- Before a PR run `npm run sync -- --check`. It requires a fresh fetch and successful comparison
  (exit 2 on failure). Pinned checkouts explicitly skip this comparison. Overlaps remain advisory.
- Resolve any integration manually on your own branch. The checker never merges, stashes, switches or resets.
  There is no scheduled job. The helper runs on Node with Git before dependencies are installed.

## Older checkouts

A reviewed copy of `scripts/gcd-sync.mjs` can live outside the repository. Run it from the old folder
in place of the npm commands, using its full path and the same options.

```sh
node "/path/to/gcd-sync.mjs"
node "/path/to/gcd-sync.mjs" worktree tail-pass --codex
```

For a personal SessionStart fallback use the absolute script path with
`--hook-for "<primary checkout>" .codex/hooks.json` in Codex or
`--hook-for "<primary checkout>" .claude/settings.json` in Claude.
It checks the registered worktree and common Git directory and stays silent in unrelated projects
and in checkouts that already have the corresponding project hook and helper.
Refresh that standalone copy manually after reviewing changes. To uninstall it, remove only its
SessionStart entries from the two personal settings files, then remove the copy.
