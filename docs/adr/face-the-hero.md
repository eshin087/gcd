## ADR-face-the-hero — He keeps facing a hero who comes at him (2026-12-22)

**Context.** A review of the clarity pass sent the hero straight AT the boss, which none of its tests had done: they stood him still,
ran him round, or ran him away. The boss spun round in the middle of his own wind-up and struck the other way. The game had always
done it, on every kind of blow:

`brain.js` `_lead` turns, steps and dashes at where the hero will be by the blow, up to 0.5 s ahead, as if nothing stood in his way.
For a hero who runs in, something does: the boss. At 7.2 m/s half a second is 3.6 m, so from 3 m off the hero is "led" to a spot
behind the boss's own back, a place he can never reach (their bodies stop at 0.9 m), and the boss turns to it.

| first phase of all nine, 143 moves, the hero straight in from 3, 4.5 and 6 m | his back to the hero for 0.1 s or more before the blow | for up to | that blow hits |
|---|---|---|---|
| at a run, a straight blow / a wide one | 41 / 37 % | 1.85 s | 76 / 64 % |
| at a sprint, a straight blow / a wide one | 79 / 86 % | 1.85 s | 33 / 20 % |
| a hero who stands | 0 / 1 % | 0.1 s | 83 / 59 % |

In whole fights against a hero who runs in, breaks off and comes again, his back was turned before 47 % of the blows, at a run and at a
sprint alike; against one who circles, before 0 - 2 %. That is why it was never seen: the pressure meters stand or circle. Nothing in
HANDOVER.md or COMBAT.md calls it intended.

**Decision.** `duelist/facing.js`, on by default: the owner's pick, 2026-12-22 ("Running straight at a boss"). `?face=0` is the aim before (read live; the
Lab's LOOKS row). Inside `_lead`, for all nine:

- **The lead goes round his body** (`leadRound`): where the hero's own way runs into the boss he is followed as he will really go, pushed off
  the body step by step (the push of `player._collide`), round it and on. Dead centre he is stopped by it; beside its middle he slides past.
- **And 60 degrees to the side** (`FACE.cap`): never so far ahead that the boss turns away from a hero who is still coming. It does not touch a
  hero who circles: at sword's reach he is led 44 degrees at a run, 56 at a sprint. In the last tenth of a second that he turns the
  60 open to 85 (`FACE.late`, `lateCap`): by then the hero is at his shoulder, and he whirls round with him.
- A boss in the air is left as he was: the hero can run under him.

**The first version ended the lead AT his body,** which is the same thing for a hero who runs exactly at his middle, the only one it was tried on. A
second review sent him past, 5 cm to 1 m beside it. He slides round the boss there, and the aim that waited for him in front let half of the
blows go by. How many of the 143 first blows of phase 1 hit a hero who keeps on in a straight line, today / ending at the body / now:

| | dead centre | 10 cm beside it | 30 cm | 70 cm | 1 m | his back turned on him as he comes |
|---|---|---|---|---|---|---|
| a run, from 3 m | 102 / 132 / 132 | 119 / 130 / 131 | 133 / 130 / 134 | 134 / 130 / 134 | 135 / 133 / 135 | 31 / 1 / 1 % |
| a sprint, from 3 m | 40 / 129 / 129 | 121 / **69** / 131 | 129 / **75** / 131 | 125 / **75** / 124 | 120 / **98** / 121 | 81 / 1 / 2 % |
| a sprint, from 4.5 m | 49 / 130 / 131 | 84 / 125 / 131 | 132 / 120 / 134 | 129 / 117 / 131 | 129 / 129 / 131 | 61 / 1 / 1 % |

Over all ways past him (run and sprint, from 3, 4.5 and 6 m, seven lines: 6,006 trials) today's game hits 82 % with his back turned in 34 %, the first
version 84 and 1 %, this one 90 and 1 %; blow by blow it hits 458 times where today's misses and misses 15 times where today's hits, nearly all of them
Shen Hui's Crane Descends and Varr Nihil's Falling Star, leaps a sprinting hero runs under. The cap was tried at 60 and at 85 degrees all the
way, and at 60 opening over the last 0.08 - 0.2 s. At 60 a sprinter past his shoulder is hit 5 - 9 % less often than today. At 85 the boss looks past the coming
hero for 0.15 - 0.25 s of the average attack (today 0.4). Opening over the last 0.1 s has the hits of the 85 and 0.04 - 0.07 s of it.

It was shown as a choice and not made as a plain fix because it changes how hard he is: a hero who charges in without a guard is hit more often. The owner chose it.

**Consequences.**

- Straight in, the same 143 moves: his back is turned in 0 % of the straight blows and 1 - 2 % of the wide ones, and the blow hits 92 and 86 - 89 % of the
  time, at a run and at a sprint alike. What is left are moves that turn him themselves (Tian Lei's Comet Heel, Anselm's Pentecost).
- Whole fights (phase 1 of all nine, four seeds): before 0 % of the blows. Hits for every 100 blows on a hero who runs in without a guard 108 -> 118 at a run and
  85 -> 95 at a sprint, on a slant 114 -> 117 and 80 -> 83; on one who circles 98 -> 98 and 81 -> 82. With the bosses' body on, as they ship together
  (ADR-boss-body; two seeds): his back turned before 44 % of the blows at a run and 35 at a sprint -> 0; 109 -> 118 and 91 -> 100 hits, on a slant
  117 -> 117 and 71 -> 78, circling 99 -> 99 and 93 -> 93. Blow by blow the bodies change next to nothing: straight in 129 of the 143 at a run and 124 at a
  sprint, with and without them; past his shoulder from 4 m off 125 without and 119 with (the game before 124 and 122), as a short dash springs later.
- **What he earns.** Before, a hero who ran in, read the glint and answered it in time got nothing for it, because the blow went the other way. A parry pressed
  0.05 - 0.2 s before a wide first blow met it in 21 % of the trials, now in 94 % (348 of them); before a straight one 46 -> 80 of 80. A roll begun
  0.03 - 0.17 s before it is a perfect dodge 17 - 22 -> 80 - 93 % of the time for the wide ones, 41 - 44 -> 67 - 84 % for the straight ones. Standing or
  circling, every one of these numbers is the same with and without.
- **The rhythm is the same.** Sixty fights a boss (Wen Yao, Varr Nihil, Halcyon; 120 s a phase), thirty without this and the cleaner limbs, thirty with them:
  cues a minute within 1 % in nine of the ten phases, Halcyon's second 56.3 -> 58.0 (3 %); the longest gap as before. Three of the pace meters' limits sat
  at the edge of three fixed fights and tripped by a hair (69.4 for 70, 71.9 for 72 a minute, 4.72 s for 4.6): their floors come from the sixty now, per
  fight and in the mean (`meanRate`), as Shen Hui's, Lu Wusheng's and Xin Yi's do since ADR-boss-body.
- A hero who stands, backs away, or circles at sword's reach (from 1.4 m off at a run, 2.1 at a sprint) is led exactly as before, to the last digit; no
  timing, reach or damage changes.
- `tests/integration/clarity.mjs`: the rule by itself, the way he is led round the body against the way he then goes (within 4 cm), and for each boss every
  move of phase 1 at a hero who runs and who sprints straight in, and who sprints past his shoulder: with `a` his back is turned in next to
  none, and the blow hits at least as often as before. With the lead ended at the body again, the test fails.
- For a new test: send the hero in every direction, also straight at the boss, and not only exactly through his middle: that is one line of all there are.
  For a new aim of a boss's own (a pass, a beam, a vanish): a spot behind him is no place to lead a hero to who is in front of him.
