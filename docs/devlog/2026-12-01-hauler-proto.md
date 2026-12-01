## 2026-12-01 — The Hauler: a robot that folds into a truck, a prototype (`enemies/transformer-proto`, ADR-hauler-proto)

The owner wants to replace bosses #2 and #3 and asked for a transforming robot ("a somewhat big robot looking
transformer ... transform into vehicles and jetplanes"). Before any fight is built, this answers the one
question that decides the idea: does the fold look good enough in this engine and this look. **Built (dev only,
`?hauler`, e.g. `?level=ash&hauler`; `?hauler=hold` folds / unfolds on T):**
- `enemies/hauler/parts.js`: hard-surface pieces (chamfered boxes, wedges, wheels with tread and lugs) with
  `aGUV`, eight art sources through the wyrm's path (FLAG.ART): gunmetal, oxide amber paint, dark frame, steel,
  smoked glass, tyres, warm lamps, red tail lamps. The chamfers print as bright rims: it reads as machined metal.
- `enemies/hauler/fold.js`: the two shapes as joint values (robot ~8.6 m; a cab-over tractor ~6.4 m: the chest is
  the cab and its windows the windscreen, the pelvis the front axle and bumper, the legs swing back into the
  chassis on the calves' wheels, the arms run down the cab and back along the deck, the back plates drop into a
  flatbed whose extension slides out) and the fold as keyed tracks with overshoots (Hermite through the keys).
  Robot → truck 2.05 s (crouch, hop, the legs thrown back with the knees tucked, the head sinks into the chest,
  a landing on the front wheels with a squash); truck → robot 2.1 s, its own move (the cab rears up, the legs
  plant, the deck folds up, the arms unfold, the head comes up last and the visor lights).
- `enemies/hauler/hauler.js`: the rig (rigid batch: one draw call per material, a shadow caster), the pose
  blend, wheels that roll with the ground speed, a sprung lean on braking, the idle breath and the engine's
  shiver, beats for the show (land, plant); the robot leans back and is drawn 10 % taller at the game camera
  (the fox spirit's and the landmarks' rule), the truck lies flat.
- `dev/haulerShow.js` + two guarded lines in `main.js`: the loop beside the hero in the Ashfall courtyard (the
  disciple hidden, never woken): stand, fold, a loop round the courtyard with dust behind the wheels, then it comes
  at the hero, brakes and unfolds while still sliding; floor marks and camera shake on the landing and the plant.

**Filmed** (headless Edge, 30 fps): the game camera over the whole loop, a close side camera on the fold and the
unfold (real time and half speed), turnarounds of both shapes. Glyph, page and serve checks pass; the build passes.

**Open:** not the owner's pick yet (the films go to them first). The jet and other forms, the fight itself (moves,
tells, hurt spheres, colliders, destruction, sounds), its own arena, and the robot's walk are not started. Seen and
left: the robot's back-lean shows from a low side camera (it is for the game camera only); at the game camera the
robot reads mostly by its shoulders, head and stacks.
