# docs/roadmap/ — one file per new ROADMAP section

A new section (a milestone, the follow-ups a PR leaves open) is a file here, not a block added near the
top of `docs/ROADMAP.md` (ADR-history-fragments). Ticking or editing a box that is already in
`docs/ROADMAP.md`, or one in a file here, is done in place: those edit one line and rarely conflict.

- **Name:** `docs/roadmap/<YYYY-MM-DD>-<slug>.md`.
- **First line:** a `## ` heading, as the sections in `docs/ROADMAP.md` have: `## <title> (<date>, <branch>,
  ADR-...)`. No milestone number is needed (`M1.106` was claimed twice by parallel PRs).
- Then the checklist: `[x]` done · `[~]` in progress · `[ ]` planned.

`npm run history -- roadmap` prints them newest first. `docs/ROADMAP.md` + this folder is the roadmap.
