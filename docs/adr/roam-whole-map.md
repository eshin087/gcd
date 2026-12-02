## ADR-roam-whole-map — Every map ends at something that stands; the whole map is the combat zone (2026-12-01)

- **Context.** The owner, after playing the cathedral (ADR-saint-cathedral): running far right the hero "hits an
  invisible wall before the visible wall border"; "don't ever have the player run into invisible walls. allow the
  player to roam everywhere and make sure there are no holes at the very borders to make it look like natural walls
  that stop the player". And: the boss will not leave the cathedral, and on other levels the bosses will not leave
  the middle; every boss should follow the player anywhere on the map. And the cathedral's way in (a long paved strip
  with dark plates on it) "looks out of place", the outside "repeats the same few props".
- **Found.** Only Cinderwood ended at something drawn (its ridge, ADR-197). Every other level held the hero in a bare
  circle (`CONFIG.world.playerBound`: 40 m on Ashfall, the Throne, the Ring, the Terrace, the Hall and the cathedral,
  34 on Halcyon Plaza, 30 in the grove, 28 on the Crossing) out in open scenery that ran on past it, and each duelist
  in a smaller one (`min(dragonBound, T.bound)`: 12.2 - 13.8 m) that `moveBy` clamped him to. The cathedral's park,
  street and green ran on past its 40 m circle; its rows of houses had gaps at every corner.
- **Decision.**
  - **The end of every map** (`world/border.js`): `levels/index.js` wraps every level's `buildSet` with
    `addBorder`, so whatever builds a set (the world, the tests, the cost budget) gets it. A set without an `edge`
    gets a closed ring of crags in its own stone (Cinderwood's ridge, the owner's approved end of a map, in one row:
    ash grey on Ashfall, black glass on the Throne, red clay on the Ring, mossy grey on the Terrace, black round the
    Hall, soot on the Nave / the Foundry), or heaps of fallen concrete in the two cities, at 37 - 46 m (past the
    bonfire, its path and the landmarks, short of the fog), and a walk edge whose `at` is the ring's line + 0.25 m.
    The crags are breakables (prop art, hp 9) that crumble to a heap of scree as wide as their foot: the ring never
    opens. The grove ends in its own canes (`kind: 'none'`: the ground ends just behind the first canes with
    colliders, a lobe south past the bonfire).
  - **The cathedral's quarter closes itself** (`cathedralSet.js` `TOWN`): the street's houses west and rows of houses
    north, east and south, shoulder to shoulder with colliders along their fronts; its ground is the rectangle they
    leave (`townGround`), ~76 x 90 m: the hero walks the whole quarter, the park, the green and a churchyard behind
    the apse, and stops only at a house.
  - **An exact walk edge** (`walk.exact`, the rings and the cathedral's town): `heroAt` and `keep` read `at` itself,
    not a lane's least (a 3-degree lane stopped him up to ~2 m short of a straight wall met at a slant). Cinderwood
    keeps its lanes (its seeded fights read them through the wyrm's `arenaAt`).
  - **The boss shares the ground**: on a walk edge `world.resolve(..., 'boss')` keeps him on it and a duelist's
    `bound` is the ground's reach, so `moveBy`, `standable`, his leaps and his reach tests no longer stop at his old
    circle: he follows the hero anywhere, held by the same colliders and the same end. The wyrm keeps ADR-197's
    follow (it already followed the hero into the forest).
  - **The way round** (`world/nav.js`): steering straight at the hero, a duelist stuck on the first thing between
    them (the Ash Disciple wedged between a colossus and a pillar, the False Saint behind the cathedral's solid west
    wall). A grid over the ground (1 m cells, blocked by every collider + 0.75 m and by the ground's end), a
    breadth-first field of steps from the hero's cell (again when he changes cell, at most every 0.35 s, or the
    colliders change); a closing duelist whose straight line is blocked heads for the farthest cell down the field it
    can see (`brain.js` movement), and with no field a short detour round what stops him. With a clear line nothing
    changes (the arenas fight as they did).
  - **The Starless Lord's dais**: his old floor closed everything north of the dais's front (`bossFloor.zN`); on a map
    that is all ground only the dais, the throne and the star are closed to him (`|x| < 7`, `zS < z < zN`), and he
    leaves the block by its nearest side, so he walks round the throne to a hero behind it.
  - **The cathedral's way in**: a forecourt of setts across the doors and a footpath of pale flags of the cathedral's
    own stone wandering across the green to the bonfire (the floor's breakable slabs, as the foundry's plates were),
    instead of a long paved strip with dark steel plates. **Its outside**: benches, hand carts, a well, planters,
    clipped hedges along the park's path, crates by the stalls, a churchyard of headstones and hedges behind the
    apse, more trees (all breakables but the trees), four stalls each its own; pigeons on the arcade's piers and the
    walls, rabbits on the park's lawns, footsteps on stone and grass (the living world's blocks, by stage).
- **Consequences.**
  - Cost (`tests/cost-baseline.json`, raised on purpose): +3 - 9 % triangles on the eight ringed levels (one row,
    coarse bricks, a single lump of scree each: two rows with full rubble were +23 - 56 %), more bones / breakables /
    colliders; the cathedral +11 % (its houses and props). `npm run perf` before / after in the PR.
  - A boss now goes where the hero goes: moves that use the set's pieces (the Ash Disciple's pillars, the False
    Saint's columns) find none far from the middle and are not chosen there; the houses and the street of the
    cathedral's town stay static (no blow breaks a house), as before.
  - The world test `roam` holds it: every level of the registry has a walk edge, the hero walking out 72 ways is
    stopped with a collider's face within 0.3 m of his (the grove: inside its canes), a boss sent off the map is held
    on the same ground. A new level needs a `BORDERS` row or its own `edge`.
  - Skybreak's crown (`?ring=c`) keeps its own rim; the training room keeps its circle.
