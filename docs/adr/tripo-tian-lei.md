## ADR-tripo-tian-lei — Tian Lei on the Tripo model (2026-12-05)

**Context.** The owner brought a rigged Tripo AI model of Tian Lei (`docs/art/tripo/Tian Lei.glb`, untracked: 9.6 k
triangles, one 2048 px texture, a 65-joint Mixamo-style skeleton, 1 m tall in the file) with seven clips: a walk, a run,
three boxing clips (`box_01/02/03`) and two kicks (`front_kick_01/02`). They asked for it as Tian Lei's body behind a
switch, his existing moves working on it, the walk and run from its own clips, and the five fighting clips turned into new
attacks. Today's Tian Lei (the duelist rig dressed in his gear) stays the default; the headless suites keep him.

**Decision.** The model is Tian Lei's body in the game (the owner's pick, 2026-12-05, from the decision page: "use the
new model", all five clip blows kept, his old moves with them). Lab: LOOKS → `ascModel` (PICKED `tripo`; `?ascModel=0`
the rig's own body before). The headless suites, with no `location`, build the rig's body (`ascModelOn`), as the hero's
suites build DEFAULT_LOOK, not GAME_LOOK: another rig would move every seeded fight. The letters stay his inks' print (PICKED `ascView: 'letters'`, the owner's
second pick, 2026-12-06, after watching and playing both options behind it: `?ascView=a|b`, `tripo.js` `TRIPO_VIEW`): the owner asked for "a lighter ascii option to show more of his
new detail from the player camera", and meant the letters, not the colour: the human bosses' print (one ink per piece)
hides the model's own detail. So, as on the Hauler's Tripo model: the model is drawn with its own texture (baked to
`tripoTex.js`, a 512 px JPEG) under a matcap, flagged `FLAG.ART`, and the creatures' letter pass prints it; the picture
under the letters (`U.uArtUnder`, the pipeline's, shared with the Hauler) lets the model show between them. `a` (more
letters): gain 4.2, under [0.2, 0.1]; `b` (more of the model): gain 3.0, under [0.4, 0.15]. At the Hauler's numbers
(gain 1.9) his dark red and black cloth sank into the floor at the game camera. The duelist's rigid set is a human one, so its root carries
`userData.artToo` and `_updateActorBoxes()` counts it as a creature too (ARCHITECTURE.md). A first try lifted the colour
(his inks evenly lit, `?ascLight=a|b`): dropped, the owner meant the letters' detail, not a lighter colour.

- **The bake** (`scripts/blender/tripo_ascendant.py`, run by `node scripts/blender/build-tripo-ascendant.mjs`, Blender
  4.2+): the model's skeleton is re-posed onto the duelist rig's rest (every joint at identity), scaled so its shoulders
  meet the rig's (x 1.887 rig units per file metre); the waist is stretched to the rig's hip line, the limbs laid straight
  onto the rig's joints, the boots shrunk (0.85) and the fists closed (box_02 frame 40's fingers) so the right fist sits on
  the rig's grip. Blender's own skinning evaluates the posed mesh; each vertex keeps its four strongest weights summed per
  rig joint (16: pelvis, spine, chest, head, both arms, the left wrist, the sword joint for the right fist, both legs).
  Each face gets an ink from the texture (hair, skin, hem, coat, the sash as `leather`, the boots as `collar`, the
  trousers) so he prints in his own colours through the hero materials. The clips are retargeted as each joint's turn
  from the rest pose (global deltas made local), the hips' path kept. It writes `ascendant/tripoModel.js` (generated:
  positions, normals, weights, inks, the clips as Int16 quaternions) and `tripoModel.eff.json` (the hands' and feet's
  paths, to read contact frames off).
- **The body** (`ascendant/tripo.js`): an item in the head slot (`asc.tripo`) builds one mesh per ink, skinned on the CPU
  every frame from the rig's joints (`AscSkin`, after the pose: `Ascendant.afterPose`); the left hand open / gripped as
  the free hand's two states. The rig's own body is not drawn (its rigid batch hidden; its source meshes stay, as the
  batch and the print expect). Every move, tell, reaction, transformation and death still poses the rig, so all of them
  play on the model; ki blasts and beams start from the rig's hands, which the model's hands are baked onto.
- **The clips over the pose** (`AscTripo`): `d.anim.update` is wrapped; right after each pose the walk / run clip (on foot,
  moving along his facing, at his ground speed: walk below 2.4 m/s, run above 4.0, eased between, the run sampled a
  quarter cycle on so its feet match the walk's) or an attack clip is laid over the joints, each eased in and out over
  0.2 s (smoothstep). The game's pitch, roll and stance twist fade out under a clip (its pelvis carries his turn).
- **Five new attacks** (`ascendant/moves/tripo.js`, numbers in `TUNING.clips`), only in MOVES with the model on
  (moves.js) and only weighed with it drawn (`weigh`): Stepping Jab (box_01, white), Lead Hook (box_03, white), Rising
  Cross (box_02: a white straight, then a blue cross), Turning Kick (front_kick_01, blue, turned a quarter onto the hero:
  `yaw`, ramped in over frames 4 - 16), Spinning Heel (front_kick_02, red, a knock-down). A beat's `clip` maps its windup
  from frame `from` to the contact frame `hit` and plays on at the clip's speed to `to`, then lets go (0.1 s on, faded out over 0.2 s) so the move's own recovery pose brings the limb home; windups meet COMBAT.md's floors
  (first blow >= 0.7 s, blows >= 0.45 s apart at form 1). Zones were measured on the drawn model at each contact frame.
  A kick's foot coming down after its contact stamps the floor (`world.groundBlow`, a small slam); world hits go through
  the duelist engine as for every beat.

The rig's own body is not drawn under the model: its set's root says `userData.batchUnseen` (render/rigidBatch.js
draws no batch for it, keeps its box and shadow; until 2026-12-06 a by-hand hide was undone every frame and the old
body's arms and trousers printed through the model). The texture has no mipmaps: its tiny islands blurred to grey.

**Consequences.** In `duelist/*` only the pick's line in `lookSwitch.js` PICKED; the wrap of `d.anim.update` and the
rigid-batch hide are in the boss's own files. `tripoModel.js` adds ~540 KB to every page load, every level (a static
import; the release is one file, so a lazy import would be inlined all the same): slimming it is the lever (open). The GLB stays untracked, and **Tripo's output licence must be checked before anything built
from it ships** (the owner plans to sell the game). The model's face is the texture's, printed small. Clip blows reuse the
builders' poses as keys, so with the clip player off (`__game.boss.tripo.on = false`) they still animate the old way.
