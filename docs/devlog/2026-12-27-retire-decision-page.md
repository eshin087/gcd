## 2026-12-27 — The decision page is retired: reviews are Motion Lab reviews (claude/retire-decision-page, ADR-motion-lab-reviews)

**Goal.** The owner, sending back their notes on the eleven redesigned arenas (a decision page): "next time use motion lab
template. deprecate the old decision template".

**What changed.** Words only, nothing in the game and no code.
- `CLAUDE.md`: the rule "Hand every comparison over as a decision page" is now "Whatever the owner must look at and judge goes
  in a Motion Lab review". What the owner had taught the old page stays in it.
- The `animate-move` skill sends its result to the lab; `scripts/moves/README.md` marks `decide.mjs` as retired.
- ADR-motion-lab-reviews is new; ADR-review-pages says what replaced it.
- Outside the repo, the tool `Custom Scripts/decision-page` says the same in its README and warns when it is run.

**Why the script stays.** Old specs and the devlog entries that name it can still be opened.

**Files:** `CLAUDE.md`, `.claude/skills/animate-move/SKILL.md`, `scripts/moves/README.md`, `docs/adr/motion-lab-reviews.md`,
`docs/adr/review-pages.md`.

**Tested by:** `npm run history -- check` and `changelogcheck` (the formats of these files); nothing in the game to test.

**Next.** The arenas' second round is the first review of a place, not of a motion, in the lab
(`docs/roadmap/2026-12-26-living-arenas.md` on its branch).
