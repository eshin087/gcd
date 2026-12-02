## ADR-handover — HANDOVER.md: one digest of what is deliberate, read first every session (2026-12-01)

- **Context:** the owner wants every session to start from the project's memory of the game itself: design
  decisions, numbers tuned on purpose and "don't change this back" notes, with the WHY, so a fresh session
  does not "fix" a deliberate choice. The why already existed, but spread over 325 numbered ADRs, ~40 ADR
  files, a 6,800-line DEVLOG and its fragments, and (for many owner picks and scrapped attempts) only in one
  machine's private agent memory, which a guest agent or a fresh machine never sees. Per-change history
  already lives in `docs/devlog/` as one file per entry (ADR-history-fragments), chosen because parallel PRs
  appending to one shared file conflicted on every merge.
- **Decision:** `HANDOVER.md` in the repo root is a curated DIGEST, edited in place, not a log: grouped by area,
  one line per standing decision (what, why, ADR, the switch that keeps the other options, the test that
  guards it), tagged like ANIMATION.md (ADR-303) plus **[tuned]** and **[scrapped]**, a "scrapped: do not
  revive" list and a "tuned on purpose" table. It was seeded from the agent memory and the ADRs. CLAUDE.md's
  start-of-session checklist reads it first (step 0) and its history rule adds a fifth item: a PR that makes,
  moves or reverses such a choice edits its line. Every devlog entry gains `**Files:**` and `**Tested by:**`
  lines. Standing working rules (sync, test, film, PRs) stay in CLAUDE.md, so the handover stays about the
  game. GEMINI.md points guests at it too.
- **Consequences:** one shared file again, but edited by few PRs and only on their own line, so conflicts are
  rare and small (the per-change log stays in fragments). Its value depends on being kept short and true: a
  reversed pick is deleted, not stacked. Owner taste that lived only in private memory is now public in the
  repo (no outside works are named in it, per the legal pass).
