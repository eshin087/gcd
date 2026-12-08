## ADR-tripo-wrist-roll — The sword glove rolls on the grip so its cuff stays on the sleeve (2026-12-07)

- **Context:** the owner, 2026-12-07, after the grip order change: "heavy charge attack: the right arm looks like its
  detaching/floating and empty spots/clips during the heavy attack animation transition. guard: the right arm wrist and hand has
  a clipping empty space issue where it makes the right hand look like its floating and detached". Measured on the game's own
  Tripo hero (`tests/integration/tripohands.mjs`, the `Rgap` number: the mean distance, over the glove's cuff rim, to the nearest
  vertex of the arm's own meshes, cm; ~2 standing):
  - the pose keys the blade and the hand's frame, the elbow solver brings the forearm's end to the wrist (the wrist point
    always met the forearm end to the millimetre), but nothing turns the hand round the grip: the glove's cuff faced **80 - 93
    degrees** away from the forearm at the heavy's charge-up and **124 - 159 degrees** at the first frames of the cleave: a hand
    with the arm behind it, a 9 - 16 cm gap between the cuff and the sleeve (guard 4.5, charge-up 10.8, cleave 16.9, light
    combo 16.6 cm);
  - the same with `?gripOrder=0`: the bug is older than the order change (8.4 / 17.5 / 16.6), the order change moved the
    sword hand's wrist 12.3 cm.
- **Decision:** `?gloveRoll=0` is no roll. By default the sword hand rolls on the grip (`TripoGrip._wristRoll`,
  `TRIPO_WRIST_ROLL`): the glove mesh turns round the grip's line (and its wrist anchor, `gripAnchor`, with it) by what the
  elbow's side asks beyond a dead zone of 0.6 rad (the angle from the wrist's offset from the grip's line to the elbow's
  direction round it), at most 90 rad/s (a cleave rolls the wrist half a turn in a tenth of a second), and the arm is solved to
  the rolled wrist again (the elbow where the arm has it; the forearm turned toward the hand as `_elbow` does).
  - The joint, the blade, every hit and the free hand's place on the grip are not touched: only the glove and the arm.
  - Inside the dead zone nothing changes: the stand, the run and the held charge, which the owner approved, are as they were.
  - Tried and turned down: the arm's elbow taken `ideal` of the way to where the rolled hand holds the forearm: the charge-up
    went from 3.9 to 7 - 11 cm.
- **Consequences:**
  - `Rgap`, worst over the move (default / `?gloveRoll=0`): guard 2.5 / 4.5, charge-up 3.9 / 10.8, cleave 14.0 / 16.9,
    light combo 9.4 / 16.6 cm. The cleave's first frames still show a 5 - 12 cm gap for about 0.1 s while the hand turns half a
    round the sword; the held charge's first sample shows 4.9.
  - `tripohands` holds guard, charge-up, cleave and combo (limits between the two numbers).
  - A wrist target that the arm cannot reach is not helped: the arm is solved as before.
