# changes/ — one file per CHANGELOG headline and its WHAT'S NEW entry

Every PR that changes the game adds ONE file here instead of editing `CHANGELOG.md` → [Unreleased] and
`src/ui/changelog.js` (ADR-history-fragments). Files never conflict; the old shared lists did on every
merge.

- **Name:** `changes/<YYYY-MM-DD>-<slug>.md`, the date the work is dated, the slug lower case with dashes
  (`2026-11-30-grove-cuts.md`). The date is the WHAT'S NEW entry's date.
- **First line(s):** the CHANGELOG headline exactly as `CHANGELOG.md` has them: `- **Title** (date, ADR-...).
  *Added:* ... *Changed:* ... *Fixed:* ... *Removed:* ...`, continuation lines indented two spaces.
- **Then `bump: patch`, `bump: minor` or `bump: major`**, on a line of its own: how far this moves the version
  (ADR-auto-version). `patch`: a fix, polish, tuning. `minor`: something new to play (a boss, a level, a
  technique, a feature). `major`: only when the owner says so. Files dated before 2026-12-31 may lack it.
- **Then `## What's new`:** the player-facing notes, one `- ` line each (a note may wrap onto lines indented
  under it). Plain text: no markup (no backticks or asterisks), no ADR, no URL. The title is the
  headline's.

```markdown
- **The parry knocks the blade away** (2026-11-30, ADR-307; `?parryMove=b`, the owner's pick). *Changed:*
  the parry meets the blow in front of him, steps in and beats it down and away.
bump: patch

## What's new
- A parry now looks like one: gcd meets the blade in front of him and beats it away.
- It plays exactly as before: only the motion changed.
```

The game lists these at the top of WHAT'S NEW (newest file first): the dev server and the build serve
them as `src/ui/whatsNew.gen.js` (`scripts/history.mjs`; no such file is in the repo). `npm run history --
changelog` prints them by release with the counts. Files stay here for good: the release tags say which
version each came in, so never rename one that is released (it would count as a new change). `npm test`
(`changelogcheck`) checks every file.
