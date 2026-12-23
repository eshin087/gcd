# gcd

Read `CLAUDE.md` and `HANDOVER.md` in this checkout and follow the project rules.
Run `npm run sync` at startup unless the session hook already reported for this checkout.
Review overlaps before editing. Keep merges manual and leave the root checkout alone.

For a new task run `npm run worktree -- <name> --codex`, then attach the printed path
to this chat and work there. For a handoff with a required starting commit, append
`--base <sha>`. Preserve existing work when resuming, including detached worktrees.
See [the worktree guide](docs/agent-sync.md) for older checkouts and failed fetches.

## Motion Lab for Codex and Claude (including Opus)

For new, existing and resumed Motion Lab reviews of character art, animation or effects, read `scripts/motion/README.md` and run `node scripts/motion/template.mjs` before editing and again before handoff. Use the current files even if the conversation references an older copy. If missing, locate the current Motion Lab checkout or fetch the updated branch without discarding local work. Apply this only to review work. Routine setup, builds and unrelated tasks do not require an animation audit.

Template, control, guide, review page and PR maintenance alone never triggers the gcd-abyss-animation skill, including when comparing spell effects or character art references. Use that skill only for actual character motion or rig work or when explicitly requested.
