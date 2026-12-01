## ADR-roll-turn — The roll's turn slows into upright instead of stopping dead (`?rollTurn=`) (2026-11-30)

- **Context:** the owner asked for "the pitch stopping dead at 0.44" to be fixed (left open by ADR-roll-knee). The
  forward roll's body pitch (`ROLL.pitch`, linear keys) ran fastest last (~20 rad/s) straight into upright at 0.44 s and
  held: the pelvis turned 17°, 7°, then 0° a frame (a fall of 10° in one frame). With the stick held into the run
  (`?rollRun=b`, ADR-roll-run) the run's blend already slowed it over ~4 frames; with the stick let go nothing did.
- **Decision:** `?rollTurn=0|a|b` (`player/settle.js`; default `a`, the owner's pick of three films, everywhere, the
  headless suites too). From 0.32 s the pitch follows Hermite knots (`ROLL_TURN`) instead of the linear keys: `a`
  eased, from today's pitch and speed at 0.32 s to upright with no speed at 0.46 s (pelvis 24°, 18°, 12°, 7°, 3° a
  frame); `b` carried, upright at 0.45 s still turning, ~10° on over the kneel, settled back by 0.6 s. Before 0.32 s
  the roll is as it was. `rollKneeSpots` turns the kneel spots by the pitch still to come, so the knee fix holds as
  is. `0` keeps the turn before (Lab: `rTurn`).
  - Why 0.46 s, not later: upright at 0.48 s left him 15° short at the kneel and costume 11's back streamer in the
    grass on 7 frames (integ `looks`, limit 6); 0.46 (`b`: 0.45) gives 5.
  - Measured (integ `rollrun`, the biggest one-frame fall of the pelvis's turn, the stick let go a frame after the
    press): `rollRun=0` 11.6° → 5.0° (`a`), 4.6° (`b`); `b` 9.5° → 5.8°, 5.3°. The roll's state frames and the
    hand-over into the run (0.125 / 0.165 m) unchanged.
- **Consequences:** integ `rollrun` holds it (the fall under 0.7 of the turn before, the frames and the hand-over the
  same). Rejected: laying one smooth curve over the run's own blend of the pitch when the stick is held: it turned
  the kneel spots out of step with the body (the knee flipped 52°) and, kept in step, made the left foot jump 0.176 m
  at the hand-over; the run's blend already slows the held turn, so it keeps its own.
