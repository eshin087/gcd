## ADR-tripo-hero — The Tripo AI model as the hero, behind a switch (2026-12-06)

### Context
The owner wants a more detailed hero than the code-built gear and tried models made with Tripo AI (2026-12-05).
The first model (unrigged) and its cloth on the coat springs were scrapped; the second (`docs/art/tripo/gcd.glb`,
rigged, with Tripo's own walk and run clips, the sword in hand) is the one this records. The model is not in the
repo: its art and licence are checked before anything ships.

### Decision
- `?heroLook=tripo` dresses the hero in the model, cut onto the game's joints by its skin weights
  (`scripts/blender/tripo_hero.py` → `tripoParts.js` / `tripoPartsRaw.js`, `gear/tripo.js`); `?tripoFix=1` the cut
  with the fixes (widening, skirt panels, the bending cape on the cloth joints, the hood lift). The game's own
  look stays the default for every player.
- `?tripoAnim=1` plays the model's own walk and run (`tripoClip.js`) only while he moves the way he faces
  (`?tripoBack=0`: every direction); backing off or stepping sideways keeps the game's walk back. In the fight
  stance the clip runs the legs only.
- The Tripo fist is turned a quarter round the grip (`?gripRoll=0` before): the thumb on the back edge, so the
  blade shows its thin edge to the camera behind him outside the cuts.
- The sword arm follows the hand (`?tripoElbow=0` before): after the pose the elbow goes where the fist puts the
  forearm (the model's own wrist, measured from its run) and the forearm turns with the hand; the hand, the blade
  and the hits are unchanged.
- Locked on, the hero takes hold E, the coiled guard (`?stance=lock`, refStance.js; the owner's pick 2026-12-06,
  every look), and keeps it on the move: his arms hold the stand's guard while the legs walk or run under it, all but
  a sprint (`?moveGuard=0`: the carried fencer's guard before, the blade level at the right hip; anim.js loco; the
  owner's pick 2026-12-06).
- Hit 2, the one-handed backhand, ends long on the Tripo model (`?armEnd=0` before, `a` every look; swings.js): the
  arm straight out to the side at shoulder height and the blade in line with it, as the sword reference's second cut
  ends, instead of the fist pulled in with the blade pointing behind him; and hit 3's coil hangs the arm down his side,
  nearly straight, instead of folding the fist against the back of the hip with the elbow winged out (`?armChamber=0`).
  Then (the owner's description, 2026-12-06): the backhand ends fully straight and holds until the next cut
  (`?armStraight=0` before; a swing may now lift the soft reach of ADR-044 with `open: [u0, u1]`, anim.js swingClip),
  and hit 3 is the flip cut: the wrist turns the blade up with the arm still out, the elbow bends and cocks it beside
  the head, and it cuts from over the right shoulder down to the left hip, as the reference's third cut (swings.js
  `flipCut`, combos.js; `?hit3=0` the rising slash). The owner kept both (2026-12-06).
- The Tripo run's stop starts from the clip's own step (`?tripoStop=0` before; tripoClip.js): the game's gait and the
  clip share one phase, and when the stick is let go the game's foot planner takes the feet where the clip drew them
  (the owner's pick 2026-12-06).

- The trousers in the cloak's cloth (`?tripoPants=0` before: the near-black `pants`), and the cloak's fold shade
  softer (`?tripoCrease=0` before; TRIPO_TINT `coat.sub` 0.3, was 0.72): the model's painted texture is darkest down
  the middle of the cloak's back, that tone is its fold field, and the shade printed the crease as a black band read
  from behind as black trousers (the owner, 2026-12-06: "the pure blackness is very distracting").

- Every tweak, its switch, numbers and the owner's words, from the first model to PR 318: `docs/tripo-hero-tweaks.md`.

### Consequences
- The headless suites never build the Tripo rig; they keep the stand, hold and stance they were measured on.
- The model's rigid per-joint pieces part at bends where the code-built gear is round: what the round sleeve hid
  (a forearm with no turn of its own) shows on it, so the arm and grip fixes are Tripo-only.
- Shipping it needs the licence check, the art in the repo or a loader, and a cost budget row.
