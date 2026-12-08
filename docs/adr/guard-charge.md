## ADR-guard-charge — Out of the guard into the heavy: the sword rolls the short way and the hands stay up (2026-12-07)

- **Context:** the owner, 2026-12-07: "while holding guard and pressing into heavy charge attack, the sword gets all
  messed up." Measured headless on the Tripo hero (the guard held 0.65 s, the heavy pressed and held in it; the move
  sheet's `guardCharge`): in the heavy's first 7 frames the sword rolls round its own line 102°, 40°, 34°, 45°, 45°, 29°,
  13° (~310°; pressed from the stand: at most 28° a frame) and the sword hand drops 93 cm, 27 cm in one frame (from the
  stand: at most 4.5). Three causes, all at the hand-over from the guard:
  1. the swing clip sets the blade's flat to its own on its first frame (`anim.js` `swingPose`: `C.flat`, not keyed,
     not from the entry pose): from the guard, whose flat faces the foe, a 90° flip in one frame;
  2. on the Tripo hero the guard holds the sword a half turn round its line in the hand (`tripoClip.js` `GUARD_HAND`,
     ADR-tripo-guard-run round 7), and it unwinds 180° over 0.12 s as the guard ends, on top of the flip;
  3. a held press plays Piercing Gale's windup to its gather at the belly (ADR-heavy-entry, `?chargeIn=a`) before the
     charge lifts the hands back up: from the guard's hands before his chest that is a dip of ~50 cm and back.
- **Decision:** `?guardCharge=a|b` (`tripoPose.js` `GUARD_CHARGE`); **`b` by default, the owner's pick 2026-12-07** on a
  decision page over `a` and today's (`?guardCharge=0` the motion before).
  - `a` the short roll: the frame the guard gives way to an attack or the charge, what is left between the sword as it
    was drawn (the guard's flat and its half turn) and as the cut has it becomes one turn the shorter way round, let go
    over 0.08 s, before the arm solver so the elbow follows the hand (`TripoGrip._carry`). The roll is ~40° in all, at
    most 13° a frame; the glove stays within 78° of its forearm (today's windup: 80°). Let go over 0.2 s the solver
    lagged and the glove bent 109° off its forearm.
  - `b` a, and the hands stay up: a heavy pressed in the guard keeps the guard's pose while the press is held (the
    clip's clock held at its entry, `anim.js` update), so a charge rises from the guard; a tap's windup then runs from
    the guard over the time it has left, eased in (u², `ease`), its blow on the frames it had. The roll over 0.15 s.
    Measured: into the charge the hand moves at most 3.6 cm a frame, the glove 17-56° off its forearm; a tap out of the
    guard at most 18 cm a frame and 12° of roll a frame (today 27 cm, 102°), the thrust on the same frames.
- **Consequences:** only the Tripo hero reads it (the guard's half turn is his); the flat's flip on entry from the guard
  is there on every look and is left as it is there. The roll is drawn only: the blade's line, the hit and the timing are
  the cut's. Lowering the guard (into the stand) still unwinds the half turn over 0.12 s; not asked, not changed. The move
  sheet gained `guardCharge` (`scripts/moves/moves.js`). Held by `tripohands` (ADR-tripo-hands-test): the roll ≤ 25° a
  frame (b 14.7, off 45.5), the hand on his root ≤ 8 cm a frame into the charge (1.1 / 19.5), ≤ 16 in a tap (13 / 19.7).
