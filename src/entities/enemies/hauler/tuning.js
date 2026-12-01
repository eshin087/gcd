// The Hauler as a boss (ADR-hauler-fight): its numbers. Content is data: the moves' timings, tells, reach and
// damage live here; boss.js runs them. A move's times are MOVE time: they run `rate[phase]` x real time (the
// boss gets faster as it gets angry); the folds play at `foldRate[phase]` x. The cue's lead (FLASH) is real time.
//
// The floors (COMBAT.md rule 2, [hard]): a first melee windup >= 0.7 s in phase 1 (the haymaker's 0.85 / 1.18 =
// 0.72), a string's hits >= 0.45 s apart (the combo's 0.65 / 1.42 = 0.46 in phase 3), the cue (combat:flash)
// FLASH s before every impact; every blow declares its tell. A projectile is cued in flight, or at its muzzle
// before it fires when its flight is shorter than the cue's lead.
//
// Every move is open in every phase (the owner, 2026-12-01: "dont make a phase only have a certain
// transformation"): `weight` is per phase; the later phases lean to the forms and chain moves without a pause.

export const FLASH = 0.35;

export const TUNING = {
  name: 'THE HAULER, IRON OF MANY SHAPES',
  scale: 0.43, // its drawn size (hauler.js HAULER_SCALE: the robot ~4 m)
  hp: 3400,
  phaseAt: [1, 0.62, 0.3],
  rate: [1.18, 1.3, 1.42], // move time per real second, by phase
  foldRate: [1.6, 1.8, 2.0], // the folds' playback, by phase
  chain: [0.3, 0.5, 0.7], // the chance it goes straight into its next move, by phase
  posture: { max: [300, 340, 380], regenDelay: 2.6, regenRate: 18, breakTime: 3.0, hit: { light: 6, heavy: 18 } },
  execRange: 4.2, // m from its centre: the execution thrust reaches it
  execution: { damage: 280 },
  open: { mult: 1.5, posture: 1.6 }, // a blow while it folds back into the robot
  partMult: { head: 1.25, body: 1, leg: 0.9, arm: 0.9 },
  walk: { speed: 4.2, back: 2.2, turn: 3.6, near: 3.2, far: 9 }, // its walk (m/s), turn (rad/s), the range it closes to
  think: { pause: [0.2, 0.12, 0.05], first: 0.5 }, // s between moves by phase (when it does not chain); before the first
  intro: { dur: 2.2 },
  bodyR: 1.6, // its footprint (m) round the pelvis and the chest
  // the moves: `range` [min, max] m to the hero it starts them from, `weight` by phase, `cd` s before it repeats one
  moves: {
    haymaker: {
      label: 'Haymaker', kind: 'melee', act: 'haymaker', range: [0, 4.6], weight: [3, 2.2, 1.6], cd: 2,
      step: { from: 0.68, to: 0.9, dist: 1.8 }, track: 0.3, // (it stops turning this long before each blow)
      hits: [{ at: 0.85, tell: 'normal', part: 'fistR', r: 1.7, damage: 22, knockback: 2.5 }],
    },
    combo: {
      label: 'Jab and Hammer', kind: 'melee', act: 'combo', range: [0, 4.4], weight: [3, 2.2, 1.6], cd: 2.5,
      step: { from: 0.6, to: 0.82, dist: 1.2 }, track: 0.3,
      hits: [
        { at: 0.8, tell: 'normal', part: 'fistL', r: 1.6, damage: 15, knockback: 1.2 },
        { at: 1.45, tell: 'blue', flare: true, part: 'fistR', r: 1.9, damage: 28, knockback: 3 },
      ],
    },
    stomp: {
      label: 'Stomp', kind: 'melee', act: 'stomp', range: [0, 3.8], weight: [2, 1.6, 1.2], cd: 4, track: 0.4,
      hits: [{ at: 1.05, tell: 'red', part: 'ring', r: 4.2, damage: 28, knockback: 5, knockdown: true }],
    },
    // the robot's arsenal
    cannon: {
      label: 'Arm Cannon', kind: 'cannon', act: 'aim', range: [5.5, 30], weight: [2.2, 2.2, 2], cd: 3.5,
      raise: 0.45, rounds: 6, gap: 0.17, speed: 16, spread: 0.5, radius: 0.9, damage: 7, knockback: 0.6, hold: 0.35,
    },
    missiles: {
      label: 'Missile Rain', kind: 'missiles', act: 'launch', range: [0, 30], weight: [1.6, 2, 2.2], cd: 5,
      raise: 0.45, count: 8, gap: 0.12, flight: 1.15, arc: 7, spread: 2.6, radius: 1.6, damage: 12, knockback: 3, hold: 0.4,
    },
    // the forms (each its own arsenal)
    charge: {
      label: 'Highway', kind: 'truck', range: [5, 30], weight: [1.6, 2, 2.4], cd: 5,
      rev: 0.2, speed: 17, run: 20, width: 1.6, damage: 34, knockback: 7, knockdown: true,
    },
    barrage: {
      label: 'Twin Barrels', kind: 'tank', range: [3, 30], weight: [1.3, 2, 2.4], cd: 6,
      shots: 3, aim: 0.55, gap: 0.6, shellSpeed: 45, radius: 2.3, damage: 24, knockback: 5, knockdown: true,
    },
    burrow: {
      label: 'Undermine', kind: 'drill', range: [0, 30], weight: [1.1, 1.8, 2.4], cd: 6,
      under: 11, tremor: 0.6, radius: 2.5, damage: 32, knockback: 6, knockdown: true,
    },
    salvo: {
      label: 'Rotor Salvo', kind: 'heli', range: [0, 30], weight: [1, 1.8, 2.4], cd: 7,
      fly: 0.6, rockets: 8, gap: 0.22, radius: 1.6, damage: 12, knockback: 3, alt: 5.5, stand: 8,
      speed: 18, // (slow enough that the cue's lead fits in its flight from the stand-off)
    },
    dive: {
      label: 'Skyfall', kind: 'jet', range: [0, 30], weight: [0.9, 1.6, 2.4], cd: 7,
      // a strafing pass (guns walked along the floor through the hero), a turn, then the dive onto him
      pass: { from: 13, speed: 15, alt: 5, every: 0.07, ahead: 8, round: 20, radius: 0.9, damage: 7, past: 7 },
      turn: 1.2, radius: 3.4, damage: 36, knockback: 7, knockdown: true,
    },
  },
};
