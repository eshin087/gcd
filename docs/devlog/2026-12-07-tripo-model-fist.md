## 2026-12-07 — Trying new Tripo models, and their open sword hand closed into a fist (player/tripo-model-fist, ADR-tripo-model-fist)

**Why:** three sessions tried the owner's new Tripo outfits untouched (gcd2, techronin, duelist). Each needed the same
cutter changes, and each showed a second hand stuck to the sword hand in the guard: the game's stock left fist on the grip
beside the model's open right hand (A-posed models hold no sword). The owner: "i want to push out the fix so if i ever
test new gcd models, it doesn't keep happening". This PR ships the shared tools and the fix alone, with no model.

**What changed:** the cutter takes `--out` and `--no-sword`, picks clips by exact name, writes each clip's `gaitC` and
every parts file's `TRIPO_SWORD_HAND.open`. `tripoModel.js` (`?tripoModel=<id>`, `MODELS` empty) loads a model's own
cut with gcd.glb's fixes off. `gear/tripo.js` `TRIPO_MODEL_FIST` draws a fist round the grip in place of an open sword
hand, turned to the forearm every frame (`ModelFist`); `?tripoModelFist=0` the open hand. `tripoClip.js` reads the
model's clips and `gaitC`. Lesson in `docs/tripo-hero-tweaks.md` section 5.

**Files:** `scripts/blender/build-tripo-hero.mjs`, `scripts/blender/tripo_hero.py`, `src/entities/player/tripoModel.js`,
`src/entities/player/gear/tripo.js`, `src/entities/player/tripoClip.js`, `docs/tripo-hero-tweaks.md`.

**Tested by:** the looks suite and `npm test -- --changed` (headless builds no model, so the switch is off there); the
fist itself in game on the gcd2 branch (claude/tripo-gcd2-1482ef: one skin, 0 errors, filmed before / after in the
guard and standing).

**Next:** the outfit branches (gcd2, techronin, duelist) rebase onto this and keep only their own parts file and their
`MODELS` line. Open: the fist is the segmented model's glove, not each outfit's own gauntlet.
