import { createInterchange, INTERCHANGE_WORLD } from '../world/interchange.js';
import { HaulerBoss } from '../entities/enemies/hauler/boss.js';
import { TUNING as BOSS_TUNING } from '../entities/enemies/hauler/tuning.js';

// The Interchange (ADR-interchange): a highway nobody drives any more, under an overpass by day, and the Hauler, a
// machine of many shapes (a robot, a truck, a jet, a tank, a helicopter, a driller; ADR-hauler-pit-viper). The
// highway runs north-south through the origin; the bonfire waits on the southbound lanes. No reward yet: the owner
// has not chosen one.
export const INTERCHANGE = Object.freeze({
  id: 'interchange',
  aliases: ['highway', 'hauler', 'overpass'],
  name: 'The Interchange',
  sub: 'a highway nobody drives any more',
  boss: BOSS_TUNING.name, // the boss's full name (the title's world list; the HUD reads the boss's own)
  world: INTERCHANGE_WORLD,
  buildSet: createInterchange,
  createBoss: (game) => new HaulerBoss(game),
  text: Object.freeze({
    arrive: ['The highway runs empty under the overpass. Something huge kneels among the stalled cars, its engine ticking as it cools.', 'Rest at the bonfire to restore your flasks.'],
    stir: 'Its visor lights. The engine catches…',
    phase2: 'IT REMEMBERS THE TANK AND THE DRILL',
    phase3: 'IT TAKES TO THE AIR',
    victory: 'THE HAULER FALLS',
    fallen: 'The engine knocks once and goes quiet. Somewhere a car alarm gives up.',
    restReset: 'The machine kneels among the cars again.',
    again: 'The machine kneels on the highway once more.',
    rise: 'You rise again at the bonfire.',
  }),
});
