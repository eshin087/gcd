# docs/devlog/ — one file per DEVLOG entry

Every working session adds ONE file here instead of adding an entry at the top of `docs/DEVLOG.md`
(ADR-history-fragments). `docs/DEVLOG.md` holds the entries up to 2026-11-30 and takes no new ones.

- **Name:** `docs/devlog/<YYYY-MM-DD>-<slug>.md` (`2026-11-30-grove-cuts.md`).
- **First line:** `## <YYYY-MM-DD> — <title> (<branch>, ADR-...)`, the same date as the name. Then what an
  entry always held: the goal, what changed, decisions, verification, open issues / next steps.

Read the newest first: `npm run history -- devlog 5` prints the newest five (this folder's, then
`docs/DEVLOG.md`'s), or list this folder by name (the date leads).
