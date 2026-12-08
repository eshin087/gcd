## 2026-12-08 — gcd up close: the hood, the cloak's scraps, the boots, the arms through the heavy (player/tripo-hands-order, ADR-tripo-model-clean, ADR-cleave-hold)

The owner's answers on the first decision page: keep the grip order, the smooth gloves, cleaveHold, chargeFeet and the back
foot's push-off; the shoulder and the swing arm "still detach"; "the feet are clipping into the ground"; "the left hand and arm
clips into the body during the transition to charge heavy"; "the right arm and elbow ... looks unnatural and buggy"; "parts of
the cloak is hanging mid air on the right side during the attack"; "make the gloves wrist area also smooth"; and of the close
up, "the front hood looks like theres a ton of clipping. and the opening of the hood is way too big on the bottom part", with
gcdlatest.glb as the reference for a clean model.

- **Found** (a scratch tool dumped the posed hero, every mesh and the cloth's skin as drawn, to OBJ for plain Blender renders
  from four sides; and per-frame harnesses on the real modules):
  - the detached swing hand was `TripoGrip._wristRoll` rolling the glove about its rest point, not where the grip swap had slid
    it (12.3 cm down the grip): every two-handed swing turned the glove off the forearm;
  - the hood: gcd.glb's is open from brow to collar; the neck plug filling it stood out past the rim and ran onto the chest;
  - the cloak: scraps TRIPO_TUCK draws behind the right arm kept the weights of where they were before the tuck, the skirt hinge
    that follows the right thigh: the charge's stance carried them 20 cm off the cloak;
  - the boots sank 3.5 - 5.6 cm into the ground standing, in the guard and the charge.
- **Changed** (each `=0` as before): the wrist roll about the swapped glove; `?handsOut` (the grip eased off the chest in the holds,
  the left elbow re-solved out of the body); `?elbowEase` (the sword elbow on a damped spring); the cleave's elbow push 0.6 of the
  charge's; `?bootSole`; `?wrapSmooth`; `?tuckWeights`; `?hood` (gcdlatest.glb's hood and mask, `src/entities/player/tripoHoodParts.js`
  cut by `build-tripo-hero.mjs --no-sword --out`; the plug kept behind it).
- **Measured:** the cleave's cuff-to-sleeve gap at worst 16.3 -> 7.6 cm; the left glove in the coat in the charge-up 0 frames; the
  boots 0 to -1.1 cm in the stand, guard and charge; the elbow's swivel jolts at 0.15 - 0.18 s and 0.33 s gone.
- **Turned down:** blending the cloth's weights by distance (changed nothing: the scraps' neighbours were the same skirt); the
  skirt hinges not following the thigh (the scraps still floated).
- **Files:** `src/entities/player/tripoClip.js`, `gear/tripo.js`, `tripoHoodParts.js`, `tests/integration/tripohands.mjs`,
  `scripts/moves/page.js` / `sheet.mjs` / `decide.mjs` (the `body` angle: head to feet close), `HANDOVER.md`,
  `docs/tripo-hero-tweaks.md`, `docs/adr/tripo-model-clean.md`, `docs/adr/cleave-hold.md`.

**Tested by:** `tripohands` (the cleave's cuff gap <= 12 cm, bug 16.3; the boots' lowest point >= -2.5 cm standing, in the
guard and the charge, `?bootSole=0` -3.8 to -5.6; the left hand held through the cleave's swing, letting go only on the way
back to standing; the elbow off his chest at the release).

**Open:** the hood is a look for the owner to pick on the page. In the lunge and the run the boots still dip 5.7 - 6.6 cm, as
deep as the game's own foot planner puts the foot (an engine matter). The heavy's first frame out of the stand jumps the hand
(the shared entry blend), and the release bends the wrist ~100 degrees for two frames at 0.15 - 0.18 s.
