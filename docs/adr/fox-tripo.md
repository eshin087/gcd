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
- The owner decides on a page (today vs the model, and the new attacks) before anything is the default.
- Before it could ship: Tripo's licence for its output must be checked (owner-plans-to-sell), the GLB stays out of
  the repo (only the generated parts are committed), and `tripoParts.js` adds ~0.8 MB to the built page (a lazy
  import there, or a smaller encoding).
- Still open: the scarf tails are rigid (they read as thin lines edge-on and swing with the chest); spring chains
  like the hero's cloth would make them hang. The strafe and turn steps are the animator's legs on this body.
