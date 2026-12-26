import { P } from '../../player/anim.js';
import { DIM } from '../../player/heroDims.js';
import { lerp, smoothstep } from '../../../core/math.js';
import { FLY_B, LIMBS, flierLegs } from './limbs.js';

// HIS FLIGHTS AS THEY ARE DRAWN (`?anatomy=poses`): Fly-By, Through the Tower. The root is flight.js's and terrain.js's: away at 37 m/s,
// still, through the hero at 40. He went both ways in one crouch, his face to the hero and his chest over his knees, and lay down in
// the air at the blow. Here:
//
//   away      as if a line on his belt had him: the hips go first, chest, arms and legs stay toward the hero; he pulls up out of it
//   the coil  one knee up, the long leg behind, the right fist drawn to his ribs, the left hand on the hero
//   off       the raised leg drives back through and he is level; the chest leads, the legs come after it one behind the other
//   the blow  the left hand goes home as the right goes out: the fight's own pose at the contact
//   the stop  the root glides out in a third of a second: he draws his knees up, his legs come through under him and past, the arms
//             open, and he is upright. The same where he turns in the air behind the hero and goes on away from him
//
// He leaves when flight.js says, not at a point of the beat's clock, so what is between leaving and the blow is laid over the keys.

const ANK = DIM.ankle;
const F = {
  up: 0.1, // s after he has left he is level
  fist: [0.2, 0.045], // s before the contact the fist sets out, and is out: at 40 m/s it meets him that much sooner than his root does
};

const SCALAR = {
  bX: P.bodyX, bY: P.bodyY, bZ: P.bodyZ, pitch: P.pitch, yaw: P.yaw, roll: P.roll, hip: P.pelvY, hipZ: P.pelvZ, hipX: P.pelvX, spX: P.spX, spY: P.spY, spZ: P.spZ,
  hdX: P.hdX, hdY: P.hdY, hdZ: P.hdZ, flat: P.footFlat, rFy: P.rFy, lFy: P.lFy,
};
const VEC = { rH: P.rH, rP: P.rP, lH: P.lH, lP: P.lP, rK: P.rK, lK: P.lK, rF: P.rF, lF: P.lF };
/** Pose `a` turned into `b` by `k`, laid over `p` by `w`. No allocation. */
export function lay(p, a, b, k, w) {
  for (const f in SCALAR) if (f in a) p[SCALAR[f]] = lerp(p[SCALAR[f]], f in b ? lerp(a[f], b[f], k) : a[f], w);
  for (const f in VEC) if (f in a) for (let i = 0; i < 3; i++) p[VEC[f] + i] = lerp(p[VEC[f] + i], f in b ? lerp(a[f][i], b[f][i], k) : a[f][i], w);
}

const none = { roll: 0, hipX: 0, hipZ: 0, spZ: 0, hdZ: 0, bX: 0 };
/** Away from the hero: the hips first. */
const AWAY = {
  ...none, yaw: -0.05, hip: 0, spY: 0, hdY: 0.05, bY: -0.03, bZ: -0.05, pitch: -0.36, spX: 0.2, hdX: 0.2, flat: 0.1,
  rH: [-0.1, -0.24, 0.36], rP: [-0.75, -0.6, -0.2], lH: [0.13, -0.2, 0.38], lP: [0.8, -0.55, -0.2], rF: [-0.1, ANK + 0.3, 0.4], lF: [0.12, ANK + 0.06, 0.4], rK: [-0.1, 0.4, 1], lK: [0.1, 0.1, 1], rFy: -0.1, lFy: 0.1,
};
/** He pulls up: the legs swing back under him and behind. */
const PULL = {
  ...none, yaw: -0.12, hip: 0, spY: -0.05, hdY: 0.12, bY: -0.05, bZ: 0.04, pitch: 0.16, spX: 0.02, hdX: -0.06, flat: 0.1,
  rH: [-0.02, -0.34, 0.08], rP: [-0.75, -0.3, -0.6], lH: [0.06, -0.24, 0.3], lP: [0.8, -0.6, -0.1], rF: [-0.1, ANK + 0.3, 0.12], lF: [0.12, ANK + 0.08, -0.26], rK: [-0.1, 0.3, 1], lK: [0.1, 0, 1], rFy: -0.1, lFy: 0.1,
};
/** Drawn up to go: one knee under him, the fist at his ribs and its elbow straight behind it (the hand was behind his back, and no shoulder folds an
 *  arm there), the left hand on his line. */
const COIL = {
  ...none, yaw: -0.3, hip: 0.08, spY: -0.14, hdY: 0.42, bY: -0.08, bZ: -0.02, pitch: 0.2, spX: 0.08, hdX: -0.14, flat: 0.1,
  rH: [-0.07, -0.36, -0.04], rP: [-0.35, 0.05, -1], lH: [0.0, -0.06, 0.4], lP: [0.8, -0.6, -0.1], rF: [-0.1, ANK + 0.36, 0.2], lF: [0.12, ANK + 0.12, -0.36], rK: [-0.1, 0.3, 1], lK: [0.1, -0.2, 1], rFy: -0.08, lFy: 0.12,
};
const DEEP = {
  ...COIL, yaw: -0.38, spY: -0.2, hdY: 0.54, bY: -0.13, bZ: -0.05, pitch: 0.32, spX: 0.12, hdX: -0.26, rH: [-0.07, -0.34, -0.08], lH: [-0.03, 0.0, 0.42],
  rF: [-0.1, ANK + 0.35, 0.16], lF: [0.12, ANK + 0.16, -0.42],
};
const lean = LIMBS.fly.pitch - 0.1;
/** On his way: level, the chest ahead of everything, the fist still at his ribs. */
const LONG = {
  ...flierLegs({ ...none, yaw: -0.2, hip: 0.06, spY: -0.18, hdY: 0.3, bY: -0.03, bZ: 0.06, pitch: lean, spX: -0.12, hdX: -lean + 0.24 }, [0.93, 0.985], [lean - 0.34, lean + 0.02]),
  rH: [-0.07, -0.33, -0.02], rP: [-0.4, 0, -0.95], lH: [0.0, 0.2, 0.36], lP: [0.8, -0.3, -0.5],
};
/** Behind the tower, before he draws himself up: he stands in the air, his head down at the hero. */
const WAIT = {
  ...none, yaw: -0.14, hip: 0, spY: -0.02, hdY: 0.12, bY: -0.02, bZ: 0, pitch: 0.08, spX: 0.02, hdX: 0.24, flat: 0.1,
  rH: [-0.14, -0.44, 0.02], rP: [-0.8, -0.2, -0.6], lH: [0.14, -0.43, 0.06], lP: [0.8, -0.2, -0.6], rF: [-0.1, ANK + 0.3, 0.1], lF: [0.12, ANK, -0.16], rK: [-0.1, 0.3, 1], lK: [0.1, 0, 1], rFy: -0.1, lFy: 0.1,
};
/** The blow itself: the fight's pose; his upper back takes some of what his neck had to bend to see ahead. */
const FIST = { ...FLY_B, spX: -0.14, hdX: FLY_B.hdX + 0.16, rH: [FLY_B.rH[0], FLY_B.rH[1], FLY_B.rH[2] + 0.055] };
/** Behind it, on the same line: the legs change over. */
const ON = {
  ...flierLegs({ ...none, yaw: 0.06, hip: -0.04, spY: 0.1, hdY: -0.06, bY: -0.05, bZ: 0, pitch: LIMBS.fly.pitch - 0.04, spX: -0.05, hdX: -LIMBS.fly.pitch + 0.3 }, [0.985, 0.94], [LIMBS.fly.pitch + 0.06, LIMBS.fly.pitch - 0.24]),
  rH: [0.0, 0.52, 0.2], rP: [-0.8, 0.2, -0.3], lH: [0.02, -0.5, -0.1], lP: [0.8, -0.5, -0.3],
};

/** The keys of a flying beat (drawnKeys.js each); null: not one. */
export function passKeys(b) {
  const D = b.def;
  if (D.halPass === 'back' && b.start > 0.1) return [[0.2, STOP], [0.42, UNDER], [0.68, AWAY], [0.92, PULL], [1, PULL]]; // (from lying flat)
  if (D.halPass === 'back' || D.halTower === 'out') return [[0.26, AWAY], [0.6, { ...AWAY, pitch: -0.4, lF: [0.12, ANK + 0.12, 0.42], rF: [-0.1, ANK + 0.24, 0.42] }], [0.9, PULL], [1, PULL]];
  const out = 1 + Math.min(1, (D.active ?? 0.12) / Math.max(0.05, b.F)); // (what comes next begins there)
  if (D.halPass === 'go') return [[0.3, COIL], [0.5, DEEP], [0.78, DEEP], [1, { ...FIST, e: 'i' }], [out, ON]];
  // (he stands at the contact: terrain.js)
  if (D.halTower === 'burst') return [[0.16, WAIT], [0.36, WAIT], [0.52, COIL], [0.68, DEEP], [0.8, DEEP], [1, { ...FIST, e: 'i' }], [1 + (out - 1) * 0.4, FIST], [out, STOP]];
  return null;
}

/** Between leaving and the blow, over the keys' pose `p`. */
export function flown(p, A) {
  const d = A.host, act = d?.mode === 'act' ? d.brain?.act : null;
  if (!act) return;
  for (const b of act.beats) {
    if (A.t < b.start || A.t >= b.impact) continue;
    const at = b.def.halPass === 'go' ? b._go?.leave : b.def.halTower === 'burst' ? b.impact - 0.36 : NaN, s = A.t - at;
    if (!(s > 0)) return;
    const f = Math.min(1, Math.max(0, (F.fist[0] - (b.impact - A.t)) / (F.fist[0] - F.fist[1])));
    if (f > 0) {
      const k = f * f * (1.6 - 0.6 * f), by = Math.sin(Math.PI * k);
      lay(p, LONG, FIST, k, 1);
      // (one hand goes out and the other home under his shoulders, not through them)
      p[P.rH + 2] += 0.17 * by;
      p[P.lH + 2] += 0.1 * by;
      p[P.lH] += 0.05 * by;
    } else lay(p, DEEP, LONG, smoothstep(0, F.up, s), smoothstep(0, 0.05, s));
    return;
  }
}

/** His root slows: he comes up over his legs as they bend, */
const STOP = {
  ...none, pitch: 0.98, spX: 0, spY: 0.06, yaw: 0.04, hip: 0, hdX: -0.78, hdY: 0, bZ: 0.05, bY: -0.04, flat: 0.05,
  rH: [-0.04, 0.38, 0.32], lH: [0.08, -0.36, 0.1], rF: [-0.12, 0.62, -0.66], lF: [0.13, 0.74, -0.76], rFy: -0.1, lFy: 0.1,
};
/** the knees drawn up, the feet under his seat on their way through, */
const UNDER = {
  ...none, pitch: 0.56, spX: 0.08, spY: 0.04, yaw: 0, hip: 0, hdX: -0.42, hdY: 0, bZ: 0.1, bY: -0.03, flat: 0.05,
  rH: [-0.07, 0.18, 0.4], rP: [-0.8, -0.4, -0.2], lH: [0.14, -0.24, 0.24], lP: [0.8, -0.5, -0.25], rF: [-0.12, 0.5, -0.26], lF: [0.12, 0.5, -0.5], rK: [-0.1, 0.1, 1], lK: [0.1, 0.05, 1], rFy: -0.1, lFy: 0.1,
};
/** [s after it stands, pose]: past him, he leans back against it with open arms, and hangs. */
const PULLED = [
  [0.09, STOP],
  [0.19, UNDER],
  [0.3, { pitch: 0.16, spX: 0.1, spY: 0.02, hdX: -0.1, bZ: 0.12, rH: [-0.12, -0.02, 0.4], rP: [-0.8, -0.5, -0.2], lH: [0.2, -0.1, 0.33], lP: [0.8, -0.5, -0.2], rF: [-0.11, 0.4, 0.14], lF: [0.12, 0.26, -0.16], rK: [-0.1, 0.4, 1], lK: [0.1, 0.2, 1] }],
  [0.42, { pitch: -0.22, spX: 0.05, spY: 0, hdX: 0.16, bZ: 0.08, bY: -0.02, rH: [-0.34, -0.12, 0.2], lH: [0.36, -0.15, 0.16], rF: [-0.11, 0.3, 0.42], lF: [0.12, 0.17, 0.24], flat: 0.1 }],
  [0.62, { pitch: 0.03, spX: -0.02, hdX: 0.02, bZ: 0, bY: 0, rH: [-0.2, -0.36, 0.08], lH: [0.2, -0.38, 0.06], rF: [-0.1, ANK + 0.3, 0.12], lF: [0.12, ANK + 0.04, -0.12], rK: [-0.1, 0.4, 1], lK: [0.1, 0, 1] }],
];
/** Out of the last pass: `T` s of recovery, `gone` s of the stop drawn before it begins. */
export const pullUp = (T, home, gone = 0) => [...PULLED.filter(([s]) => s - gone > 0.01).map(([s, p]) => [Math.min(0.97, (s - gone) / T), p]), [1, home]];
