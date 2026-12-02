## ADR-interchange — The Interchange: the Hauler's own level, everything in reach breaks, and the fight sets the highway off on its own (2026-12-01)

- **Context:** of the three block-outs (ADR-hauler-arenas) the owner picked the highway: "lets do the interchange but
  make sure all the terrain is destructible and cool interactions that naturally happen during the fight". Since
  ADR-roam-whole-map every map ends at something drawn and every boss follows the hero anywhere on it.
- **Decision:**
  - **A level of its own** (`levels/interchange.js`, id `interchange`, the eleventh; `world/interchange.js` its set
    on haulerArenas.js `buildStage`): a six-lane highway north-south by day, an overpass across its north end, the
    bonfire on the southbound lanes, the Hauler kneeling among stalled cars. The yard and the quarry block-outs stay
    behind `?boss=hauler&haulerStage=` as they were shown.
  - **The end of the map is the highway's own** (its `edge`, not border.js's ring): sound walls of grooved concrete
    panels down both verges (x = +-27) and pile-ups of burnt-out hulks and fallen concrete across both ends (z = -40.5,
    +37); a rectangle the hero walks exactly (`walk.exact`). They chip, break and leave a stub or scree with its
    collider, so the map never opens (border.js's rule).
  - **Everything in reach breaks:** the road (3 m seamless asphalt slabs, world/floor.js: cracked, then potholes;
    its lane paint is merged into the slab it lies on, so a pothole takes its paint), the median's jersey barriers,
    the guardrails, twelve cars, the jackknifed rig, the fuel tanker, the lamp posts, the sign gantry (its truss falls
    when its leg goes), the billboards, the verges' trees, the overpass (each pier holds its span of deck: blows on a
    pier go to its span, which comes down in blocks onto the road and leaves rubble there; then the pier can fall).
    Past the walls (the verges' far trees, the far road, the far towers, the deck's two ends) is static.
  - **What happens on its own** (no script, no timer; each from a visible cause, the owner's rule):
    - **Fuel** (`FUEL`, the set's `ambience`): a vehicle broken open (`def.fuel`) burns for ~1.7 s (the fire grows:
      that is the warning), with a red hazard tell when it starts and the flash 0.35 s before; then it goes up: a blast
      that breaks what stands near it (the next car: chains along a jam), knocks the hero down if he is in it (14 x k,
      not on a hero already down), and hurts the Hauler if it is (110 x k, posture 55 x k). The tanker goes up big.
      Whoever broke it open (the Hauler's guns, its charge, the hero's sword) lights it.
    - **Its body ploughs** (`boss.js _plough`, `TUNING.plough`): on the floor whatever it drives or walks into takes a
      blow by its speed and its form's mass (a brush when slow: it shoves and chips; a blow above 7 m/s: a car in the
      lane it drives down is broken open, and so set alight).
    - **Cover** (`fx.js _cover`, `TUNING.cover`): a round, a shell or a rocket flying low stops on the first cover in
      its way (world.destructibles.stop), which takes it: a car between the hero and the guns soaks the burst and is
      shot to pieces (then it burns).
  - **The Hauler follows the hero anywhere** on a map with a drawn end: its reach is the hero's ground less
    `TUNING.edgePad` (`_reach`), its circle elsewhere.
- **Consequences:** a fight left alone wrecks the highway: in a 45 s phase-1 run with nobody touching anything, 8
  cars, the tanker, the rig, an overpass span, 12 barriers, 8 rails and 33 road slabs went and 10 fuel blasts went
  off (one caught the Hauler). The fight's reset stands it all up again. Fixed on the way: world/floor.js colours a
  broken slab's pieces with `col(px, py, pz)` (no normal), so a tone lit by the normal gave NaN and the potholes
  printed black (buildStage now defaults the normal); and buildStage now gives the floor its dragon print rims at
  build. The suites that walk every level: the world's (`roam`, `bite`) and the life layers' pass on it as they are;
  the cost budget has its row (131,831 triangles); the whiff meter, the boss motion bar and the reach bar skip it with a note (the
  Hauler has no brain the meter reads and no rig the motion audit reads: its own suite is open). Open: the fuel blast's sound (it uses the world's own impact sounds), the life layers' blocks (it runs on
  their quiet defaults), a reward, the owner's playtest.
