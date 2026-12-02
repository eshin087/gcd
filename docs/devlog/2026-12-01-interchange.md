## 2026-12-01 — The Interchange, the Hauler's own level (`enemies/hauler-pit-viper`, ADR-interchange)

The owner picked the highway block-out: "make sure all the terrain is destructible and cool interactions that
naturally happen during the fight". **Done:**
- `levels/interchange.js` + `world/interchange.js`: the eleventh level, built on haulerArenas.js `buildStage` (now
  shared machinery: a floor that breaks, paint merged per slab, the set's own edge and ambience). Sound walls and
  pile-ups end the map (its own `edge`). Everything in reach breaks: road slabs, barriers, rails, cars, the rig, a fuel
  tanker, lamps, the gantry, billboards, trees, the overpass's piers and spans.
- Fuel: a broken vehicle burns, cues (red tell, flash 0.35 s before) and goes up, breaking its neighbours (chains),
  knocking the hero down in it and hurting the Hauler in it.
- The Hauler: its body ploughs through what it drives or walks into (`_plough`); its low shots stop on cover
  (`fx._cover`); it follows the hero anywhere on a drawn map (`_reach`).

**Found and fixed:** the potholes printed solid black: world/floor.js colours a broken slab's pieces with
`col(px, py, pz)`, and the road's tone read the normal: NaN. Also the floor's dragon print rims were never added
(buildStage now calls addSlabRims).

**Verified:** a 45 s natural fight (AI on, the hero walking a loop through the cars) in phases 1 and 3: the counts in
the ADR; the cue order of a fuel chain (tell, flash 0.35 s before, blast); films at the game camera's angle and from
above, before and after. Review files: `.claude/hauler-review/interchange/`.

**Open:** sounds of its own, life blocks, a reward, the owner's playtest; the pace of the wreckage (a third of the cars
gone in 45 s) is the owner's call.
