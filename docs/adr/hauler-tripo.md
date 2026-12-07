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
- **The owner picked `a`** (2026-12-05): the Tripo body draws the lighter letters by default (`?tripoView=letters`
  the cut's print, `b` lighter still, `plain` none). Without the GLB on disk, and in the sold build, it stays the cut's
  print: shipping the look means shipping the model file (after the licence check).
- **Bigger** (`?haulerSize=a|b`, `tuning.js` `HAULER_SIZES`: 1.4x / 1.8x; the owner: "hauler should be bigger anyways
  since hes a transformer"): the whole Hauler's scale, and with it what is measured round its body: footprint,
  melee reach and blow radii, the range it closes to, the execution's reach, the plough band, its footfalls; the walk
  by the square root. The Tripo body's height now grows with the scale (`TRIPO_TUNE.baseScale`). Default 1 (today)
  until the owner picks.
- **The owner's answers** (2026-12-05, the decision page): size **B (1.8x) is the default** for the whole Hauler,
  every form (`?haulerSize=0` today's size; the boost's range and speed grow with it too); at that size the Tripo body
  prints **lighter still** (`?tripoView=b` was its default; `a` the step before; turned down 2026-12-06 as "too dark
  and doesn't fit the games artstyle": the default is the cut's letters again, as the live game, which has no GLB,
  always drew; ADR-hauler-fine); all five Tripo attacks stay; the
  **Iron String is two big blows** (the clip from after its double push: the left at 0.9, the right drawn back and
  held, then the blue flare at 2.0; 0.75 s first windup, 0.59 s apart at phase 3).
- **The Tripo body runs in, it does not skate** (the owner: the Hauler "would roll to me"): past `boost.from` the
  block body still crouches on its thrusters; the Tripo body keeps `skate` at 0 and plays its run clip at the boost
  speed (at 1.8x the clip's own run is ~16 m/s, the boost ~14.8: mostly the run, at its own cadence), each footfall
  marked as in the walk.
- **The run, take two** (the owner: "this is the walk animation"): measured per frame, he ran only past 11.7 m (about
  0.6 s of a chase) and then walked at 6.7 m/s, the walk clip played 1.5x fast. Now (`TRIPO_GAIT`) the Tripo body
  runs at the boost speed whenever the hero is more than `runFrom` (1.5 m x size) beyond the range it closes to, and
  walks only at its walk clip's own pace (2.45 m/s x size) for the last steps.
- **The axe kick tips over, as the clip throws it** (the owner, 2026-12-06, after the before / after film: "do the
  before tips over"). The upright version stays behind `?axeUp=a` (`upright` keys on an act, tripo.js): the clip is a side kick that lays the pelvis
  86 deg on its side; the pelvis is turned 70 % back toward upright through the chamber, the spine rising with it,
  both legs keeping their direction in the world (the kick stays up, the standing leg stays down) and the hips shifted
  so the standing (lower) foot stays planted. (A first try turned the whole body rigidly round the foot: the standing
  leg tipped with it and the hips fell to 1.8 m and slid 6 m forward.)
- **No black patches on the lighter letters**: the letter pass draws a creature only inside a screen box made from its
  batched parts, and the Tripo model hid those parts, so the box was the block rig's: a lunge out of it printed black.
  The hidden parts now still make the box (`userData.boxHidden`, pipeline `_updateActorBoxes`).
- **The swap eases its width** (`TRIPO_TUNE.swapEase` 0.25 s; the block comes in at 0.71 of its width): the body coming in starts at the other's shoulder width
  (measured from the shoulder joints at build) and eases to its own. `?tripoFix=0` turns it off (the film's
  before; kept by the owner, 2026-12-06).
- **The Tripo body is the default** (the owner, 2026-12-05: "Yes, make the new body the default"; `?haulerBody=sheet`
  body B before it). The cost budget counts the level's set, not the boss: unchanged. Without the GLB (and in
  the sold build, where the plain / lighter views are off) it prints the cut's letters; the lighter look needs the GLB
  shipped, after the licence check of Tripo's output.
