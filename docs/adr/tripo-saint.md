## ADR-tripo-saint — The False Saint worn as two rigged Tripo models, behind `?saintModel=tripo` (2026-12-05)

**Context.** The owner gave two rigged Tripo AI models for Anselm, the False Saint: the calm man (`False Saint.glb`,
10.6 k triangles) and the machine under him (`falsesaintcyborg.glb`, 11.8 k), both on a Tripo autorig with Mixamo
names, 1 m tall, one texture each, each with Tripo's own clips (walk, run, three boxing clips (the machine has two),
two front kicks). The ask: wear them on him, the man while he is the calm man and the machine once the shell comes off,
every existing move working on them, the walk and the run from the clips, the boxing and kicks as new close attacks.
His rig is the hero's skeleton at 1.5x with fixed lengths (the animator's reach reads `DIM`); the glyph shaders do not
skin; the duelist rig is drawn through the rigid batch. The GLBs are not committed: Tripo's output licence is to be
checked before anything ships (the owner plans to sell the game).

**Decision.**
- **A bake, not a loader.** `scripts/blender/tripo_saint.py` (via `build-tripo-saint.mjs`) bakes both models into
  `falseSaint/tripoParts.js`: every vertex with up to four of the rig's 16 joints from the model's own skin weights, per
  joint a bind map from the model's bind pose into that joint's rest space, per-face material from the texture (man:
  skin, hair, coat, pants, welt, piping, armor, shirt; machine: armor, spike, lining, piping, eye), a fist morph (the
  fingers curled in Blender), and every clip turned onto the rig's joints frame by frame. The model's long legs and short
  body are fitted to the rig's fixed lengths: limbs turned and stretched onto their bones, the torso stretched upright
  between the rig's hips and shoulders (x1.19 man, x1.25 machine), the head riding on the shoulders' line, the boots
  squashed so the soles stay on the ground. It is fetched only with the switch on (1 MB).
- **One CPU-skinned mesh per material** on his root (`falseSaint/tripo.js` TripoBody), bent every frame on his joints:
  no seam at a bend. Not batched (`noBatch`), cast shadows. Today's body stays in the graph at no size (the reveal and the
  hits read it).
- **The shell giving way, by the shards.** Every triangle of both models is tied at rest to the nearest shard of his
  disguise on the same joint (the hands to the hands' skin): the man's triangle shows while its shard is on, the
  machine's once it is gone. So the calm man tears onto the machine exactly where the disguise tears today, and today's
  falling shards (drawn at their own size again) are the pieces that fly. The torn sleeve shows the machine's forearm; a
  gun form hides the right hand. The weapons, forms, boosters and effects are today's, on the same joints.
- **The clips on the pose, drawn only** (`falseSaint/tripoClip.js`). The walk and the run replace the game's loco pose
  while he moves mostly forward or back, mixed by speed and paced by his ground speed over the clip's stride at his scale;
  the right arm keeps the game's pose while a gun form holds it. The close blows (`moves/tripoMoves.js`, spread into
  `moves/melee.js` only with the switch on): the game times each beat (windups at COMBAT.md's floors), the clip is
  stretched onto the beats so its contact frame lands on each impact and its recovery ends with the move. The gameplay points come
  from the animator's pose, as before.
- **The close blows:** Lead Hand (box_01 / box_03), Rising Hands (box_02, the man's three-hit string), Rising Heel
  (front_kick_01, blue), Turning Heel (front_kick_02, red). The man's in phases 1-2, the machine's (harder) in 3-4.
  Numbers in `tuningTripo.js`. World hits through FsMelee's `fsBlow`.
- **His new detail in lighter letters** (`?tripoView=a|b`, the owner's note on the first page; after the Hauler's
  Tripo pass): each model is printed from its own texture by the creature letter pass (a matcap material with the
  texture, lifted out of linear light by `pow(c, 0.62)`, alpha = the ART flag), and the pipeline's `uArtUnder` shows
  the picture between the letters (`a` [0.5, 0.1], `b` [0.8, 0.25]). The box the letter pass runs in takes extra sources
  from `root.userData.artBox`. Not in the sold build; the textures are untracked with the GLBs.
- **The owner's picks (2026-12-06):** with no `?tripoView` the man prints in `c` (his own letters at the hero's size, toned by
  the texture: the owner's last page; `a` before it was "too detailed") and the machine keeps its letters
  (`TUNING_TRIPO.viewDefault`); `?tripoView=a|b` prints both for comparisons. The machine gets a glowing green LEFT eye:
  the visor's left half in the sensors' green, with a lamp that grows with the camera's distance so it still lights a letter
  cell at the game camera, as today's sensors do (`?tripoEye=0` the visor as before).
- **View `c`, his own letters carrying the texture (2026-12-06):** the creatures' pass (views `a` / `b`) prints bigger
  digits than his own letters, which the owner read as "less letters". `c` keeps the human bosses' fine print and only
  changes each part's fill to `uArtFill x texture / mean` through a twin of his material that shares its uniforms.
  `?tripoFine=1|2` makes his letters a size or two finer while the models are on (his kit's `letterBold`, negative), which
  bends the house style's one letter size; it is an option for the owner to judge, not a default.
- **Off by default.** No switch = today's body, kit and timing; the headless suites never set it (the saint suite's
  `tripo` scenario forces it to check the data).

**Consequences.** Every frame with the switch on skins ~26 k vertices on the CPU (both models: only the shown triangles'
model is skipped when it shows nothing). The animator's IK still poses the rig's own proportions, so the model's legs
read about 10 % shorter than drawn by Tripo. The clips' root travel is not used (the game's close and travel move him), so
a step in a clip can slide a little. A model change means re-running the bake (Blender 4.2+).
