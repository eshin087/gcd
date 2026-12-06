## 2026-12-05 — The Hauler's robot from the Tripo model, behind a switch (claude/tripo-hauler-e3f71b, ADR-hauler-tripo)

**Why:** the owner had rigged robots made in Tripo AI, one per boss; this session swapped in the Hauler's
(`docs/art/tripo/transformerbase.glb`, untracked) behind a switch for the owner to try on a local server.

**What changed:**
- `?haulerBody=tripo` draws the robot form from the model. The block rig still runs (hidden) and drives it by
  retargeting each frame, so every existing move works; the truck and the other forms are body B's, unchanged.
- The model's walk / run clips play paced to its speed; each footfall leaves a step mark, a puff and a near shake.
- Five new attacks on the Tripo body only, from the model's boxing and kick clips, time-warped to COMBAT.md's floors:
  Lunge Jab, Overhand (blue), Iron String (three blows, the last a blue flare), Wheel Kick, Axe Kick (red, knockdown,
  the heel marks the road).
- The change-over sits inside the fold (7 % in / from 88 % back) under a burst of sparks and steam.
- `?tripoView=plain` (dev only, `tripoPlain.js`): the GLB itself, skinned to the Tripo bones each frame and drawn
  without letters, because the owner could not see the model's detail through the print. Then, on the owner's
  word (lower the letters, don't drop them), `?tripoView=a|b`: letters printed from the model's own texture with the
  model showing between them, through a new shared uniform `U.uArtUnder` in `render/pipeline.js` (0 = off). The
  owner picked `a` (the Tripo body's default now), and asked for him bigger: `?haulerSize=a|b` (1.4x / 1.8x, `tuning.js`
  `sizeTuning`: scale, footprint, melee reach, closing range, execution reach, plough, footfalls). Their answers: size
  B is the default for the whole Hauler, the Tripo body prints `b` (lighter still), it runs in on its run clip
  instead of skating, and the Iron String is two big blows. Then: the run fixed (he ran only 0.6 s, then a sped-up
  walk; `TRIPO_GAIT`), the axe kick kept upright (`upright` keys: the pelvis and spine turned up, the legs keep their
  direction, the standing foot planted), the swap's width eased (`swapEase` 0.25 s); `?tripoFix=0` the before. The owner kept the swap and the run, and chose
  the tipping axe kick ("do the before tips over"): the upright one is behind `?axeUp=a`. The
  black patches on the lighter letters were the letter pass's screen box (it was built from the hidden letter parts'
  stand-in, the block rig): the hidden parts now still count (`userData.boxHidden`). Then, on the owner's word, the
  Tripo body is the default (`?haulerBody=sheet` body B before it).
- The model was scaled to today's robot (3.35 m to the horns) and the robot form's 8 % height stretch is undone on it.

**Files:** `scripts/blender/tripo_hauler.py`, `scripts/blender/build-tripo-hauler.mjs` (the cut, Blender 4.2+),
`src/entities/enemies/hauler/tripoParts.js` (generated), `tripo.js` (the body, the retarget, the layers),
`tripoMoves.js` (the clip acts), `tuning.js` (the five moves, `TRIPO_FX`), `moves.js` (spreads the acts),
`boss.js` (the gate, foot / heel points, the ground blow, steps, the swap burst), `tripoPlain.js` (the plain and lighter views), `render/pipeline.js` (`uArtUnder`, `boxHidden`), `hauler.js`, `body.js`
(`foldBodyOf`), `docs/adr/hauler-tripo.md`.

**Tested by:** `npm test -- --changed` (standard checks the new moves' floors; world, whiff, bossmotion, cost and
glyphcheck build the Tripo body, the default now; cost counts the set only: unchanged). The moves were filmed with a scratch rig on `scripts/moves/sheet.mjs`'s `Rig`
(sheet.mjs cannot track the Hauler) and read by five blind watchers.

**Next / open:**
- The owner's pick on the decision page. Before anything ships: check Tripo's output licence.
- The string's second blow reads more as a lunge than a punch (three blind passes; the clip's punches point at the
  game camera). In the training room he walks in place against the edge when the hero stands past it.
- `tripoParts.js` (~400 KB) is a static import: load it on demand if the body is kept.
