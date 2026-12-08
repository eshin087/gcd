## ADR-tripo-grip-order — The Tripo hero's right hand at the bottom of the grip, the left on top (2026-12-07)

- **Context:** the owner, 2026-12-07, of close-ups of the guard and the heavy: "the heavy is all messed up here. the right
  arm is completely missing and its 2 left hands. i also noticed the guard pose is wrong too. the right hand needs to be at
  the bottom of the sword and the left hand on top. something is just messed up". Measured on the sword (sword space, blade
  +z, headless, the game's own Tripo hero):
  - **The order:** in every two-handed hold the sword hand's glove sat at the top of the grip under the crossguard (middle
    +0.5 cm, band -5.5 .. +6.2) and the left glove below it at the pommel (-11.8, band -17.8 .. -6.0). The game has always
    drawn it so (`DIM.offGrip`, the stock fist below the sword hand), the Tripo gloves kept it (`TRIPO_OFF_FIST`).
  - **The missing arm:** the move sheet's `close` angle (a fixed camera ahead and 36 degrees to his right of where he
    faced when the clip began), the right arm's visible pixels (the frame rendered with and without the arm's meshes, the
    difference counted): 830 - 930 px through the guard, the charge-up and the hold, then **120, 146, 163 px at 1.18, 1.22 and
    1.25 s**, the first frames of the cleave, 756 at 1.28 s. The sword arm is hidden behind the hood, the blade and the left
    arm for about five frames: a fist with no arm, the other fist's bracer beside it, "two left hands".
- **Decision:** `?gripOrder=0` is the order before. By default, in a two-handed hold the sword hand slides down the grip by
  `swapDown()` (12.3 cm: the glove's band and the gap) to the pommel end, and the left glove takes the place it left.
  - The blade, the sword joint and every hit stay where the pose keys them. anim.js sets the sword wrist's target
    `gripSwapK` m back along the blade and writes the joint back on the keyed point; `TripoGrip` slides the glove mesh and
    the elbow solver aims at the wrist (`tripoClip.js`). `gear/tripo.js` `offGripAt()` is 0: the left glove geometry sits at
    the joint, where the sword hand was.
  - Weighted by the pose's `twoHand`, smoothstep from `TRIPO_GRIP_ORDER.from` 0 to `to` 0.7, so the sword hand is at the
    pommel before the left glove shows on the grip. One-handed, the hand stays at the guard: nothing in a one-handed cut
    changes.
  - The left glove, sliding with a short arm (`TRIPO_GRIP_PAIR.follow`), may not slide down onto the sword hand
    (`TRIPO_GRIP_ORDER.apart` 3 mm): the cleave's first frames had it 3 cm into the right glove, a second fist, because
    the left arm falls up to 5.7 cm short of the grip's top.
  - Tripo hero only (`HAND === 'seg'`, `GRIP_PAIR` on, no other model's fist); every other outfit and boss untouched.
- **Consequences:**
  - The right arm's visible pixels in the cleave's first frames: 120 / 146 / 163 -> 717 / 666 / 863 (the same frames, `?gripOrder=0`
    against the default). The left arm, hidden 55 - 73 % over the charge-up from that camera by a ray count, 18 - 45 % now.
  - The sword hand is 12.3 cm nearer the pommel in a two-handed hold: its wrist target is 12.3 cm back along the blade, so
    the arm reaches that much further back. The blade, the trail and the hit segment are the same.
  - `tripohands` checks the order (the left glove at least 8 cm above the sword hand's on the grip in the guard, the charge
    and the release; `--q=gripOrder=0` reads -12.3), and finds the sword hand by the glove the slide moves, not by which glove is
    nearer the joint.
