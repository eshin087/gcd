## ADR-lunge-stop — A swing's step stops at fighting range (2026-12-01)

### Context
Every swing steps forward (combat.js `lunge`; the light chain 0.55 - 0.8 m a hit). The step-in assist
(`REACH.assist`, `player.js _lungeFor`) lengthened it toward a foe within range but never shortened it, so a
mashed chain into a boss who stood his ground carried the hero round the boss's body circle and into him: 0.75 -
0.85 m centre to centre with a duelist (the body circles' sum is 0.87 m), faces drawn on top of each other. The
owner, 2026-12-01: "once gcd is in a good combat range, the light attack will stop pushing gcd into that weird
zone where they overlap each other".

### Decision
`_lungeFor` caps the step at the gap to the nearest hurt surface ahead (the assist's own search) minus
`lungeStand()` (lightStep.js `?lungeStop=0|a|b`: 0 / 1.0 / 1.4 m; default `a`, in the browser and headless). Out of
range nothing changes; closer than the stand he takes no step. Measured on the Ash Disciple held in place, the
chain mashed from 1.3 / 1.8 / 3 m: closest 1.3 - 1.6 m centre to centre (before 0.75 - 0.83), 9 - 11 hits of 10
swings either way. `duel lungestop` holds it.

### Consequences
Every swing that steps through `_lungeFor` (the light chain, the heavies without a dash) stops there; the dashes
(the cleave, the execution thrust) and the travelling cuts (the sprint slash) keep their travel. A boss who walks in
can still close the gap himself; the body circles keep them apart as before.
