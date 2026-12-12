## 2026-12-10 — The move checks measure the hero the player sees (test/tripo-move-checks, ADR-move-checks-game-hero)

**Why.** The owner asked what actually causes gcd's animation problems; of the five causes found, the one that keeps
every other fix honest was that the move checks measured a hero no player sees. ~100 switches in `src/` read
`location` to pick the browser default; the checks ran with none, so the hero was the Tripo outfit raw on the old
stance, arm and combo clips. The owner: "yes start with step 1".

**What changed.** `tests/integration/moveChecks.mjs` sets a page address before importing the game (every browser
default on), with `--query` (extra switches), `--base-query` (the `--base` run's own switches) and `--headless`
(the old build); child and `--base` runs get the same flags; the saved cast records its build. Docs:
`moveChecks.README.md` ("Which hero"), the animate-move skill's cheat sheet.

**Verified.** A probe build: headless `TRIPO_FIX` false, arm segment off, 1 bending part, 48 k triangles; game build
true, on, 3, 75 k. Every hero move both ways (21 rows each, no failures): the roll's largest one-frame move 377 →
3019 (the sword tip at the end of the roll, 0.33 s), join 3 → 4 `jumpV` 27 → 73 cm, the run's wrist 15° → 82° and foot
slide 0.26 → 0.71 m. Those three are the next motion leads.

**Files:** `tests/integration/moveChecks.mjs`, `tests/integration/moveChecks.README.md`,
`.claude/skills/animate-move/checks-cheatsheet.md`, `tests/changed.mjs` (the move checks run no task; their harness runs tripohands), `docs/adr/move-checks-game-hero.md`.
**Tested by:** the checks themselves (opt-in; not in `tests/run.mjs`): `node tests/integration/moveChecks.mjs . hero`
and `--headless`.

**Next.** The owner's plan, 2026-12-10: (2) the arm solver fixed once in shared code (forearm twist, the soft
reach), measured with these checks; (3) the skinned body (`?tripoSkin=1`, branch `player/tripo-skin`, unpushed)
with the fills and linings removed. The good set and the ratings fit should be redone on the game build.
