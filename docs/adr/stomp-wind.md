## ADR-stomp-wind — The Hauler's Stomp winds up heavier (2026-12-05)

**Context.** PR 306 (ADR-combat-standard) made the Hauler's Stomp its black blow: the knee pulled up and held 0.4 s
longer for a 1.45 s charge. The owner watched it on the decision page and answered "Change it: make the wind up
animation more scarier and epic" (2026-12-04). The bar is the Long Walk's drawn bow (ADR-combat-standard, `?lwWind=a`).
Today's wind-up was one knee lift and a small arm spread, held. The robot's hips rose 0.28 units with the standing
leg straight, so the standing foot floated about 0.10 m off the road through the whole hold.

**Decision.** Three wind-ups on the same timing went behind `?stompWind=0|a|b|c` (`src/entities/enemies/hauler/moves.js`,
`STOMP_WIND`). The owner picked **a, heavier** (2026-12-05), and it is the default:
- 0 - 0.3 s: it sinks its weight into both legs, hunched, with its head down at the hero;
- 0.3 - 0.9 s: the right knee comes up higher (the foot at ~0.9 m against 0.67 m before), the shin folds up under
  it, the chest arches back and the arms open wide;
- 0.9 - 1.42 s: the hold creeps higher;
- 1.48 s: the slam drives the whole body down after the foot, into a crouch that settles.

The standing foot stays on the floor through every crouch. `plant(d)` gives the hip / knee / ankle bend that lowers
the hips by d with the foot flat under them, and the floating hip rise is gone. Timing and damage are unchanged:
the foot lands at 1.45 move-time, the cue comes 0.35 s before, 32 damage.

Turned down the same day and kept behind the switch:
- b, the roar: fists raised overhead and the head thrown back, snapping down to stare at the cue, with a shiver in
  the hold. A blind watcher first read its straight raised arms as the arm cannon aimed, so the elbows were folded.
- c, the shiko: the leg swung out to its side, the body over the standing leg.
- `0` is the stomp before.

**Consequences.** Only the robot's pose during the Stomp changes. Its reach, timing and tell are as before. The
headless suites play the new wind-up (default `a`). The Hauler cannot be filmed with `scripts/moves/sheet.mjs`. These
takes used its `Rig` from a scratch script: headless Edge, seeded, `__tick`, the game camera plus two close angles.
