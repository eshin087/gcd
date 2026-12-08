## 2026-12-07 — The phantom steps, the third deathblow in the bag (combat/db-phantom, ADR-deathblow-moves)

**Why:** the first of the five new deathblow combos the owner picked (phantom steps, reverse grip, whirlwind, the
pin, sheathe and open). Round 1 the owner's note: "have the left hand down in neutral position after it ends not
lifted up". Round 2: "Yes, add it to the bag".

**What changed:**
- `?dbMoves=phantom` (deathblow.js `PHANTOM`): before each blow but the last two gcd flickers to a point 1.5 m from
  the foe (1.15 m where the ground runs out; `standable` checks colliders and the edge) at a bearing round him off
  the line to where he parried (`PHANTOM.bear`: the flanks, behind, the back and front corners; dealt at random, each
  at least `minTurn` 80° from the one before, never twice: `phantomDeal`). The step is the iai's teleport
  (`phantomStep`: the afterimage, a streak, a kick, a gust). Today's blows from the middle pool, never the X's own
  cuts (`phantomX`, also when the mix deals the set after the sequence was picked); then the X from his front, a
  falling cut from high right and the finisher from high left with today's beam, no run-through (`ownFin`).
- Round 2, the free hand: every one-handed cut wears the combo's free-hand look (offHand.js; combo A's fist up by
  the chest) and lingers there 0.35 s after the attack (anim.js `_sideLinger`), so it stood up ~0.7 s after the
  kill. The finisher is `fallingBackhandRest` (swings.js): the falling backhand's body, keying its own free hand
  (`ownHand`) and taking it to the stand's rest (`FH.rest`) as it follows through. Measured: the left wrist 0.17 m
  under the shoulder held, now 0.5 m from the follow-through on.
- The bag: `MIX_SETS = ['0', 'iai', 'phantom']`.

**Files:** src/entities/player/deathblow.js, src/entities/player/swings.js, tests/integration/duel.mjs, HANDOVER.md,
docs/adr/deathblow-moves.md.

**Tested by:** `node tests/integration/duel.mjs . deathblow`, (sets): phantom runs of 7 and 3 blows (the bearings at
each contact, from three sides; the X from his front; no X cut before it; the finisher's hand at rest), three mix
runs in a row deal a whole bag (today's, the iai, the phantom), and 42 deals give each set 14.

**Next:** reverse grip. Open: today's deathblow finisher keeps the lingering fist (the owner's note was about the
phantom steps); the owner's iai note (the close films miss his finished pose; the blade higher for a sheathe ending)
is the next round on the iai.
