import { contactOf } from '../duelist/drawnParts.js';
import { BEHIND } from './poses.js';
import { TUNING } from './tuning.js';
import { ANK, TAU, clamp, curve, flight, fly, gripAt, handAt, onto, strike, unwind } from './drawnFlight.js';
import { GUARDS_D, S0, S1, TALL, raised } from './drawnStand.js';

// XIN YI'S MOVES THAT ARE NOBODY ELSE'S, AS HE IS DRAWN (`?anatomy=poses`; ADR-boss-anatomy): the guns of phase 2, the spells and the
// air of phase 3, the hand that comes out from behind his back. drawnKeys.js has what is a blow of the ordinary kind.
//
// Each is a list of poses by the clock (s from the beat's contact; mostly written from the move's start, `t`). Where he fires or
// throws, his hands are where the fight has them: the shot leaves from there.

const Z = TUNING.scale;
const ss = (x) => { const u = clamp(x, 0, 1); return u * u * (3 - 2 * u); };

/** What each beat of a move leaves the next: { pose, air }. */
export const DONE = new WeakMap();
/** The share of the beat a moment `s` from its contact is at (realise.js asks a beat's first and last by it). */
export const uOf = (b, s) => (s <= 0 ? Math.max(0, 1 + s / Math.max(1e-3, b.W + b.H)) : 1 + s / Math.max(1e-3, b.F ?? 0.24));

/** A list of poses by the clock of beat `b` (s from its contact) to its keys; `o`: fly's, `unwind`: whole turns taken off at its end.
 *  What the last of them holds is where the next blow begins. */
export function own(I, b, list, o = {}) {
  const from = o.from ?? I.G, pose = {}, last = list.reduce((a, x) => (x[0] >= a[0] ? x : a));
  let keys = fly(list, { from, ...o });
  if (o.unwind) keys = unwind(keys, last[0], o.unwind);
  for (const [, p] of keys) for (const [f, v] of Object.entries(p)) if (f !== 'e' && f !== 's' && f !== 'up') pose[f] = v;
  for (const f of ['R', 'L']) if (Array.isArray(last[1][f])) pose[f] = last[1][f];
  DONE.set(b, { pose, air: 0 });
  return keys.map(([s, p]) => [uOf(b, s), p]);
}
/** The pose the beat before `b` left him in. */
export const since = (I, b, beats) => ({ ...I.G, ...(DONE.get(beats[beats.indexOf(b) - 1])?.pose ?? {}) });

// ================================================================ the guns
/** Pose `k` with his guns where the fight has them in its own key `at`; `reach`: he stands an arm of that length behind them. */
export function aimed(k, at, { both = true, up = TALL, reach = 0 } = {}) {
  const R = raised(handAt(at, -1), up), P = { rP: [-0.7, -0.75, -0.2], ...(both ? { lP: [0.7, -0.75, -0.2] } : {}) };
  const o = reach ? strike({ ...k, ...P }, -1, R, reach) : { ...k, ...P, rH: gripAt(k, -1, R) };
  return both ? { ...o, lH: gripAt(o, 1, raised(handAt(at, 1), up)) } : o;
}
/** Drawn in at the ribs, the elbows behind him, the muzzles ahead. */
const RIBS = { rH: [-0.03, -0.23, 0.08], rP: [-0.35, -0.3, -1], lH: [0.03, -0.23, 0.08], lP: [0.35, -0.3, -1] };
const HIPS = { rH: [-0.06, -0.34, 0.12], rP: [-0.35, -0.3, -1], lH: [0.06, -0.34, 0.12], lP: [0.35, -0.3, -1] };
/** An arm a little back from where it aims (`d` m), the elbow lower. */
const eased = (k, d = 0.05) => ({ rH: [k.rH[0], k.rH[1] - d * 0.7, k.rH[2] - d], lH: [k.lH[0], k.lH[1] - d * 0.7, k.lH[2] - d] });
/** A heavy shot: the hands thrown back and up, the shoulders after them, then down again on to the line. */
const jolt = (k, both = true) => ({ ...k, spX: (k.spX ?? 0) - 0.09, pitch: (k.pitch ?? 0) - 0.04, bZ: (k.bZ ?? 0) - 0.03, bY: (k.bY ?? 0) - 0.02, rH: [k.rH[0], k.rH[1] + 0.07, k.rH[2] - 0.11], ...(both ? { lH: [k.lH[0], k.lH[1] + 0.07, k.lH[2] - 0.11] } : {}) });
/** Both guns from the ribs on to the hero, and the shot: from `set` s (at the ribs already), standing in `S`. */
function bothGuns(at, set, S, o = {}) {
  const K = aimed({ yaw: -0.02, hip: 0, spY: 0, hipX: 0, roll: 0, spZ: 0, pitch: 0.08, spX: 0.02, bY: -0.07, bX: 0, ...S, ...o }, at, { reach: 0.5 }), J = jolt(K);
  return [
    [set, { yaw: -0.04, hip: 0, spY: 0, hipX: 0, roll: 0, spZ: 0, pitch: 0.02, spX: -0.04, bY: -0.13, bX: 0, bZ: K.bZ - 0.07, ...RIBS, ...S }],
    [-0.135, { ...RIBS, pitch: 0.03, spX: -0.03, bY: -0.135, bZ: K.bZ - 0.06, ...S }],
    [-0.045, { e: 'i', ...K }],
    [0, { e: 'l', ...K }],
    [0.045, { e: 'o', ...J }],
    [0.17, { ...K, ...eased(K, 0.03), bZ: K.bZ - 0.015 }],
  ];
}

export const MOVES_D = {
  /** Iron Rain: the guns come up from his sides to his ribs and out on the hero, the right one first, and stay there: what runs under
   *  them is his run (strides.js). Between two bursts the elbows give and the breath goes out of him. */
  ironRain: [
    (I, old, b) => {
      const t = (x) => x - (b.W + b.H), S = { rF: [-0.2, -0.15], lF: [0.2, 0.17], rFy: -0.4, lFy: 0.2, rK: [-0.2, 0, 1], lK: [0.22, 0, 1], flat: 0.95 };
      const K = aimed({ yaw: -0.04, hip: 0, spY: 0, roll: 0, pitch: 0.08, spX: 0.03, bY: -0.075, bX: 0, ...S }, contactOf(old)[1], { reach: 0.5 }), rest = { ...eased(K), spX: 0.07, spY: 0.03 };
      return own(I, b, [
        [t(0.11), { yaw: -0.12, pitch: 0.1, spX: 0.06, roll: 0, spZ: 0, bY: -0.09, bZ: 0.03, ...HIPS, ...S }],
        [t(0.26), { yaw: -0.02, pitch: 0.03, spX: -0.03, spY: 0.08, bY: -0.1, bZ: K.bZ - 0.05, ...RIBS, ...S }],
        [t(0.4), { ...K, spY: 0.06, bY: -0.08, lH: [0.03, -0.16, 0.24] }],
        [t(0.46), { e: 'l', ...K }],
        [t(0.76), { ...K }], [t(0.94), { ...K, ...rest }], [t(1.12), { ...K }],
        [t(1.43), { ...K }], [t(1.62), { ...K, ...rest }], [t(1.8), { ...K }],
        [t(2.4), { ...K }],
      ], { turns: 0 });
    },
    (I, old, b, beats) => own(I, b, bothGuns(contactOf(old)[1], -0.3, S0), { from: since(I, b, beats), turns: 0 }),
  ],

  /** Two Thunders: a step into the first, the right gun out behind it; the rear foot comes up, he squares to the hero and the second is
   *  both of them. */
  twoThunders: [
    (I, old, b) => {
      const t = (x) => x - (b.W + b.H), at = contactOf(old)[1], low = { lH: [0.06, -0.36, 0.1], lP: [0.4, -0.3, -0.9] };
      const K = { ...aimed({ yaw: 0.16, hip: 0.1, spY: 0.26, roll: 0, pitch: 0.09, spX: 0.02, bY: -0.12, bX: 0.02, ...S1 }, at, { both: false, reach: 0.505 }), ...low }, J = jolt(K, false);
      return own(I, b, [
        [t(0.13), { yaw: -0.24, hip: -0.06, spY: -0.1, pitch: 0.08, spX: 0.04, roll: 0, spZ: 0, bY: -0.09, bX: -0.02, bZ: 0.0, ...HIPS, rF: [-0.18, -0.2], rFy: -0.5, lF: [0.18, 0.12], rK: [-0.22, 0, 1], flat: 0.95 }],
        [t(0.3), { yaw: -0.3, hip: -0.1, spY: -0.24, pitch: 0.02, spX: 0, bY: -0.08, bX: -0.03, bZ: -0.03, ...RIBS, ...low, rF: [-0.18, -0.36], lF: [0.17, ANK + 0.05, 0.26] }],
        [t(0.43), { yaw: -0.14, hip: -0.04, spY: -0.2, pitch: 0.05, bY: -0.11, bZ: K.bZ - 0.05, ...RIBS, ...low, ...S1 }],
        [t(0.54), { e: 'i', ...K, bZ: K.bZ - 0.01 }],
        [0, { e: 'l', ...K }],
        [0.045, { e: 'o', ...J }],
        [0.17, { ...K, rH: eased({ ...K, lH: [0, 0, 0] }, 0.04).rH, spX: 0.02 }],
      ], { turns: 0 });
    },
    (I, old, b, beats) => {
      const S = { rF: [-0.19, -0.02], rFy: -0.3, rK: [-0.2, 0, 1], lF: [0.17, 0.44], lFy: 0.08, lK: [0.18, 0, 1], flat: 0.95 };
      return own(I, b, bothGuns(contactOf(old)[1], -0.2, S, { bY: -0.05 }), { from: since(I, b, beats), turns: 0 });
    },
  ],

  /** Turning Wheel: over on his left fist, the right gun on the hero all the way round; the right foot is over first, then the left, and
   *  he fires as his knees give under him. */
  turningWheel: [(I, old, b) => {
    const W = b.W + b.H, t = (x) => x - W, root = (T) => 2.4 * ss((T / W - 0.25) / 0.75), X = (T, x) => (x - root(T)) / Z, at = contactOf(old)[1];
    // (where his waist is on the way, m to his left of the start and over the floor in the model's measure; the fist on the floor)
    const way = curve([[0, [0]], [0.1, [-0.02]], [0.18, [0.22]], [0.3, [0.76]], [0.36, [1.08]], [0.41, [1.34]], [0.5, [1.71]], [0.56, [1.92]], [0.62, [2.13]], [0.672, [2.3]], [0.8, [2.42]], [0.95, [2.4]]]);
    const high = curve([[0, [1.01]], [0.1, [0.95]], [0.18, [0.92]], [0.3, [0.87]], [0.36, [0.96]], [0.41, [0.97]], [0.46, [0.93]], [0.53, [0.84]], [0.62, [0.75]], [0.7, [0.71]], [0.85, [0.88]]]);
    const body = (T, roll, o = {}) => ({ yaw: -0.02, hip: 0, hipX: 0, spY: 0, spX: 0, spZ: 0, pitch: 0.04, roll, bX: X(T, way(T)[0]), bY: high(T)[0] - 1.04, bZ: 0, ...o });
    // (the fist is on the floor under his shoulder, and off it again before he has gone over it: his head goes by there)
    const gun = { rH: [0.02, -0.03, 0.5], rP: [-0.8, -0.5, 0] }, fist = (k, T) => ({ ...k, ...gun, lH: gripAt(k, 1, [X(T, 1.0), 0.1, 0.05]), lP: [0.7, 0.1, -0.6] });
    // (off the floor that arm goes with his chest, which is seen a little before its time and the arm after its own (TRUNK.lead): it is bent
    //  for the chest it will be seen on)
    const roll = curve([[0.15, [-0.3]], [0.23, [-0.95]], [0.31, [-1.75]], [0.36, [-2.45]], [0.41, [-3.2]], [0.47, [-4.15]]]);
    const seen = (T, at) => gripAt(body(T + 0.083, roll(T + 0.083)[0]), 1, [X(T + 0.045, at[0]), at[1], at[2]]);
    const L0 = (T, x = 0.56, y = ANK) => ({ lF: [X(T, x), y, 0.06], lFy: 0.45, lK: [0.6, 0, 0.8] }), R1 = (T) => ({ rF: [X(T, 2.12), ANK, -0.06], rFy: -0.45, rK: [-0.6, 0, 0.8] }), L1 = (T) => ({ lF: [X(T, 2.74), ANK, 0.1], lFy: 0.45, lK: [0.6, 0, 0.8] });
    const hit = (T, o = {}) => aimed({ ...body(T, 0.04, { pitch: 0.26, spX: 0.12, bZ: -0.04, ...o }), ...R1(T), ...L1(T), flat: 0.9 }, at, { up: 0.02 });
    const H = hit(W);
    return own(I, b, [
      [t(0.07), { ...body(0.07, 0.1), rH: [-0.02, -0.12, 0.3], rP: [-0.7, -0.6, -0.4], lH: [0.24, 0.1, 0.16], lP: [0.7, -0.5, -0.4], rF: [-0.19, -0.1], rFy: -0.35, lF: [0.24, ANK + 0.04, 0.08], flat: 0.8 }],
      [t(0.15), { ...body(0.15, -0.3, { spZ: -0.08 }), ...gun, lH: [0.34, 0.26, 0.1], lP: [0.8, -0.2, -0.5], rF: [-0.19, ANK + 0.02, -0.1], ...L0(0.15), flat: 0.7 }],
      [t(0.2), { lH: seen(0.2, [0.96, 0.38, 0.1]), lP: [0.8, 0, -0.55], R: [-0.02, 0.36, 0.34], ...L0(0.2) }],
      [t(0.222), { lH: seen(0.222, [0.97, 0.17, 0.06]), lP: [0.8, 0, -0.55], R: [-0.04, 0.56, 0.31], ...L0(0.222) }],
      [t(0.23), { ...fist(body(0.23, -0.95, { spZ: -0.14 }), 0.23), R: [-0.05, 0.62, 0.3], ...L0(0.23), flat: 0.6 }],
      [t(0.27), { lH: fist(body(0.27, roll(0.27)[0], { spZ: -0.1 }), 0.27).lH, lP: [0.8, 0.1, -0.5], R: [-0.05, 0.74, 0.22], ...L0(0.27, 0.56, ANK + 0.02) }],
      [t(0.29), { lH: seen(0.29, [0.96, 0.11, 0.18]), lP: [0.9, -0.1, -0.35], R: [-0.05, 0.8, 0.18], L: 'on' }],
      // (the second leg goes after the first one as soon as the fist has him: left down till he was over it, it went up in two frames)
      [t(0.31), { ...body(0.31, -1.75, { spZ: -0.06 }), ...gun, R: [-0.05, 0.85, 0.15], L: [0.08, 1.0, 0.42], flat: 0.35 }],
      [t(0.36), { ...body(0.36, -2.45), ...gun, lH: [0.1, 0.02, 0.32], lP: [0.9, -0.3, -0.2], R: [0, 0.8, 0.12], L: [0.12, 0.88, 0.42], flat: 0.25 }],
      [t(0.41), { ...body(0.41, -3.2), ...gun, lH: [0.1, 0.02, 0.3], lP: [0.9, -0.3, -0.2], R: [0.05, 0.75, 0.12], L: [0.1, 0.88, 0.3], flat: 0.25 }],
      [t(0.47), { ...body(0.47, -4.15), ...gun, lH: [0.34, 0.24, 0.1], lP: [0.8, -0.1, -0.5], R: [0.1, 0.55, 0.2], L: [0.05, 0.85, 0.2], flat: 0.35 }],
      [t(0.535), { ...body(0.535, -5.05, { spZ: 0.1 }), ...gun, lH: [0.4, 0.02, 0.16], lP: [0.7, -0.4, -0.5], ...R1(0.535), L: [0.05, 0.8, 0.25], flat: 0.8 }],
      [t(0.61), { ...body(0.61, -5.85, { pitch: 0.18, spX: 0.06, spZ: 0.08 }), rH: H.rH, rP: H.rP, lH: [0.12, -0.2, 0.36], lP: [0.7, -0.5, -0.4], ...R1(0.61), ...L1(0.61), flat: 0.9 }],
      [0, { e: 'l', ...H, roll: H.roll - TAU }],
      [0.045, { ...jolt(H), roll: H.roll - TAU, ...R1(0.717), ...L1(0.717) }],
      [0.12, { ...hit(0.79), roll: 0.03 - TAU, bY: -0.33 }],
    ], { flights: (s) => (s > t(0.17) && s < t(0.6) ? 0.045 : 0), turns: 0, unwind: { roll: 1 } });
  }],

  /** The reload: both guns flicked away from the elbow, his hands under the coat behind his hips, his eyes down after them; two more
   *  come out, and his eyes go back to the hero with them. */
  reload: [(I, old, b) => {
    const t = (x) => x - (b.W + b.H), feet = { rF: [-0.18, -0.1], lF: [0.18, 0.12], rFy: -0.4, lFy: 0.15, rK: [-0.2, 0, 1], lK: [0.22, 0, 1], flat: 0.95 };
    return own(I, b, [
      [t(0.045), { yaw: -0.08, hip: 0, spY: 0, pitch: 0.04, spX: -0.02, roll: 0, spZ: 0, bY: -0.05, bX: 0, bZ: 0, rH: [-0.24, -0.17, 0.26], rP: [-0.3, -0.6, -0.8], lH: [0.24, -0.17, 0.26], lP: [0.3, -0.6, -0.8], hdX: 0.02, hdY: 0.1, ...feet }],
      [t(0.12), { yaw: -0.04, pitch: 0.05, spX: 0.02, bY: -0.06, bX: 0.02, rH: [-0.36, -0.26, 0.13], rP: [-0.2, -0.6, -0.8], lH: [0.36, -0.26, 0.13], lP: [0.2, -0.6, -0.8], hdX: 0.12, hdY: 0.16, ...feet }],
      [t(0.24), { yaw: 0.04, pitch: 0.12, spX: 0.1, spZ: 0.03, bY: -0.075, bX: 0.045, bZ: 0.01, rH: [-0.14, -0.42, -0.14], rP: [-0.7, 0.0, -0.7], lH: [0.14, -0.42, -0.14], lP: [0.7, 0.0, -0.7], hdX: 0.34, hdY: 0.3, ...feet }],
      [t(0.33), { yaw: 0.05, pitch: 0.12, spX: 0.1, spZ: 0.03, bY: -0.08, bX: 0.045, rH: [-0.13, -0.43, -0.13], rP: [-0.7, 0.0, -0.7], lH: [0.13, -0.43, -0.13], lP: [0.7, 0.0, -0.7], hdX: 0.3, hdY: 0.24 }],
      [t(0.44), { yaw: -0.04, pitch: 0.05, spX: 0.0, spZ: 0, bY: -0.07, bX: 0.0, rH: [-0.13, -0.42, 0.08], rP: [-0.4, -0.2, -0.9], lH: [0.13, -0.42, 0.06], lP: [0.4, -0.2, -0.9], hdX: 0.05, hdY: 0.06 }],
      [t(0.56), { yaw: -0.12, pitch: 0.02, spX: -0.02, bY: -0.05, bX: -0.01, rH: [-0.02, -0.26, 0.34], rP: [-0.4, -0.7, -0.6], lH: [0.03, -0.32, 0.26], lP: [0.4, -0.7, -0.6], hdX: 0, hdY: 0.1 }],
      [0.05, { yaw: I.G.yaw, pitch: 0.02, spX: 0, bY: -0.045, rH: [-0.04, -0.3, 0.32], rP: [-0.4, -0.6, -0.7], lH: [0.05, -0.36, 0.24], lP: [0.4, -0.6, -0.7], hdX: I.G.hdX ?? 0, hdY: I.G.hdY }],
    ], { turns: null });
  }],

  /** Iron in the Air: off his feet sideways, laid out on his right side, both guns on the hero. Going to his right he dives, head first,
   *  the upper knee drawn in, and brings his feet under him; going to his left they go ahead of him. The foot on that side is down
   *  first; he slides out over it and comes up into the shot of both. */
  ironLeap: [(I, old, b) => (SIDED.set(b, { I, old }), leap(I, old, b, 1)), (I, old, b, beats) => (SIDED.set(b, { I, old }), slide(I, old, b, beats, 1))],

  /** The Second Hand: a back flip. He drops, throws himself up and back off both feet, draws in and goes once round; the hand that was
   *  behind his back comes out as he opens, and is there before him when he lands, the rear foot first. He shakes the wrist loose once
   *  and stands with both hands up. */
  secondHand: [(I, old, b) => {
    const t = (x) => x - (b.W + b.H), r = { rP: [-0.6, -0.8, -0.1] }, G = GUARDS_D[3], F = [flight(t(0.12), t(0.425), 1.3)];
    const up = onto({ yaw: 0, hip: 0, hipX: -0.06, pitch: -0.3, roll: 0 }, -1, [-0.18, -0.18], 0.825, 0, 0.06);
    const held = { rH: [-0.06, -0.3, 0.27], rP: [-0.8, -0.5, -0.2], lH: [0.06, -0.3, 0.27], lP: [0.8, -0.5, -0.2] };
    // (`bZ` in the air: his middle travels at one pace from the push to the landing. His root starts slowly, and he went with it: thrown
    // back a foot by the push, he stopped in mid-air and set off again)
    const over = own(I, b, [
      [t(0.07), { yaw: -0.06, hip: 0, hipX: 0, roll: 0, pitch: 0.36, spX: 0.12, bX: 0, bY: -0.25, bZ: -0.06, rH: [-0.2, -0.4, -0.14], rP: [-0.6, -0.2, -0.8], ...BEHIND, rF: [-0.18, -0.18], lF: [0.19, 0.22], rFy: -0.35, lFy: 0.12, rK: [-0.2, 0, 1], lK: [0.2, 0, 1], hdX: -0.25, hdY: 0.05, flat: 0.95 }],
      [t(0.12), { e: 'i', ...up, bX: 0, bY: up.bY + 0.08, spX: -0.14, rH: [-0.16, 0.34, 0.2], rP: [-0.9, -0.1, 0], lH: [0.2, -0.34, -0.12], lP: [0.8, -0.1, -0.6], rF: [-0.18, ANK + 0.08, -0.17], lF: [0.18, ANK + 0.24, 0.16], hdX: -0.35, hdY: 0, flat: 0.4 }],
      [t(0.175), { pitch: -1.15, spX: -0.12, hipX: 0, bY: 0, bZ: -0.19, rH: [-0.16, 0.3, 0.26], rP: [-0.9, -0.1, 0], lH: [0.34, 0.0, 0.14], lP: [0.8, -0.3, -0.5], R: [0.7, 0.05, 0.95], L: [0.95, 0.06, 1.3], hdX: -0.4, flat: 0.3 }],
      [t(0.235), { pitch: -2.65, spX: 0.26, bZ: 0.05, ...held, R: [1.75, 0.08, 2.0], L: [1.85, 0.08, 2.1], hdX: 0.05, flat: 0.3 }],
      [t(0.3), { pitch: -4.2, spX: 0.28, bZ: 0.2, ...held, R: [1.75, 0.08, 1.95], L: [1.85, 0.08, 2.1], hdX: 0.1, flat: 0.35 }],
      [t(0.36), { pitch: -5.3, spX: 0.16, bZ: 0.18, rH: [-0.24, -0.2, 0.26], rP: [-0.8, -0.5, -0.3], lH: [0.3, -0.12, 0.26], lP: [0.8, -0.5, -0.3], R: [0.95, 0.08, 1.15], L: [1.25, 0.08, 1.45], hdX: -0.1, flat: 0.5 }],
      [t(0.425), { pitch: 0.3 - TAU, spX: 0.1, bX: 0, bY: -0.05, bZ: 0.01, rH: [-0.22, -0.14, 0.26], rP: [-0.7, -0.6, -0.4], lH: [0.3, 0.02, 0.28], lP: [0.7, -0.6, -0.4], rF: [-0.17, -0.24], rFy: -0.4, rK: [-0.2, 0, 1], L: [0.62, 0.08, 0.95], hdX: -0.2, flat: 0.8 }],
      [t(0.485), { yaw: 0.02, pitch: 0.22 - TAU, spX: 0.08, bY: -0.2, bZ: -0.07, rH: [-0.08, -0.14, 0.28], ...r, lH: [0.24, 0.06, 0.36], lP: [0.7, -0.7, -0.2], rF: [-0.17, -0.24], lF: [0.17, 0.2], lFy: 0.15, lK: [0.22, 0, 1], hdX: -0.15, hdY: 0.05, flat: 0.95 }],
    ], { flights: F, turns: null, unwind: { pitch: 1 } });
    return [...over, ...own(I, b, [
      [t(0.51), { yaw: 0.0, pitch: 0.2, spX: 0.07, bY: -0.2, bZ: -0.02, rH: [-0.05, -0.13, 0.27], ...r, lH: [0.22, 0.08, 0.37], lP: [0.7, -0.7, -0.15], rF: [-0.17, -0.24], rFy: -0.4, rK: [-0.2, 0, 1], lF: [0.17, 0.2], lFy: 0.15, lK: [0.22, 0, 1], flat: 0.95 }],
      [t(0.62), { yaw: -0.14, pitch: 0.06, spX: 0.02, bY: -0.09, bZ: 0, rH: [0.05, -0.07, 0.21], ...r, lH: [0.13, 0.14, 0.35], lP: [0.8, -0.5, 0.1] }],
      [t(0.7), { yaw: -0.16, pitch: 0.03, spX: 0, bY: -0.07, rH: [0.08, -0.04, 0.18], ...r, lH: [0.08, -0.02, 0.38], lP: [0.7, -0.8, 0] }],
      [t(0.78), { yaw: -0.18, bY: -0.065, lH: [0.12, 0.12, 0.35], lP: [0.8, -0.5, 0.1] }],
      [t(0.9), { yaw: G.yaw, pitch: 0.02, bY: G.bY, rH: G.rH, rP: G.rP, lH: G.lH, lP: G.lP }],
      [t(1.03), { yaw: G.yaw, pitch: 0.02, bY: G.bY, rH: G.rH, rP: G.rP, lH: G.lH, lP: G.lP }],
    ], { turns: 0 })];
  }],
};

/** (iron.js: he goes round the hero at 6.5 m/s from the first slug's landing on, to his right for `side` 1. As he is drawn he sets off
 *  with the leap and slides out after it.) */
const LEAP = { off: 0.26, land: 0.85, rest: 0.875 }; // (s from the move's start: off his feet, down, his root at rest)
const drift = curve([[0, [0]], [0.26, [0]], [0.45, [0.13]], [0.595, [0.28]], [0.66, [0.2]], [0.75, [-0.02]], [0.875, [-0.24]], [0.95, [-0.1]], [1.06, [0]], [2, [0]]]);
function leap(I, old, b, side) {
  const t = (x) => x - (b.W + b.H), at = contactOf(old)[1], F = [flight(t(LEAP.off), t(LEAP.land), 0.95)], x = (T) => (-side * drift(T)[0]) / Z;
  const body = (T, roll, o = {}) => ({ yaw: -0.02, hip: 0, hipX: 0, spY: 0, spX: 0, spZ: 0, pitch: 0.02, roll, bX: x(T), bY: 0, bZ: 0, ...o });
  const guns = (k) => aimed(k, at, { up: 0 }), out = { rH: [0.08, 0.04, 0.42], rP: [-0.7, -0.6, -0.3], lH: [-0.06, 0.04, 0.42], lP: [0.7, -0.6, -0.3] };
  const right = side > 0, S = { rF: [-0.2, -0.1], lF: [0.2, 0.1], rFy: -0.35, lFy: 0.25, rK: [-0.25, 0, 1], lK: [0.25, 0, 1], flat: 0.9 };
  const push = right ? { ...onto(body(LEAP.off, 0.62, { spZ: 0.1 }), 1, [0.2, 0.05], 0.84, -0.36, 0), lF: [0.2, ANK + 0.05, 0.05], R: [0.7, 0.35, 1.3] }
    : { ...onto(body(LEAP.off, 0.2, { spZ: 0.2 }), -1, [-0.2, -0.05], 0.84, 0.3, 0), rF: [-0.2, ANK + 0.05, -0.05], L: [0.55, 0.55, 0.6] };
  return own(I, b, [
    [t(0.06), { yaw: -0.1, hip: 0, spY: 0, roll: 0, pitch: 0.12, spX: 0.04, bY: -0.12, bX: side * 0.03, bZ: 0.02, ...HIPS, ...S }],
    [t(0.15), { yaw: -0.02, roll: right ? 0.1 : 0.02, spZ: 0, pitch: 0.2, spX: 0.08, bY: -0.27, bX: -side * 0.02, bZ: -0.02, ...RIBS, ...S }],
    [t(LEAP.off), { e: 'i', ...push, ...out, flat: 0.45 }],
    [t(0.4), { ...guns(body(0.4, right ? 1.12 : 0.95, { spZ: 0.1 })), R: right ? [-0.05, 0.05, 0.25] : [0.75, 0.1, 1.5], L: right ? [1.0, 0.3, 1.7] : [0.12, 0.3, 0.2], flat: 0.25 }],
    [0, { ...guns(body(0.595, 1.22, { spZ: 0.06 })), R: right ? [-0.1, 0.02, 0.2] : [0.95, 0.12, 1.75], L: right ? [1.15, 0.28, 1.9] : [0.05, 0.22, 0.12], flat: 0.2 }],
    [t(0.68), { ...guns(body(0.68, 1.05, { spZ: 0.04 })), R: right ? [0.3, 0.3, 0.8] : [0.95, 0.12, 1.75], L: right ? [1.0, 0.28, 1.7] : [0.1, 0.25, 0.15], flat: 0.25 }],
    [t(0.765), { ...body(0.765, right ? 0.6 : 0.78, { pitch: 0.08 }), ...out, R: right ? [0.4, 0.75, 0.6] : [0.9, 0.12, 1.6], L: right ? [0.85, 0.2, 1.5] : [0.14, 0.12, 0.2], flat: 0.5 }],
    [t(0.83), { ...body(0.83, right ? 0.26 : 0.5, { pitch: 0.12, spX: 0.04, bY: -0.06 }), ...out, R: right ? [0.16, 0.8, 0.14] : [0.8, 0.1, 1.5], L: right ? [0.8, 0.18, 1.55] : [0.16, 0.02, 0.18], flat: 0.8 }],
  ], { flights: F, turns: 0 });
}
function slide(I, old, b, beats, side) {
  const t = (x) => x - b.impact, right = side > 0, ahead = (T) => 0.3 + (6.5 * Math.max(0, LEAP.rest - T)) / Z;
  const lead = (T) => (right ? { rF: [-ahead(T), 0.02], rFy: -0.7, rK: [-0.6, 0, 0.8] } : { lF: [ahead(T), 0.02], lFy: 0.7, lK: [0.6, 0, 0.8] });
  const rear = right ? { lF: [0.2, 0.08], lFy: 0.3, lK: [0.3, 0, 1] } : { rF: [-0.2, -0.08], rFy: -0.3, rK: [-0.3, 0, 1] }, x = (T) => (-side * drift(T)[0]) / Z, up = right ? 1 : -1;
  const S = { rF: [-0.2, -0.14], lF: [0.2, 0.2], rFy: -0.45, lFy: 0.1, rK: [-0.25, 0, 1], lK: [0.2, 0, 1], flat: 0.95 };
  return own(I, b, [
    [t(LEAP.land), { yaw: -0.02, roll: right ? 0.18 : 0.42, spZ: 0, pitch: 0.14, spX: 0.05, bX: x(LEAP.land), bY: -0.12, bZ: 0, rH: [0.02, -0.06, 0.36], rP: [-0.7, -0.6, -0.4], lH: [-0.02, -0.06, 0.36], lP: [0.7, -0.6, -0.4], ...lead(LEAP.land), ...(right ? { L: [0.88, 0.18, 1.72] } : { R: [0.86, 0.15, 1.6] }), flat: 0.9 }],
    [t(LEAP.rest + 0.005), { ...lead(1), ...(right ? { L: [0.95, 0.15, 1.8] } : { R: [0.95, 0.15, 1.75] }) }],
    [t(0.98), { roll: right ? -0.06 : 0.2, pitch: 0.2, spX: 0.08, bX: x(0.98) - side * 0.02, bY: -0.3, bZ: -0.03, ...RIBS, ...lead(1), ...rear, flat: 0.95 }],
    [t(1.06), { roll: right ? -0.08 : 0.1, spZ: up * 0.03, pitch: 0.18, spX: 0.06, bX: -side * 0.03, bY: -0.31, bZ: -0.05, ...RIBS, ...lead(1), ...rear }],
    ...bothGuns(contactOf(old)[1], -0.17, S),
  ], { from: since(I, b, beats), turns: 0 });
}
/** ... to the side he will go round the hero on, which is known as the move begins (wokenOne.js; iron.js side). */
export function leapTo(A, side) {
  if (!A.clip.drawn || side > 0) return;
  relaid(A, A.beats.map((b, i) => { const { I, old } = SIDED.get(b); return [I, b, i ? slide(I, old, b, A.beats, side) : leap(I, old, b, side)]; }));
}
const SIDED = new WeakMap();

/** The clip he is drawn with, all its beats laid anew: `list`: [[I, beat, keys], ...]. */
export function relaid(A, list) {
  const was = A.clip.drawn, D = list[0][0].D, all = [];
  for (const [, b, keys] of list) all.push(...D.completeBeat(keys.map(([, { s, ...k }]) => ({ t: b.impact + s, ...k })).sort((x, y) => x.t - y.t)));
  const c = D.compileClip(all, A.end), up = all.filter((k) => Number.isFinite(k.up));
  c.up = up.map((k) => [k.t, k.up]);
  A.clip.drawn = Object.assign(c, { name: was.name, steps: was.steps });
}
