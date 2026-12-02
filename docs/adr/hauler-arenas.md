## ADR-hauler-arenas — Three block-out arenas for the Hauler, shown before one is built as its level (2026-12-01)

- **Context:** the Hauler fights in whatever level `?boss=hauler` swaps it into (Cinderwood by default: a forest
  clearing). The owner asked why it has no level of its own, and then for arena sketches. Their picks for stages
  bind here too: daylight, a place that says where it is (not "a random cathedral"), no people, nothing black over
  the fight, judged at the game camera (which sees the floor far more than walls).
- **Decision:** three block-outs, each a set of its own behind `?boss=hauler&haulerStage=highway|yard|quarry`
  (`world/haulerArenas.js`; `hauler/level.js` swaps the set, the world numbers, the banner and the arrival line, and
  keeps the level's id so the title and the records are untouched). Shapes and layout only: boxes and cylinders
  through the prop art path, every piece in reach a breakable (cars, barriers, containers, crushed-car stacks, tyre
  piles, machines; a two-part piece where a boom or a truss falls off its base), a seamless carved floor (asphalt,
  dirt, limestone: slab seams read as tiles), far scenery as one static mesh, a sky dome. The same world numbers in
  all three (the bonfire south at z 28, the Hauler kneeling at (0, -6), a 24 m boss bound) so the fight is the same.
  - **A, the Interchange:** a six-lane highway north-south, a median of jersey barriers (its charge runs down it),
    stalled cars, a jackknifed trailer, an overpass across the north end, a sign gantry on the way in (over the
    fight it hid the fight), lamp posts, billboards, grass verges.
  - **B, the Breaker's Yard:** a scrapyard by afternoon: stacks of crushed cars, five containers, a crawler crane
    with its magnet, a crusher on a pad, wrecks, tyre piles (they burn), drums, the office, a fence.
  - **C, the Quarry:** a limestone pit at midday: terraces stepping up round three sides (out of reach), a giant
    haul truck, an excavator, a conveyor on trestles, a drill rig, stockpiles, cut blocks, boulders.
- **Consequences:** nothing is built without the switch (no level, test or cost budget sees it). The pick becomes a
  real level later: its own registry entry, life blocks, a cost baseline row, the title's slot, floor marks. Seen and
  left in the block-outs: the dark soil print round the floors (the ground's own), no sounds of their own.
