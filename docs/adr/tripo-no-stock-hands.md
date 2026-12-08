## ADR-tripo-no-stock-hands — The Tripo hero's free hand is only ever his glove (2026-12-07)

**Context.** The owner, after the hand fixes of ADR-tripo-guard-run and the test of ADR-tripo-hands-test: "i just want to
stop the ultimate root cause of the random 2 hand issue". The hero's free (left) hand has three shapes the animator
swaps by pose: open, the sword fingers, and closed on the grip (`rig.offHand`, `gear/hands.js` `buildFreeHand`).
`buildFreeHand` built the game's stock bare hand in all three, and the Tripo sleeves then swapped each for his glove
behind two switches (`?tripoFreeHand` for open and fingers, `?tripoOffFist` for the grip). Any shape left unswapped (a
switch off, a condition missed, a new model) showed a hand of another make, but only in the poses that use that shape:
the two-handed holds, the charge, some idles. That is why it looked random.

**Decision.** `buildFreeHand(ctx, mat, own)` takes an outfit's own hand as `{ open, fingers, grip }` geometries; given
them, the stock hand is never built. The Tripo sleeves pass his glove in all three (the same geometries as before: the
mirrored glove on the wrist, `TRIPO_FREE_GLOVE`; the mirrored glove on the grip, `TRIPO_OFF_FIST`). The switches
`?tripoFreeHand=0` and `?tripoOffFist=0` are removed: they existed only to bring the stock or torn hands back for
comparison. `?tripoGripPair=0` (round 4's glove on the grip) stays: it is still his glove.

**Consequences.**
- Nothing a player sees changes: the hero's every shown mesh, its geometry bytes and its world matrix, frame by frame
  through the stand, guard, charge, release, light combo, run, roll and 25 s of idle (2052 frames), hashed identically
  on `main` and on this change.
- A Tripo hero has no stock hand in it to show. Other outfits (the Wanderer, the shroud, costume 11, the bosses) are
  untouched: they call `buildFreeHand` as before.
- `tests/integration/tripohands.mjs` keeps its "two gloves drawn" check (it still catches `?tripoHand=0` and would
  catch a stock hand built again); its other checks hold the other hand fixes (the glove on the forearm, the elbow out
  of the chest in the charge, the grip gloves apart) and stay.
