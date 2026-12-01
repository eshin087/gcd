## ADR-terrain-causes — Every terrain hazard has a cause the player sees; terrain coming down on the hero is not seen through (2026-12-01)

- **Context:** the owner, on the terrain hazards (ADR-terrain-hazards): pits "how is this spawning? is the dragon
  causing it? i don't want it to be random. every attack spell terrain interaction needs to make sense and logical";
  "the clip effect of the player always showing makes the tree falling look awkward. lets make terrain projectiles or
  interactions that is attacking the player not do the see through clip effect"; the bark chips (`?fallHint=b`,
  ADR-fall-hint) "looks like random bark that spawns out of nowhere". Before: the opening's trees fell on a clock (7 /
  16 / 27 s) and phase 3's pits opened on a clock (11 - 16 s) 4 - 9 m from the hero; the bark rained from the strip.
- **Decision:**
  - Trees (terrainHazards.js `_fallDirector`, `_pickTree` with a cause): only the wyrm shakes one down: its roar
    (any edge tree within 40 m of its maw; the fight's own opening roar counts), a heavy step or a landing (within
    15 m of where it struck). Shaken loose, an edge tree comes down the way it leans, over the clearing: toward the
    hero when he is within 1.15 rad of straight in from it and within its reach, else (the fight's first 45 s) straight
    inward. Away from the blow was tried first: nearly every edge tree then fell out of the clearing.
  - Pits (`_slamPit`): in the last phase a heavy step or a landing may split the burning ground: a crack runs from where
    it struck toward the hero (3 - 8 m, 2.5 m short of him), marked on the floor at once (a 'dash' floor mark) and glowing
    as it runs over the first 40 % of the 1.8 s warning; the pit caves in at its end. No clock.
  - The ghost (ADR-106): `pipeline.seenHold` (frames): destructibles `_holdSeen` sets it while a piece a boss sent is
    falling or flying within reach of the hero (its strip + 1.5 m), 24 frames past the last; the seen-through pass does
    not run meanwhile. The hero's own felled pieces keep the ghost.
  - Bark (`?fallHint=b`, now the default): chips leave the trunk's surface where it is drawn each frame, with the
    trunk's own swing (height x the turn's speed), a little slower than it, and arc down onto its line; the hinge at its
    foot bursts as it goes; through the creak before, the bark splits at the back of its foot (terrainHazards
    `_barkCrack`). Pit look `b` (a pool of fire) is the default (the owner's pick).
- **Consequences:** world `hazards`: no tree falls without a roar / heavy step / landing before it (each creak within
  0.25 s of one), a roar shakes one at once, no pit in phase 3 without a slam, the pit lies on the line from the slam to
  the hero, the ghost is held while a trunk comes down on him.
