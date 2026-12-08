## 2026-12-07 — The Tripo hero's right hand at the bottom of the grip (player/tripo-hands-order, ADR-tripo-grip-order)

The owner, of close-ups of the guard and the heavy charge: "the right arm is completely missing and its 2 left hands ...
the right hand needs to be at the bottom of the sword and the left hand on top".

- **Found:** the sword hand sat under the crossguard and the left glove below it at the pommel in every two-handed hold. And
  at the cleave's first frames (1.18 - 1.25 s of the `charge` move, the `close` angle) the right arm showed 120 - 163 px of
  ~900 (rendered with and without its meshes): hidden behind the hood, the blade and the left arm.
- **Changed:** `?gripOrder=0` before. In a two-handed hold the sword hand's glove slides down the grip 12.3 cm to the
  pommel end (anim.js moves the wrist target back along the blade and puts the joint back on the keyed point; `TripoGrip`
  slides the glove and aims the elbow at the wrist), the left glove takes its old place (`offGripAt()` 0). Weighted by
  `twoHand` (smoothstep 0 - 0.7). The left glove may not slide down onto the sword hand. The blade, the joint, the trail and
  every hit are where the poses key them.
- **Measured:** the right arm in the cleave's first frames 120 / 146 / 163 px -> 717 / 666 / 863. Gloves on the grip: right
  -17.8 .. -6.1, left -5.5 .. +6.3 cm (before: the reverse).
- **Files:** `src/entities/player/gear/tripo.js`, `anim.js`, `tripoClip.js`, `tests/integration/tripohands.mjs`,
  `HANDOVER.md`, `docs/tripo-hero-tweaks.md`, the ADR.
**Tested by:** `tripohands` (order, and the existing glove checks with the sword hand found by its glove); the same suite with
`--q=gripOrder=0` fails the three order checks.

**Open:** the left arm falls up to 5.7 cm short of the grip's top for about 5 frames at the cleave's start (the glove stays
on the grip, its cuff a few cm below it). One-handed holds keep the hand at the guard. Not filmed: the other two-handed
moves (the ending slash, the riposte's last blow) with the new order.
