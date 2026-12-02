## 2026-12-01 — The light attack stops at fighting range (player/lunge-stop, ADR-lunge-stop)

**What changed.** `_lungeFor` (player.js) caps a swing's step at the gap to the foe's nearest hurt surface ahead
minus `lungeStand()` (lightStep.js, `?lungeStop=0|a|b`, default `a` 1.0 m). New scenario `duel lungestop`: mashed
from 1.8 m into a held duelist, 0.85 m centre to centre before, 1.54 m now, 9 hits of 10 swings.

**How it was found.** With the aim not pinned the test hero turned away from the boss and nothing reproduced;
locked on (as in play) the old step slid him round the body circle to 0.75 m.

**Next / open.** The owner tries `a` against `b` in a fight. The bosses' own steps into the hero are not touched.
Built on player/no-fight-stance (PR 287); rebase once it merges.
