// The Hauler as a boss (ADR-hauler-fight): its numbers. Content is data: the moves' timings, tells, reach and
// damage live here; boss.js runs them. Times are seconds from the move's start unless named otherwise.
//
// The floors (COMBAT.md rule 2, [hard]): a first melee windup >= 0.7 s in phase 1, a string's hits >= 0.45 s
// apart, the cue (combat:flash) FLASH s before every impact; every blow declares its tell. The vehicle moves
// are red (a dodge answers them) and their long tell is the fold itself, which is also the opening: a blow
// that lands while it folds back into the robot (`open`) is worth more.

export const FLASH = 0.35;

export const TUNING = {
  name: 'THE HAULER, IRON OF MANY SHAPES',
  scale: 0.43, // its drawn size (hauler.js HAULER_SCALE: the robot ~4 m)
  hp: 2600,
  phaseAt: [1, 0.62, 0.3],
  posture: { max: [300, 340, 380], regenDelay: 2.6, regenRate: 18, breakTime: 3.4, hit: { light: 6, heavy: 18 } },
  execRange: 4.2, // m from its centre: the execution thrust reaches it
  execution: { damage: 280 },
  open: { mult: 1.5, posture: 1.6 }, // a blow while it folds back into the robot
  partMult: { head: 1.25, body: 1, leg: 0.9, arm: 0.9 },
  walk: { speed: 2.4, back: 1.2, turn: 2.4, near: 3.4, far: 9 }, // its walk (m/s), turn (rad/s), the range it closes to
  think: { pause: [0.55, 0.45, 0.3], first: 1.0 }, // s between moves by phase; before the first
  intro: { dur: 2.6 },
  hitPause: 0.08,
  bodyR: 1.6, // its footprint (m) round the pelvis and the chest
  // the moves: `phases` it uses them in, `range` [min, max] m to the hero it starts them from, `weight`,
  // `cd` s before it repeats one
  moves: {
    haymaker: {
      label: 'Haymaker', kind: 'melee', act: 'haymaker', phases: [1, 2, 3], range: [0, 4.6], weight: 3, cd: 2.5,
      step: { from: 0.68, to: 0.9, dist: 1.6 }, track: 0.3, // (it stops turning this long before each blow)
      hits: [{ at: 0.85, tell: 'normal', part: 'fistR', r: 1.7, damage: 22, knockback: 2.5 }],
    },
    combo: {
      label: 'Jab and Hammer', kind: 'melee', act: 'combo', phases: [1, 2, 3], range: [0, 4.4], weight: 3, cd: 3,
      step: { from: 0.6, to: 0.82, dist: 1.0 }, track: 0.3,
      hits: [
        { at: 0.8, tell: 'normal', part: 'fistL', r: 1.6, damage: 15, knockback: 1.2 },
        { at: 1.45, tell: 'blue', flare: true, part: 'fistR', r: 1.9, damage: 28, knockback: 3 },
      ],
    },
    stomp: {
      label: 'Stomp', kind: 'melee', act: 'stomp', phases: [1, 2, 3], range: [0, 3.8], weight: 2, cd: 5, track: 0.4,
      hits: [{ at: 1.05, tell: 'red', part: 'ring', r: 4.2, damage: 28, knockback: 5, knockdown: true }],
    },
    charge: {
      label: 'Highway', kind: 'truck', phases: [1, 2, 3], range: [6, 30], weight: 2, cd: 7,
      speed: 15, run: 20, width: 1.6, damage: 34, knockback: 7, knockdown: true,
    },
    barrage: {
      label: 'Twin Barrels', kind: 'tank', phases: [2, 3], range: [3, 30], weight: 2, cd: 8,
      shots: 2, aim: 0.9, gap: 1.0, shellSpeed: 45, radius: 2.3, damage: 26, knockback: 5, knockdown: true,
    },
    burrow: {
      label: 'Undermine', kind: 'drill', phases: [2, 3], range: [0, 30], weight: 2, cd: 9,
      under: 7, tremor: 0.75, radius: 2.5, damage: 32, knockback: 6, knockdown: true,
    },
    salvo: {
      label: 'Rotor Salvo', kind: 'heli', phases: [3], range: [0, 30], weight: 2, cd: 10,
      rockets: 6, gap: 0.3, radius: 1.6, damage: 14, knockback: 3, alt: 5.5, stand: 8,
      speed: 18, // (slow enough that the cue's lead fits in its flight from the stand-off)
    },
    dive: {
      label: 'Skyfall', kind: 'jet', phases: [3], range: [0, 30], weight: 1.5, cd: 11,
      loop: 2.6, radius: 3.4, damage: 36, knockback: 7, knockdown: true,
    },
  },
};
