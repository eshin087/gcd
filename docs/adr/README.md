# docs/adr/ — one file per architecture decision record

New ADRs are files here, not entries appended to `docs/DECISIONS.md` (ADR-history-fragments). The
numbered ADRs end at ADR-325 and stay in `docs/DECISIONS.md` (code and docs cite them; they are never
renumbered). Numbers collided whenever two PRs were open at once; a name cannot.

- **Name and id:** `docs/adr/<slug>.md` is cited everywhere as `ADR-<slug>` (lower case, dashes, starting
  with a letter: `docs/adr/grove-air-pulse.md` is ADR-grove-air-pulse). Pick a slug that names the
  decision; two PRs choosing the same one is a visible git conflict, not a silent clash.
- **First line:** `## ADR-<slug> — <title> (<YYYY-MM-DD>)`. Then the template the old ones use:
  **Context** · **Decision** · **Consequences** (supersede an old ADR in a new one; do not rewrite it).

`npm test` (`changelogcheck`) fails on an ADR number past 325 anywhere, and on an `ADR-<slug>` cited
anywhere without its file here. `npm run history -- adr` lists them newest first; `npm run history --
adr <slug>` prints one.
