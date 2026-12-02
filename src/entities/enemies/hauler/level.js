import { HaulerBoss } from './boss.js';
import { TUNING } from './tuning.js';

// The Hauler in a level's boss slot (`?boss=hauler`, main.js; a PROTOTYPE fight, ADR-hauler-fight): the same
// level, its boss and its lines swapped. Nothing is built without the switch, so no level, test or cost
// budget sees it.
export function withHauler(level) {
  return Object.freeze({
    ...level,
    boss: TUNING.name,
    createBoss: (game) => new HaulerBoss(game),
    text: Object.freeze({
      ...level.text,
      arrive: ['Something huge kneels in the middle of the ruins, engine ticking as it cools.', 'Rest at the bonfire to restore your flasks.'],
      stir: 'Its visor lights. The engine catches…',
      phase2: 'IT REMEMBERS THE TANK AND THE DRILL',
      phase3: 'IT TAKES TO THE AIR',
      victory: 'THE HAULER FALLS',
      fallen: 'The engine knocks once and goes quiet.',
      restReset: 'The machine kneels again.',
      again: 'The machine kneels in the ruins once more.',
    }),
  });
}
