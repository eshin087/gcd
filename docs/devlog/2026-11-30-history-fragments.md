## 2026-11-30 — The history docs, one file per entry (`claude/determined-kowalevski-790cf5`, ADR-history-fragments)

**Goal:** stop the doc conflicts that hit almost every PR. Of 66 merges in three days, 62 edited the top
of DEVLOG.md, 56 the end of DECISIONS.md, 55 the top of CHANGELOG.md [Unreleased] (and its count line),
49 the top of changelog.js, 47 the ROADMAP near its top; any two open PRs conflicted once one merged.

**Changed:** new entries are files: `changes/<date>-<slug>.md` (the CHANGELOG headline + `## What's new`
notes), `docs/devlog/<date>-<slug>.md`, `docs/adr/<slug>.md` (cited `ADR-<slug>`; the numbers end at 325),
`docs/roadmap/<date>-<slug>.md`; each folder has a README with the format. `scripts/history.mjs` reads
them for: the WHAT'S NEW module the dev server serves and the build bundles (`src/ui/whatsNew.gen.js`,
never on disk; changelog.js imports it dynamically and puts it at the top of LATEST); the checks
(`tests/changelogcheck.mjs`: fragments well formed, the big files closed, ADR numbers ≤ 325, every cited
`ADR-<slug>` has its file); the views (`npm run history [changelog|whatsnew|devlog n|adr|roadmap|check]`);
the release fold (`npm run history -- release x.y.z`). The CHANGELOG count line is gone (computed: 177 before this
one; main had two hand-kept lines by then, "one hundred and sixty" and "one hundred and seventy-two"). `tests/changed.mjs` maps the folders and `scripts/history.mjs`.
CLAUDE.md ("Keep history", "Releases"), GEMINI.md, README.md and ARCHITECTURE.md (WHAT'S NEW) say so.

**Verified:** see the PR: two scratch branches off main, each adding a change, a devlog entry, an ADR and
a roadmap section, merged into each other with no conflict (the old way conflicted). The release fold ran
on a scratch copy and `changelogcheck` passed after it. WHAT'S NEW in the dev server lists this change
first; `npm run build` bundles it.

**Open:** the PRs open today (253, 255, 239) still write into the closed files; `changelogcheck` tells
them where their entries go when they next update. A docs-only PR skips CI, so a malformed fragment in one
would surface in the next PR's check.
