## ADR-face-the-hero — He keeps facing a hero who comes at him, behind a switch (2026-12-22)

**Context.** A review of ADR-straight-line sent the hero straight AT the boss, which none of its tests had done: they stood him still,
ran him round, or ran him away. The boss spun round in the middle of his own wind-up and struck the other way. That was not the new
rule. The game as it ships does it, on every kind of blow:

`brain.js` `_lead` turns, steps and dashes at where the hero will be by the blow, up to 0.5 s ahead, as if nothing stood in his way.
For a hero who runs in, something does: the boss. At 7.2 m/s half a second is 3.6 m, so from 3 m off the hero is "led" to a spot
behind the boss's own back, a place he can never reach (their bodies stop at 0.9 m), and the boss turns to it.

| first phase of all nine, 143 moves, the hero straight in from 3, 4.5 and 6 m | his back to the hero for 0.1 s or more before the blow | for up to | that blow hits |
|---|---|---|---|
| at a run, a straight blow / a wide one | 41 / 37 % | 1.85 s | 76 / 64 % |
| at a sprint, a straight blow / a wide one | 79 / 86 % | 1.85 s | 33 / 20 % |
| a hero who stands | 0 / 1 % | 0.1 s | 83 / 59 % |

In whole fights against a hero who runs in, breaks off and comes again, his back was turned before 44 % of the blows at a run and 47 % at a
sprint; against one who circles, before 0 - 2 %. That is why it was never seen: the pressure meters stand or circle. Nothing in HANDOVER.md
or COMBAT.md calls it intended.

**Decision.** `?face=0|a` (`duelist/facing.js`, default `0`, awaiting the owner; read live; the Lab's LOOKS row). Inside `_lead`, for all nine:

- **The lead stops at his body** (`untilMet`): where the hero's own way would run into the boss, that is as far as he can get.
- **And 60 degrees to the side** (`FACE.cap`): a hero who runs past close by is still led, but never so far that the boss turns away before he
  has passed. 180, 90 and 60 degrees were tried on hits and on slants of 12 and 25 degrees: the hits are the same with all three, and only 60
  leaves no back turned. It does not touch a hero who circles: at sword's reach he is led 44 degrees at a run, 56 at a sprint.
- A boss in the air is left as he was: the hero can run under him.

It is a switch and not a plain fix because it changes how hard he is: a hero who charges in without a guard is hit more often. The owner picks.

**Consequences.** With `a`:

- Straight in, the same 143 moves: his back is turned in 0 % of the straight blows and 1 - 2 % of the wide ones, and the blow hits 92 and 86 - 89 % of the
  time, at a run and at a sprint alike. What is left are moves that turn him themselves (Tian Lei's Comet Heel, Anselm's Pentecost).
- Whole fights (phase 1 of all nine, two seeds): before 0 % of the blows. Hits for every 100 blows on a hero who runs in without a guard 107 -> 118 at a run and
  93 -> 93 at a sprint, on a slant 115 -> 121 and 72 -> 80; on one who circles 101 -> 101 and 80 -> 81.
- **What he earns.** Today a hero who runs in, reads the glint and answers it in time gets nothing for it, because the blow goes the other way. A parry pressed
  0.05 - 0.2 s before a wide first blow met it in 21 % of the trials, with `a` in 94 % (348 of them); before a straight one 46 -> 80 of 80. A roll begun
  0.03 - 0.17 s before it is a perfect dodge 17 - 22 -> 80 - 93 % of the time for the wide ones, 41 - 44 -> 67 - 84 % for the straight ones. Standing or
  circling, every one of these numbers is the same with and without.
- A hero who stands, backs away, or circles at sword's reach (from 1.4 m off at a run, 2.1 at a sprint) is led exactly as before, to the last digit; no
  timing, reach or damage changes.
- With `?commit=a` too, a straight blow has its own stop (`lineSense` never leads past the boss); the wide ones have only this one.
- `tests/integration/clarity.mjs`: the rule by itself, and for each boss every move of phase 1 at a hero who runs and who sprints straight in: with `a` his
  back is turned in next to none, and the blow hits at least as often as before.
- For a new test: send the hero in every direction, also straight at the boss. For a new aim of a boss's own (a pass, a beam, a vanish): a spot
  behind him is no place to lead a hero to who is in front of him.
