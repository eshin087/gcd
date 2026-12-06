## ADR-hauler-tripo — The Hauler's robot drawn from a rigged Tripo model, behind `?haulerBody=tripo` (2026-12-05)

**Context.** The owner had a rigged robot made in Tripo AI (`docs/art/tripo/transformerbase.glb`, untracked: the
owner plans to sell the game, and Tripo's output licence has to be checked before anything made from it ships). It
comes with a Mixamo-style skeleton and seven clips: a walk, a run, three boxing clips and two kicks. The Hauler's robot
today is body B (ADR-hauler-sheet-body): sculpted plates on the block rig, which every move, fold and strike drives.
The brief: draw the robot from the model behind a switch, keep every move working, walk and run on its own clips, and
turn the boxing and kick clips into new close-range attacks; the truck and the other forms, and `fold.js`, unchanged.

**Decision.**
- `?haulerBody=tripo` draws the ROBOT form from the model; no switch (and every headless suite) keeps today's body.
  The forms are body B's (`foldBodyOf()`): the block rig still folds into the truck, tank, jet and the rest.
- **One rig drives both.** The block rig is posed as always (hidden while the Tripo body is shown); `hauler/tripo.js`
  retargets its joints onto the model's own skeleton every frame (world deltas from the block's rest onto the model's
  stand, the spine shared over three bones, the hips' dip scaled to the model's legs). So every existing move (haymaker,
  combo, stomp, cannon, missiles, recoil, break, death) plays on the new body with no new keys.
- **The model's clips layer over it**: the walk / run mixed by speed and paced to it (stride from the clip's own root
  travel), off while it skates on its thrusters; an attack act with a `clip` plays that clip through a time warp
  (`warp`: it holds the cocked pose and lands each blow on the move's `at`), a `lean` down the spine (a 3.35 m robot
  punching down at a 1.8 m hero) and a `yaw` of the whole body.
- **The cut.** `scripts/blender/tripo_hauler.py` (headless Blender, `node scripts/blender/build-tripo-hauler.mjs`)
  cuts the skinned mesh into rigid parts on its bones by dominant skin weight, with overlap copies at the joints so a
  bend shows no gap, splits faces that straddle the yellow markings so the stripes survive, closes the fingers into
  fists, and gives each part a Hauler material by its texture colour (rust, dark rust, graphite, yellow, the head's
  lamp, the heel thrusters' burn). It writes `hauler/tripoParts.js` (bones, parts, clips; about 400 KB). The parts go
  through the Hauler's own path (its FLAG.ART materials, the rigid batch): the same letters, its own colours.
- **The change-over** happens inside the fold: robot → form shows the Tripo body until 7 % into the fold, form → robot
  from 88 %; a burst of sparks over the body and steam at the chest dresses the swap (the bodies differ in width).
- **Five new attacks, Tripo body only** (`tripo: true` in `tuning.js`: never chosen, listed or triggered on the block
  body), each meeting COMBAT.md's floors (the first blow >= 0.7 s in phase 1, blows >= 0.45 s apart in phase 3):
  Lunge Jab (normal), Overhand (blue), Iron String (normal, normal, blue flare), Wheel Kick (normal), Axe Kick (red,
  knockdown; the heel marks the road, `world.groundBlow` kind `slam`). Fist and foot blows strike the world at their
  height (`world.impact`).
- **Heavy steps**: each footfall of the walk / run leaves a `step` floor mark, a puff and `dragon:step` (the existing
  event), and shakes the camera when the hero is near. Numbers in `TRIPO_FX`.

**Consequences.**
- Today's look is untouched until the owner picks; `body.js` `bodyOf()` returns `'tripo'` only with the switch.
- `tripoParts.js` is generated and about 400 KB in the bundle even without the switch (a static import); if the owner
  keeps the body, load it on demand. The GLB stays out of git.
- Open: the string's first two blows do not read at the game camera (a blind watcher saw one blow); the axe kick's
  chamber tips the body near horizontal (the clip's side-kick lean; a watcher read a jump); the swap still changes the
  silhouette's width in one frame under the sparks. No duelist engine code was touched.
- **A plain view to see the model** (`?tripoView=plain`, `tripoPlain.js`): the owner could not see the model's
  detail through the letters, so a review aid loads the GLB itself and drives its own skin from the Tripo bones each
  frame, drawn unlettered (alpha 0 = `FLAG.NONE`) under a matcap (the game has no scene lights). It is not a look to
  ship (the ASCII rule): it does nothing in the sold build (`STORE_BUILD`) or without the GLB on disk, and the GLTF
  loader is imported only when the switch is on. A "paint" print (the model's texture through the bosses' letter
  pass, `FLAG.ART`) was tried and came out darker than the cut's letters (the pass expects its own shading
  inputs); dropped.
- **Lighter letters** (`?tripoView=a|b`): the owner then asked to lower the ASCII effect so more of the model's detail
  shows, not to drop it. The letters are printed from the GLB's own texture (`FLAG.ART`, brightness x1.9 to match the
  cut's print) and the pipeline shows the model between them through a new shared uniform, `U.uArtUnder` (x the
  model's share between the letters, y how much the letters dim; 0 everywhere else, so no other creature changes):
  `a` 0.1, `b` 0.2 with the letters x0.9 (`TRIPO_VIEW`). A first try at 0.35 / 0.6 hid the letters entirely.
