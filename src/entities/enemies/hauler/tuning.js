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
  // (phase 1's rate keeps the first melee windups at the 0.7 s floor: 0.85 / 1.2; the later phases may be faster)
  rate: [1.2, 1.6, 1.85], // move time per real second, by phase
  foldRate: [2.6, 2.9, 3.2], // the folds' playback, by phase (a fold ~0.7 s)
  chain: [0.75, 0.9, 1], // the chance it goes straight into its next move, by phase
  posture: { max: [300, 340, 380], regenDelay: 2.6, regenRate: 18, breakTime: 3.0, hit: { light: 6, heavy: 18 } },
  execRange: 4.2, // m from its centre: the execution thrust reaches it
  execution: { damage: 280 },
  open: { mult: 1.5, posture: 1.6 }, // a blow while it folds back into the robot
  partMult: { head: 1.25, body: 1, leg: 0.9, arm: 0.9 },
  walk: { speed: 5, back: 2.6, turn: 4.5, near: 3.2, far: 9 }, // its walk (m/s), turn (rad/s), the range it closes to
  boost: { from: 6.5, speed: 11 }, // further than `from` m it skates in on the thrusters in its feet (m/s)
  think: { pause: [0.05, 0, 0], first: 0.3 }, // s between moves by phase (when it does not chain); before the first
  intro: { dur: 1.8 },
  bodyR: 1.6, // its footprint (m) round the pelvis and the chest
  // on a map with a drawn end (ADR-roam-whole-map) it may stand as far out as the hero's ground less this (m)
  edgePad: 2.2,
  // its body meets the world (boss.js `_plough`, ADR-interchange): power = (speed - minSpeed) x perSpeed x its form's
  // mass, at most `max`; a brush below `blowSpeed` m/s (it shoves and chips), a blow above (a car in its lane goes);
  // the swept band is `width` m to each side, `front` m ahead of its root; above `maxAlt` m it meets nothing
  plough: {
    minSpeed: 1.5, perSpeed: 0.16, max: 2.4, blowSpeed: 7, jump: 4, maxAlt: 1.2,
    mass: { robot: 0.5, truck: 1.3, tank: 1.6, drill: 1.5, jet: 0.6, heli: 0.4 },
    width: { robot: 1.1, truck: 1.3, tank: 1.6, drill: 1.5, jet: 1.4, heli: 1.2 },
    front: { robot: 0.6, truck: 1.9, tank: 1.6, drill: 2.0, jet: 1.5, heli: 0.5 },
  },
  // a round, a shell or a rocket flying low meets the cover in its way (fx.js: world.destructibles.stop): what
  // stands between the Hauler and the hero takes it (power by kind) and the shot ends there
  cover: { below: 2.4, after: 0.12, power: { bullet: 0.22, shell: 1.2, rocket: 0.8, missile: 0.8 } },
  // the moves: `range` [min, max] m to the hero it starts them from, `weight` by phase, `cd` s before it repeats one
  moves: {
    haymaker: {
      label: 'Haymaker', kind: 'melee', act: 'haymaker', range: [0, 4.6], weight: [3, 2.2, 1.6], cd: 1.2,
      step: { from: 0.68, to: 0.9, dist: 1.8 }, track: 0.3, // (it stops turning this long before each blow)
      hits: [{ at: 0.85, tell: 'normal', part: 'fistR', r: 1.7, damage: 22, knockback: 2.5 }],
    },
    combo: {
      label: 'Jab and Hammer', kind: 'melee', act: 'combo', range: [0, 4.4], weight: [3, 2.2, 1.6], cd: 1.5,
      step: { from: 0.65, to: 0.87, dist: 1.2 }, track: 0.3,
      // (0.85 / 1.2 = 0.71 s in phase 1; the hammer 0.85 later: 0.46 s at phase 3's 1.85, over the string's 0.45 floor)
      hits: [
        { at: 0.85, tell: 'normal', part: 'fistL', r: 1.6, damage: 15, knockback: 1.2 },
        { at: 1.7, tell: 'blue', flare: true, part: 'fistR', r: 1.9, damage: 28, knockback: 3 },
      ],
    },
    stomp: {
      label: 'Stomp', kind: 'melee', act: 'stomp', range: [0, 3.8], weight: [2, 1.6, 1.2], cd: 2.5, track: 0.4,
      hits: [{ at: 1.05, tell: 'red', part: 'ring', r: 4.2, damage: 28, knockback: 5, knockdown: true }],
    },
    // the robot's arsenal
    cannon: {
      label: 'Arm Cannon', kind: 'cannon', act: 'aim', range: [6, 30], weight: [2.2, 2.2, 2], cd: 2.5,
      raise: 0.3, rounds: 8, gap: 0.1, speed: 16, spread: 0.5, radius: 0.9, damage: 6, knockback: 0.6, hold: 0.15,
    },
    missiles: {
      label: 'Missile Rain', kind: 'missiles', act: 'launch', range: [0, 30], weight: [1.6, 2, 2.2], cd: 3.5,
      raise: 0.3, count: 8, gap: 0.08, flight: 0.9, arc: 7, spread: 2.6, radius: 1.6, damage: 12, knockback: 3, hold: 0.4,
    },
    // the forms (each its own arsenal)
    charge: {
      label: 'Highway', kind: 'truck', range: [5, 30], weight: [1.6, 2, 2.4], cd: 4,
      rev: 0.1, speed: 22, run: 18, width: 1.6, damage: 34, knockback: 7, knockdown: true,
    },
    // the truck's and the driller's batteries: the twin guns (normal: rounds cued in flight), then the housings'
    // missiles (red: cued in the fall); `aim` move s before the first round, `open` the lids' swing
    convoy: {
      label: 'Convoy Battery', kind: 'battery', form: 'truck', clip: 'toTruck', range: [5, 30], weight: [1.2, 1.8, 2.2], cd: 5,
      turn: 2.6, crawl: 4, near: 8, aim: 0.15, rounds: 10, gap: 0.09, speed: 17, spread: 0.6, radius: 0.9, damage: 6, knockback: 0.6,
      open: 0.3, count: 8, mgap: 0.08, flight: 0.95, arc: 6.5, mspread: 2.6, mradius: 1.6, mdamage: 12, mknockback: 3, hold: 0.25,
    },
    grind: {
      label: 'Bore Battery', kind: 'battery', form: 'drill', clip: 'toDrill', range: [4, 30], weight: [1, 1.6, 2.2], cd: 5,
      turn: 2.0, crawl: 2.5, near: 6, aim: 0.15, rounds: 12, gap: 0.08, speed: 16, spread: 0.7, radius: 0.9, damage: 5, knockback: 0.5,
      open: 0.3, count: 6, mgap: 0.1, flight: 1.0, arc: 5.5, mspread: 2.2, mradius: 1.6, mdamage: 12, mknockback: 3, hold: 0.25,
    },
    barrage: {
      label: 'Twin Barrels', kind: 'tank', range: [3, 30], weight: [1.3, 2, 2.4], cd: 4,
      shots: 3, aim: 0.4, gap: 0.42, shellSpeed: 45, radius: 2.3, damage: 24, knockback: 5, knockdown: true,
    },
    burrow: {
      label: 'Undermine', kind: 'drill', range: [0, 30], weight: [1.1, 1.8, 2.4], cd: 4,
      under: 15, tremor: 0.7, // (>= the cue's lead x phase 3's rate: 0.35 x 1.85)
      radius: 2.5, damage: 32, knockback: 6, knockdown: true,
    },
    salvo: {
      label: 'Rotor Salvo', kind: 'heli', range: [0, 30], weight: [1, 1.8, 2.4], cd: 4.5,
      fly: 0.4, rockets: 8, gap: 0.15, radius: 1.6, damage: 12, knockback: 3, alt: 5.5, stand: 8,
      speed: 18, // (slow enough that the cue's lead fits in its flight from the stand-off)
    },
    dive: {
      label: 'Skyfall', kind: 'jet', range: [0, 30], weight: [0.9, 1.6, 2.4], cd: 4.5,
      // a strafing pass (guns walked along the floor through the hero), a turn, then the dive onto him
      pass: { from: 12, speed: 20, alt: 5, every: 0.06, ahead: 8, round: 20, radius: 0.9, damage: 7, past: 5 },
      turn: 0.8, radius: 3.4, damage: 36, knockback: 7, knockdown: true,
    },
  },
};
