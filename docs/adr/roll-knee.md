## ADR-roll-knee — The roll's knee comes down in front: the kneel spots turn over with him (`?rollKnee=`) (2026-11-30)

- **Context:** the owner asked for "the knee whip in the roll" to be fixed (found while measuring ADR-roll-run). Measured
  headless, frame by frame: as the forward roll's tuck let the knees go (0.34 - 0.42 s), each foot's target was blended
  from a point on his body (the tuck) to its kneel spot on the GROUND (model space) while the body was still turning
  over at ~20 rad/s (the pitch reaches 2π only at 0.44 s). In his own frame the right foot's target swept up through
  hip height behind him; the folded leg's knee swung round the leg's line 55°, 44°, 85° in three frames (~180°), fell
  1 m, moved 0.75 m in one frame, and the knee's floor clamp finished the flip. Under `?rollRun=b` (ADR-roll-run) the
  run's feet, also spots on the ground, were blended in over the same frames: 88° a frame.
- **Decision:** `?rollKnee=0|a` (`player/settle.js`; default `a`, everywhere, the headless suites too: a fix, not a
  look). Under `a`, `rollKneeSpots` rotates the feet's kneel spots about his pivot by `ROLL_KNEE_SHARE` (3/4) of the
  pitch still to come, eased in over 0.26 - 0.34 s while the tuck still holds the feet (the launch and the ball are
  today's), so the feet go from the tuck to the kneel below the hip and the knee comes down in front; at 0.44 s
  (upright) the rotation is nothing and the kneel and the slide are as before. The tuck lets go a little earlier
  (`ROLL_KNEE_RELEASE`, 0.30 - 0.42 s from 0.34 - 0.42; swept: earlier than 0.28 lifts the legs out of the ball upside
  down). With the run laid over the roll (`?rollRun=a|b`) both sets of feet are turned by what the BLENDED body has
  left of the turn, (1 - k) of the roll's (k: the run's share), so the hand-over stays as it shipped (0.134 m a frame).
  - Why 3/4, not all of it: the whole turn put the right knee on the grass at 0.40 s with the body still 25° short of
    upright, and the coat's rear panel, pushed out by that knee, went 12 cm under the grass on the robe and 2 cm on
    the shroud (integ `looks`, on a roll cut into a strike; the coat's floor solver cannot lift a panel the legs hold
    out). Swept: shares 0.70 - 0.80 keep every hem above the grass (the robe's lowest is then a chain cut's, 3.1 cm, as
    before); 0.85 and up, and 0.65 and down, put it under again; under 0.7 the knee also flips again (≥ 41°).
  - Measured (the knees' turn round their own legs a frame, in the pelvis's frame; the legs' biggest step 0.30 - 0.50
    s): `rollRun=0` 85° → 34°, 0.54 → 0.40 m; `b` 88° → 37°, 0.56 → 0.47 m (what is left is the knee coming down
    off the top of the ball as the body comes upright: the turn itself). The same in every direction, fight and
    explore, from a stand and from a run; the roll's state frames, the run's arrival (467 ms) and the hand-over
    unchanged.
  - `0` keeps the roll before (Lab: `rKnee`).
- **Consequences:** integ `rollrun` holds it (the flip under 40° a frame, the legs slower, the frames the same), integ
  `looks` the hems. The coat's band (0.70 - 0.80) is narrow: a change to the roll's legs or to the coat's legs push
  should rerun `looks`. Rejected: a cap on how fast the knee may swing round the leg (the duelists' `kneeRate`,
  ADR-302), which hides the flip by lagging the knee behind a target that still sweeps past the hip; fading the turn
  out before 0.42 s (the earliest strike out of the roll), which brought the flip back before it saved the hem;
  turning only the roll's feet and not the run's (legs 0.47 m, hand-over 0.166) or the run's by the roll's whole
  turn (hand-over 0.22: the left foot caught up with the run after the turn).
