## ADR-terrain-hazards — The clearing fights too: trees fall, debris burns, cover, the ground breaks (`?hazards=`) (2026-11-30)

- **Context:** the owner, on Cinderwood Hollow: "the terrain is still not really being a factor. i want the terrain to
  be a big part of this game ... trees to be falling near the beginning of the battle or some other things you can
  think of that naturally just gets destructed and causes projectiles and epic moments." Of four proposals they picked
  all four. The world already breaks (ADR-107: topple with a red tell, logs left lying, fire, cover for bullets) and
  the wyrm already throws pieces (ADR-110); nothing yet made the terrain act on its own or help the hero beyond
  bullets meeting a standing trunk.
- **Decision:** one module on the wyrm, `entities/dragon/terrainHazards.js` (`dragon.terrainHaz`), its numbers in
  `tuningHazards.js`, four pieces behind `?hazards=off|all|fall,burn,cover,quake` (default `all` in the browser; a
  gameplay switch: any other value voids a run's record). It reuses what exists instead of new systems:
  - **fall:** edge trees inside the wall (17 - 31.5 m out, 4 m tall at least) creak for 1 s (a lean through the new
    `destructibles.lean`, shudders, leaves and grit as glyph particles, the creak through `world:impact` 'wear' power
    3, the existing sound path) and then go through `destructibles.topple(b, dx, dz, 'world')`: the world's own red
    tell from the moment it goes, its strip marked on the ground, its flash, the blow under the trunk, the log left
    lying. Opening at 7, 16 and 27 s of the fight (x 0.85 - 1.15), then on roars (0.85) and landings (0.4), 11 s
    apart, 6 more at most. The tree is the one that reaches the hero best (its line kept 4 m off the wyrm); none
    reaching him, the edge tree nearest him falls his way (the moment without the blow). A landed one gets a floor
    mark along it (`world.groundBlow` 'dash') and its logs become a wall: soft collider circles along them (the
    wyrm's body ploughs through as through trunks) and cover.
  - **burn:** a tree alight within 13 m of the hero sheds a flaming branch every 1.3 - 2.4 s (4 in the air at most),
    each a red circle of the wyrm's own hazards (`hazards.circle`: the ground heats under it, a tell, a flash
    flashLead before, one blow: 9 + burn); 75 % of those within 16 m go over at 42 - 62 % of their burn, toward the
    hero, and throw 4 burning splinters (6 + burn each) round where the crown lands.
  - **cover:** logs stop the wyrm's bullets below 1.4 m (`bullets.js`, after the world's own cover); a standing piece
    or a log between the maw and the hero takes the breath's tick (`attacks.js`, both breath streams) and the wood
    catches; the charge's snout meeting a tree 3.5 m tall, a boulder or a stone, or a log crashes it: the piece goes
    over / bursts away from the hero, 9 shards fly that way, the run stops and the wyrm reels 2.2 s (`d._staggerT`,
    read once by SEQ.stagger; its ordinary stagger stays 1.6 s).
  - **quake:** a heavy step or a landing (`dragon:step` heavy, `dragon:land`; 5.5 s apart, 70 %) cracks the floor
    (`groundBlow` 'slam') and throws 2 - 4 rocks (+1 a phase after the first), half at the hero if he is near: red
    circles again (10 dmg). In phase 3 only, every 11 - 16 s from 6 s in, the ground caves in 4 - 9 m from the hero
    (3 at once, 5 a phase): 1.8 s of cracks spreading and glowing (glyph particles, heat in the fire field, the
    hazard's heat disc), the cave-in a red blow (14), then a burning pit (charred floor mark, scorch, fire field)
    whose contact ticks (4 + burn, blockable, none while rolling) last until the reset.
  - **Fairness:** nothing cued lands within 0.45 s of a wyrm blow already cued that needs the other answer (brain
    `_clash`, the wyrm's own guard): a piece that would is thrown harmless and uncued, a tree's creak holds (1 s at
    most, then it stands), a pit waits. The wyrm's own picks already read the hazard circles back. A falling tree asks
    at its flash through a new `brain.worldClash` (the duelists' have one): it answers only with the hazards on, so
    `?hazards=off` keeps today's world.
  - **Headless:** with no `location` (the sims) every piece is off unless a test calls `setHazards`, so the seeded
    suites replay as before; the world suite's `hazards` scenario turns each on.
- **Consequences:** the terrain helps (logs and trunks as cover, the charge baited into a tree) and hurts (falls,
  branches, rocks, pits). New APIs: `destructibles.lean`, `wreckage.crumble`, `brain.worldClash`,
  `dragon.terrainHaz` (`blocks`, `shields`, `chargeCrash`, `force`), `dragon.debug.hazard(what)`. No new event.
  Taste calls left to the owner: the pit's look (`?pit=a` a dark hole with fire round its rim, `b` a pool of fire),
  how often trees fall, and whether the falling trunk should also hurt the wyrm (today it does not). The tree's flash
  comes 0.3 s before it lands (the world's FLASH_LEAD), not the wyrm's 0.35. Not measured: what it does to the
  fight's difficulty with a human playing; the pace meters run with it off.
