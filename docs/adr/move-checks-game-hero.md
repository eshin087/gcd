## ADR-move-checks-game-hero — The move checks measure the hero the player sees (2026-12-10)

**Context.** The owner, 2026-12-10, of why gcd's animations keep needing another round: the checks an agent reads
after changing a move (`tests/integration/moveChecks.mjs`) were measuring the wrong hero. About a
hundred switches in `src/` take the browser's default only when `location` exists and the test suites' build
otherwise. The checks ran headless with no `location`, so the hero they measured wore the Tripo outfit raw (no
`TRIPO_FIX`, no segmented arm or grip solver, one bending part, 48 k triangles), on the old stance, arm and combo
clips (hit 3 `risingSlash`, hit 4 `straightThrust` instead of the game's `flipCut` and `straightThrustB`). A fix could
read well in the numbers and still look wrong in the game; only film caught it, round after round. Asked which of
five causes to fix, the owner put this one first ("yes start with step 1").

**Decision.** `moveChecks.mjs` gives the run a page address (`http://localhost:5173/` plus `--query`) before the game
is imported, so every switch takes what the game takes with a bare URL: the hero the player plays (75 k triangles,
three bending parts). `--query a=b` adds switches (a variant on top of the game's defaults), `--base-query` gives a
`--base` run its own (`--base . --query x=1 --base-query x=0`: one checkout, a switch on against off), `--headless`
measures the old way. The cast spread `all` saves records its build and is compared only with a run of the same
build. No other suite changes: `tests/run.mjs` keeps the test build, since one more object in a build draws more
uuids from the seeded `Math.random` and moves every seeded fight.

**Consequences.** The checks now see what the owner saw. First run, headless → game: the roll's largest one-frame
move 377 → 3019 (the sword's tip at 0.33 s, the end of the roll: the owner's 2026-11-30 note "the sword motion from
roll to getup doesn't follow"), the join from hit 3 into hit 4 `jumpV` 27 → 73 cm, the run's `wrist` 15° → 82° and
foot `slide` 0.26 → 0.71 m. Numbers from before this change (devlogs, ADRs quoting the checks) are headless numbers.
A hero-only run takes ~14 s instead of ~3 s (the full outfit is built). The provisional good set and any bars fitted
from the owner's ratings must be refitted on the game build.
