## 2026-12-07 — The sword glove rolls on the grip; gloves print smooth (player/tripo-hands-order, ADR-tripo-wrist-roll, ADR-tripo-glove-smooth)

The owner, after the grip order change: "heavy charge: the right arm looks like its detaching/floating ... guard: the right wrist
and hand has a clipping empty space ... make the gloves texture smooth instead of the multiple bands ... it looks like fingers
from far away".

- **Found:** the wrist point always met the forearm's end; what was wrong was the hand's turn round the grip: the cuff faced 80 - 93
  degrees away from the forearm in the charge-up and 124 - 159 in the cleave's first frames (gap from the cuff's rim to the sleeve:
  guard 4.5, charge-up 10.8, cleave 16.9, combo 16.6 cm). Also the glove's `aPart` field printed rows of lines and its mesh had the
  knuckle grooves.
- **Changed:** `?gloveRoll=0` before. `TripoGrip._wristRoll` rolls the glove (and its wrist anchor) round the grip toward the elbow's
  side beyond a 0.6 rad dead zone, 90 rad/s at most, and solves the arm to the rolled wrist; the blade and every hit stay.
  `?gloveSmooth=0` before: the glove part's `aPart` flat 0 and Taubin-smoothed vertices (`gloveMesh()`).
- **Measured** (`tripohands` `Rgap`, default / `?gloveRoll=0`): guard 2.5 / 4.5, charge-up 3.9 / 10.8, cleave 14.0 / 16.9, combo
  9.4 / 16.6 cm. The held charge, the stand and the run are untouched.
- **Files:** `src/entities/player/tripoClip.js`, `gear/tripo.js`, `tests/integration/tripohands.mjs`, `HANDOVER.md`,
  `docs/tripo-hero-tweaks.md`, the two ADRs.
**Tested by:** `tripohands` (`Rgap` of the guard, charge-up, cleave and combo; with `--q=gloveRoll=0` the four fail).

**Open:** the cleave's first ~0.1 s still shows a 5 - 12 cm gap while the hand turns half a round the sword (the roll swaps side
as the elbow passes behind). The glove's smoothing is not filmed at the game camera on the other bosses' levels.
