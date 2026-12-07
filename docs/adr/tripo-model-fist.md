## ADR-tripo-model-fist — New Tripo models tried untouched, their open sword hand closed into a fist (2026-12-07)

**Context.** The owner makes new outfits in Tripo and wants to see each in game "without any changes first to get a feel
before we make any changes". Each has the same 65 Mixamo joints as `gcd.glb` and Tripo's preset clips, but the new ones
are made in an A pose with their hands open and empty. The first tries (gcd2, techronin, duelist; sessions of
2026-12-07) each needed the same cutter changes, and each showed the same fault: worn untouched, the right hand stays open
on the sword, and in every two-handed hold (the guard, two-handed cuts) the game hides the free hand and shows its own
stock fist on the grip (gear/hands.js `buildFreeHand`, the animator's off-hand switch), about 11 cm from the open hand.
The owner saw "another hand attached to it" on every new outfit, and asked: "i want to push out the fix so if i ever test
new gcd models, it doesn't keep happening". gcd.glb never showed it: its sword hand is a fist (`?tripoHand=seg`).

**Decision.** The tools to try a model, and the fix, ship on their own; no model is registered.
- `build-tripo-hero.mjs` takes `--out FILE` (a model's own parts file; `tripoParts.js` / `tripoPartsRaw.js` untouched)
  and `--no-sword` (a model with an empty hand). `tripo_hero.py` with no sword island cuts nothing and measures the grip
  from the hand (the palm's middle, the blade out of the index finger's side); the "cloth beside the hands" rule measures
  from the hand's lines (root to the middle finger's tip and to the thumb's, 6 cm), so an open hand's fingers stay on it.
  Clips are picked by exact name (`walk`, `run`; `run_upstairs` also starts with `run`), and each records where its left
  foot is furthest ahead (`gaitC`, read by tripoClip.js over its constants). Every parts file gets
  `TRIPO_SWORD_HAND = { open }` (open with `--no-sword`).
- `src/entities/player/tripoModel.js`: `?tripoModel=<id>` loads that model's parts file (one line per model in `MODELS`,
  empty here), only with the switch on. With it every fix made for gcd.glb is off (`TRIPO_FIX`, the dimmed ink,
  `TRIPO_ARM_SEG`, the grip roll and `TripoGrip`); the game's picks for every look and the clip playback rules stay.
- `gear/tripo.js` `TRIPO_MODEL_FIST`: a model whose sword hand is open wears the segmented model's gloved fist
  (`tripoHand.js` 'sword.glove', in the free hand's material) round the grip instead, turned round it toward this rig's
  forearm every frame (`ModelFist`, a rig skin; 0.35 of the way per frame, holding while the forearm runs along the
  grip): with none of gcd.glb's arm fixes the rig's wrist bends freely, so no fixed turn meets the arm in every pose.
  `?tripoModelFist=0`: the open hand as cut.

**Consequences.** Nothing changes in the game: with no model registered `?tripoModel=` does nothing, and gcd.glb's cut and
fixes are untouched. Trying a new model is one cut and one line in `MODELS`, and one cut with `--no-sword` holds the
sword in a fist in the guard with no further work. The fist is the segmented model's glove, not the outfit's own.
