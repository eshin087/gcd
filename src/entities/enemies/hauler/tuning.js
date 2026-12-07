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

import { lookOf } from '../duelist/lookSwitch.js';

export const FLASH = 0.35;

// the Tripo body (?haulerBody=tripo, ADR-hauler-tripo): a foot of its walk / run down (a print of `stepPower` and
// `stepR` m, `stepPuff` dust letters, a shake of `stepShake` when the hero is within `shakeNear` m), and the fold's
// change-over (sparks at the chest, head, fists and feet and `sparks` more over the body, `swapPuff` dust letters in `swapR` m, `steam` smoke puffs)
// the Tripo body's gait (the owner, 2026-12-05: the run must be the model's run, not a hurried walk): it walks only
// at the walk clip's own pace (`walk` m/s at today's size; the clip's 0.73 x its 3.35 m) for the last steps, and runs
// in at the boost speed whenever the hero is more than `runFrom` m beyond the range it closes to (both grow with the size)
export const TRIPO_GAIT = { walk: 2.45, runFrom: 1.5 };
export const TRIPO_FX = { stepPower: 0.3, stepR: 0.7, stepPuff: 5, stepShake: 0.06, shakeNear: 9, swapR: 1.8, swapPuff: 18, steam: 18, sparks: 8 };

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
  // a strike every `every` [min, max] s (from one's start to the next's: the robot fights between them); `first` s
  // into the fight the first (the owner's pick, 2026-12-01: every 6 - 8 s)
  strike: { every: [6, 8], first: 3 },
  intro: { dur: 1.8 },
  bodyR: 1.6, // its footprint (m) round the pelvis and the chest
  // on a map with a drawn end (ADR-roam-whole-map) it may stand as far out as the hero's ground less this (m)
  edgePad: 2.2,
  // its body meets the world (boss.js `_plough`, ADR-interchange): power = (speed - minSpeed) x perSpeed x its form's
  // mass, at most `max`; a brush below `blowSpeed` m/s (it shoves and chips), a blow above (a car in its lane goes);
  // the swept band is `width` m to each side, `front` m ahead of its root; above `maxAlt` m it meets nothing
  plough: {
    minSpeed: 1.5, perSpeed: 0.16, max: 2.4, blowSpeed: 7, jump: 4, maxAlt: 1.2,
    mass: { robot: 0.5, truck: 1.3, tank: 1.6, jet: 0.6, heli: 0.4, bike: 0.9, car: 1.1, missile: 0 },
    width: { robot: 1.1, truck: 1.3, tank: 1.6, jet: 1.4, heli: 1.2, bike: 0.8, car: 1.3, missile: 1 },
    front: { robot: 0.6, truck: 1.9, tank: 1.6, jet: 1.5, heli: 0.5, bike: 1.0, car: 1.7, missile: 0 },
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
      // (black, ADR-combat-standard: every fight one black blow; it was red at 1.05: the knee held up 0.4 s longer, a charge)
      hits: [{ at: 1.45, tell: 'black', part: 'ring', r: 4.2, damage: 32, knockback: 5, knockdown: true }],
    },
    // THE TRIPO BODY'S OWN (`?haulerBody=tripo` only, `tripo: true`: never chosen, listed or triggered on the block
    // body; ADR-hauler-tripo): its boxing and kick clips (tripoMoves.js). `part` footR / heelR: the right foot's toe /
    // heel; `ground`: the blow also meets the floor there (world.groundBlow, a mark of its kind)
    tJab: {
      label: 'Lunge Jab', kind: 'melee', act: 'tJab', tripo: true, range: [0, 4.4], weight: [1.6, 1.5, 1.3], cd: 1.4, track: 0.25,
      hits: [{ at: 0.88, tell: 'normal', part: 'fistL', r: 1.5, damage: 14, knockback: 1.5 }],
    },
    tOverhand: {
      label: 'Overhand', kind: 'melee', act: 'tOverhand', tripo: true, range: [0, 4.2], weight: [1.3, 1.4, 1.4], cd: 2, track: 0.3,
      hits: [{ at: 0.95, tell: 'blue', part: 'fistL', r: 1.7, damage: 24, knockback: 2.5 }],
    },
    tString: {
      label: 'Iron String', kind: 'melee', act: 'tString', tripo: true, range: [0, 4.2], weight: [1.1, 1.5, 1.8], cd: 3, track: 0.25,
      // two big blows (the owner's pick, 2026-12-05): 0.9 / 1.2 = 0.75 s in phase 1; 1.1 move s apart: 0.59 s at phase 3's 1.85
      hits: [
        { at: 0.9, tell: 'normal', part: 'fistL', r: 1.6, damage: 16, knockback: 1.6 },
        { at: 2.0, tell: 'blue', flare: true, part: 'fistR', r: 1.9, damage: 28, knockback: 3.5 },
      ],
    },
    tWheel: {
      label: 'Wheel Kick', kind: 'melee', act: 'tWheel', tripo: true, range: [0, 4], weight: [1.2, 1.4, 1.5], cd: 2.5, track: 0.35,
      hits: [{ at: 1.0, tell: 'normal', part: 'footR', r: 1.9, damage: 22, knockback: 4 }],
    },
    tAxe: {
      label: 'Axe Kick', kind: 'melee', act: 'tAxe', tripo: true, range: [0, 4.2], weight: [1, 1.3, 1.5], cd: 4, track: 0.45,
      hits: [{ at: 1.55, tell: 'red', part: 'heelR', r: 2.2, damage: 30, knockback: 4, knockdown: true, ground: { kind: 'slam', power: 1.1, r: 1.8 } }],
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
    // THE STRIKES (ADR-hauler-strikes; the owner, 2026-12-01: "all his transformation moments to be more of a quick
    // epic attack"): `strike` moves, one every TUNING.strike.every s; each folds ON THE MOVE in `foldIn` s, makes one
    // pass and folds back in `foldOut` s (the opening). Real time (not the move clock). Every blow red (a dodge) but
    // the drive-by's rounds; the first >= 0.7 s after the strike's tell (`near` / `range`: it never starts a ram
    // closer than its run-up allows).
    charge: {
      label: 'Highway', kind: 'ram', strike: true, range: [8, 30], weight: [1.6, 1.8, 2], cd: 9,
      foldIn: 0.4, foldOut: 0.5, near: 10, accel: 34, speed: 24, run: 22, past: 4, brake: 30,
      width: 1.6, damage: 34, knockback: 7, after: 0.18,
    },
    convoy: {
      label: 'Convoy', kind: 'driveby', strike: true, range: [7, 30], weight: [1.3, 1.6, 2], cd: 10,
      foldIn: 0.4, foldOut: 0.5, offset: 5.5, speed: 17, max: 2.6, past: 4, open: 4,
      rounds: 7, gap: 0.09, rspeed: 17, spread: 0.6, rradius: 0.9, rdamage: 6,
      count: 5, mgap: 0.09, flight: 0.8, arc: 6, mspread: 2.4, mradius: 1.6, mdamage: 12,
    },
    barrage: {
      label: 'Big Shot', kind: 'bigshot', strike: true, range: [5, 30], weight: [1.4, 1.6, 2], cd: 9,
      foldIn: 0.42, foldOut: 0.5, skid: 5, aim: 0.3, gap: 0.45, traverse: 7, shots: [1, 1, 2],
      shellSpeed: 45, radius: 3.0, damage: 30, knockback: 6, kick: 7, k: 1.5,
    },
    salvo: {
      label: 'Rotor Salvo', kind: 'rotor', strike: true, range: [3, 30], weight: [1.2, 1.6, 2], cd: 10,
      foldIn: 0.5, foldOut: 0.5, stand: 4, closing: 9, alt: 5.5,
      rockets: 6, gap: 0.07, ring: 3.2, speed: 22, radius: 1.5, damage: 12, wait: 0.15,
      drop: 0.65, touch: 0.32, slamR: 3.0, slamDamage: 26,
    },
    dive: {
      label: 'Skyfall', kind: 'flyby', strike: true, range: [6, 30], weight: [1.3, 1.6, 2], cd: 9,
      foldIn: 0.38, foldOut: 0.5, speed: 24, alt: 5, max: 2.2, past: 3,
      bombs: 6, every: 0.07, dropFrom: 9, ahead: 5, jitter: 1.3, fall: 0.5, radius: 1.6, damage: 14,
    },
    // the three forms that took the driller's place
    wheelie: {
      label: 'Road Rash', kind: 'bike', strike: true, range: [8, 30], weight: [1.3, 1.6, 2], cd: 9,
      foldIn: 0.4, foldOut: 0.5, near: 10, accel: 36, speed: 26, offset: 1.4, drift: 2.2, swing: 1.1,
      past: 3, brake: 42, radius: 2.0, damage: 28, knockback: 6,
    },
    cruise: {
      label: 'Cruise Missile', kind: 'cruise', strike: true, range: [0, 30], weight: [1.1, 1.5, 2], cd: 11,
      foldIn: 0.36, foldOut: 0.5, climb: 55, top: 24, hang: 0.2, fall: 62, len: 4.4,
      radius: 3.4, power: 2.4, damage: 34, knockback: 7, k: 1.8,
    },
    drift: {
      label: 'Drift King', kind: 'drift', strike: true, range: [4, 30], weight: [1.2, 1.6, 2], cd: 10,
      foldIn: 0.4, foldOut: 0.5, r: 6.5, speed: 18, arc: 1.0, slip: 0.45, cut: 22, past: 3, brake: 26,
      width: 1.5, damage: 30, knockback: 6, after: 0.15,
    },
  },
};

// `?haulerSize=a|b` (ADR-hauler-tripo; the owner, 2026-12-05: "hauler should be bigger anyways since hes a
// transformer"): the whole Hauler drawn `a` 1.4x or `b` 1.8x today's size (every form), and what is measured in
// metres round its body grows with it: its footprint, its melee reach (each move's `range` max and each blow's `r`;
// the blows land at the fist / foot, which the scale carries), the range it closes to, the execution's reach, the
// band it ploughs and its footfalls, and the range it boosts in from. Its walk and boost are faster by the square
// root (a longer stride, the same cadence).
// Read once, from the URL, when the module loads; without it nothing changes.
export const HAULER_SIZES = { a: 1.4, b: 1.8 };
// (`b`, the owner's pick 2026-12-05, the default; `?haulerSize=0` today's size)
export const HAULER_SIZE = HAULER_SIZES[lookOf('haulerSize', 'b', 'b')] ?? 1;

/**
 * The Hauler in finer letters, every form (ADR-hauler-fine): that many steps down the zoom ladder's fonts (the same
 * letters, smaller: 1080p's 6x9 cells -> 5x8 -> 4x6) on the whole Hauler, the robot, every vehicle form, the folds
 * between them and any form added to his set later (hauler.js marks the set's root `userData.artFine`; pipeline
 * setFineArt). The owner, 2026-12-06: first the robot ("the truck ... look very detailed and clear and thats the feel i
 * want on the boss itself too"; at the game camera his limbs were 3-4 letters wide), then "make sure all the existing
 * forms and any new future forms also have the same prints in letters as the boss so its consistent". Default 2 (the
 * owner's pick, two sizes smaller); `?haulerFine=0` the letters before, `1` one size smaller. Bends the one letter size
 * of the house style for him (STYLE.md).
 */
export const HAULER_FINE = Math.max(0, Math.min(3, Math.round(Number(lookOf('haulerFine', '2', '2'))) || 0));

export function sizeTuning(T, fx, k, gait = TRIPO_GAIT) {
  if (!(k > 0) || k === 1) return;
  const sk = Math.sqrt(k);
  T.scale *= k;
  T.bodyR *= k;
  T.execRange *= k;
  T.edgePad *= k;
  T.walk.near *= k;
  T.walk.far *= k;
  T.walk.speed *= sk;
  T.walk.back *= sk;
  T.boost.from *= k;
  T.boost.speed *= sk;
  for (const f of Object.keys(T.plough.width)) {
    T.plough.width[f] *= k;
    T.plough.front[f] *= k;
  }
  for (const def of Object.values(T.moves)) {
    if (def.kind !== 'melee') continue;
    def.range = [def.range[0], def.range[1] * k];
    for (const h of def.hits ?? []) {
      h.r *= k;
      if (h.ground) h.ground = { ...h.ground, r: h.ground.r * k };
    }
  }
  gait.walk *= k;
  gait.runFrom *= k;
  fx.stepR *= k;
  fx.swapR *= k;
  fx.stepShake *= sk;
  fx.shakeNear *= k;
}
sizeTuning(TUNING, TRIPO_FX, HAULER_SIZE);
