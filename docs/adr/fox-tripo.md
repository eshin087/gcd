## ADR-fox-tripo — Wen Yao on a rigged Tripo model, its clips as moves, behind a switch (2026-12-05)

**Context.** The owner had a rigged Tripo AI model of Wen Yao made (Mixamo bones, 10.1 k triangles, one 2048 px
texture, ten clips: a walk, a run, three boxing clips, two kicks and three longer custom clips) and asked for it on
him and his paper selves: today's moves made to look good on it, the walk and run from its clips, and the boxing and
kick clips turned into new attacks. The game's characters are not skinned meshes: the hero's skeleton is posed by
`HeroAnimator` (IK hands and feet) and drawn by the rigid batch, one bone per mesh, through the glyph shaders. Wen Yao
and his five selves are that skeleton in gear (`gear.js`).

**Decision.**
- `?foxModel=tripo` (`thousandFox/tripo.js`; off by default, the headless suites never see it). Without it nothing
  changes: the module that holds the parts (`tripoParts.js`, ~0.8 MB) is not even loaded.
- **The body** is the model's mesh cut into rigid parts on the rig's joints by its own skin weights
  (`scripts/blender/tripo_fox.py`, run by `node scripts/blender/build-tripo-fox.mjs`, Blender 4.2+). Every bend
  (neck, waist, shoulders, elbows, hips, knees, ankles) gets two in-between joints (`Tween`) that turn a third and two
  thirds of the child's turn, and the skin there is banded onto them by weight, with thin inset copies over each band's
  edge: a discrete linear-blend skin, so the bends fold instead of parting. Colours are read from the texture into his
  own five materials (scarf = facing, jacket = coat, wraps = hem, crest = welt, skin), so he prints in his ink-line art.
  The model is long in the leg and short in the body: it is scaled by the legs, its torso stretched to the rig's
  shoulders, and this rig's shoulders and head joint come down to meet it (`TRIPO_RIG`). The geometry is decoded once
  and shared by all six rigs.
- **The clips** (`TripoMotion`, installed by wrapping each animator's `update`; no shared-engine change): the walk and
  run replace the animator's gait while he walks or runs forward or back, mixed by ground speed and paced by stride. A
  move that names a clip (`tripo: { clip, keys, yaw }`) plays it over the whole move, its frames pinned to the beat's
  phases (start, cock, impact, follow, recovery) through a monotone cubic, so the contact lands on the impact and the
  windup keeps COMBAT.md's floors. The hits stay the beat's zone; the striking limb's joints are where the cues and
  the reach read (`fox.js _limbSeg`).
- **Four new moves** (`moves.js TRIPO_MOVES`, numbers in `tuning.js TUNING.tripo`), weighed only with the switch:
  Paw Through the Gate (box1, a stepping jab, white, 0.74 s), Under the Willow (box2, a slip, a left hook and a cross,
  white / white, 0.92 s then 0.52 s), Fox Tail High (round, a high roundhouse, blue, 0.8 s) and The Turning Leaf (kick2,
  a spun kick, red, 0.84 s). New moves keep the floors, not his 0.42 s exception. Not used: box3 (box1 again), the
  custom jab (slower), and the snap and spinning front kicks (their hips end half a metre from where they started, so
  the body would slide back as the clip fades).

**Consequences.**
- The owner decided on a page (today vs the model, and the new attacks): see the picks below.
- Before it could ship: Tripo's licence for its output must be checked (owner-plans-to-sell), the GLB stays out of
  the repo (only the generated parts are committed), and `tripoParts.js` adds ~0.8 MB to the built page (a lazy
  import there, or a smaller encoding).
- The strafe and turn steps, the reactions and the selves' blows are the animator's poses on this body.

**The owner's picks (2026-12-05, the decision page).** "Switch to the new model" and "keep all four": `?foxModel=tripo` is
the game's default (`tripo.js foxTripo`: `?foxModel=0` today's figure; the headless suites keep today's, as the hero's
costume and blade do, so their budgets and benches stay those of today's figure). The scarf: "hang and swing". The
model's tails (rigid strips of a few long triangles) are cut out in the Blender step (islands of scarf faces reaching
more than 0.25 m down below the collar, and the loose ends below the knee) and h1's two broad tails hang from the knot
at the back of the model's scarf on the streamers' springs (`gear.js backTripo`). The owner's note, "show me a light
ascii option to show more of the new 3d model detail from the player perspective": `?foxPrint=a|b` (look.js
FOX_PRINT): a, his letters one step finer along the hero's cell sizes at any distance (the kit's `letterBold` below 0;
`pipeline.js` clamps it at the finest cell), so the model's shapes carry more letters; b, a and the model's painted
tone printed as light and dark letters (the tone field in `aPart` now runs low where the paint is light), with no pale
hem below the knee. A flat light on every side was tried first and turned down before the page: it washed his
colours out and read paler, not more detailed. b, filmed against a, read a shade darker and hardly different at the
game camera, so the page shows a only (b stays behind its switch). The owner liked a ("i like the finer letters"):
it is the default. They asked for finer still: at 1080p a is already the finest cell there was (4 px: a 3x3 glyph and
a one-pixel gap), so c adds one cell below it for this use only, 3 px with the glyphs touching (`glyphs.js TIGHT_CELL`,
`pipeline.js FINE_CELLS`, reached only by a letterBold below 0): about 1.8x a's letters, reading more like a pixel
picture up close. The owner kept a ("keep the finer letters"): c and its cell were taken out of the render code.
