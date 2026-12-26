import { DIM } from '../../player/heroDims.js';
import { contactOf } from '../duelist/drawnParts.js';
import { BEHIND } from './poses.js';
import { TUNING } from './tuning.js';
import { clamp, ANK, TAU, carry, curve, elbowAt, flight, flip, fly, gripAt, handAt, heightAt, hipAt, kneeAt, kneeOf, onChest, onto, seat, stand, strike, unwind } from './drawnFlight.js';
import { ARMS, FREE, GUARDS_D, HOLD, LAND, S0, S1, SETS_D, TALL, feetOf, full, near, raised } from './drawnStand.js';
import { DONE, MOVES_D, relaid, uOf } from './drawnMoves.js';
import { SOURCE_D } from './drawnSource.js';
import { CLIPS_D, FALL_D } from './drawnFall.js';

// XIN YI AS HE IS DRAWN (`?anatomy=poses`; duelist/twin.js, ADR-boss-anatomy): his own keys for the eye. The fight is read off
// moves.js; what stands here plays on the same clock, and the hand, the knee or the foot that strikes is where it was at every
// contact.
//
// Each blow of moves.js has a builder here that goes by the clock (`s` from its contact, twin.js): it is given the pose the blow
// before it left him in, where the fight has the blow land and how long he has to either side, and works out the rest: a kick
// stretches the leg to that place and puts his hips where such a leg ends, a fist brings his shoulder to an arm's length of it. So
// one turning kick serves every string it is in, and what a string leaves of one blow is where the next begins.
//
// All of them are written for his right side; a left one is the same turned over (drawnFlight.js flip).

const Z = TUNING.scale;
const DROP = 0.205; // s from a kick off the wall (.55 m up) until he stands
const KICK = 0.08; // s: a kick stays on what it has struck, its leg out
// (… one in the air no longer than leaves the leg time to come in, and he opens for the floor `land` s after the contact. The leg that
// struck has all the way down to fold: held longer and folded by then, it was gone in two frames)
const stays = (land) => Math.min(KICK, 0.34 * land), opens = (land) => land - Math.min(0.04, 0.22 * land);
// (… and with another blow behind it)
const folds = (c) => (c.next ? Math.min(KICK, c.T(0.06)) : KICK);
// (… his hips no higher in his own space than they were with the blow: rising there while he fell, they hung for a picture and then dropped)
const sinks = (C) => Math.min(0, C.bY) * 0.9 - 0.005;
const OUT = 0.02; // s before the contact that a kick's leg is out (the clip is shown a frame or two back where a blow lands)
const GAP = 0.015; // s between the last key of a blow and the first of the next one (a turn is taken off there: drawnFlight.js unwind)

// ---------------------------------------------------------------- where the fight has the blow
const LEG = DIM.thigh + DIM.shin;
const along = (keys, u) => curve(keys.map(([t, v]) => [t, [v], 'l']))(u)[0];
const liftOf = (d) => (d.lift ? along(d.lift, 1) / Z : 0);
/** The foot of a kick at its contact as the fight's body has it: model space over the floor (its lift in it). */
function footOf(k, b, side) {
  const F = full(side < 0 ? k.rF : k.lF), H = hipAt(k, side), v = F.map((x, i) => x - H[i]), l = Math.hypot(...v), m = Math.min(l, LEG * 0.997) / l;
  return raised([H[0] + v[0] * m, H[1] + v[1] * m, H[2] + v[2] * m], liftOf(b.def));
}

// ================================================================ his hands
// (from both feet: drawn back on the rear leg, through it on to the front one; the hips no further round than the stance lets them,
//  the rest is the chest's)
const HAND = {
  cross: {
    coil: { yaw: -0.32, hip: -0.12, spY: -0.26, pitch: 0.03, spX: 0.02, bY: -0.07, bX: -0.03, bZ: -0.05, rH: [0.0, -0.13, 0.12], rP: [-0.5, -0.5, -0.7] },
    hit: { yaw: 0.2, hip: 0.12, spY: 0.3, pitch: 0.1, spX: 0.03, bY: -0.13, bX: 0.03, rP: [-0.75, -0.6, -0.2] }, reach: 0.52, S: S1,
    after: { yaw: 0.12, hip: 0.08, spY: 0.16, pitch: 0.06, spX: 0.0, bY: -0.05, rH: [-0.06, -0.08, 0.38], rP: [-0.7, -0.7, -0.2] },
  },
  hook: {
    coil: { yaw: -0.28, hip: -0.12, spY: -0.32, pitch: 0.04, spX: 0.02, bY: -0.08, bX: -0.03, bZ: -0.02, rH: [-0.2, -0.13, 0.16], rP: [-0.8, -0.5, -0.4] },
    mid: { rH: [-0.26, -0.05, 0.3], rP: [-0.9, -0.3, 0.0] },
    hit: { yaw: 0.3, hip: 0.1, spY: 0.48, pitch: 0.08, spX: 0.03, bY: -0.13, bX: 0.04, rP: [-0.95, -0.12, 0.1] }, reach: 0.45,
    after: { yaw: 0.34, hip: 0.08, spY: 0.4, pitch: 0.06, bY: -0.05, rH: [0.2, -0.02, 0.28], rP: [-0.9, -0.3, 0.1] },
  },
  backfist: {
    coil: { yaw: 0.22, hip: 0.1, spY: 0.28, pitch: 0.04, spX: 0.02, bY: -0.08, bX: 0.02, bZ: 0.02, rH: [0.28, 0.02, 0.18], rP: [-0.5, -0.4, 0.6] },
    mid: { rH: [0.16, 0.06, 0.36], rP: [-0.7, -0.35, 0.2] },
    hit: { yaw: -0.28, hip: -0.1, spY: -0.2, pitch: 0.06, spX: 0.02, bY: -0.11, bX: -0.02, rP: [-0.8, -0.5, -0.1] }, reach: 0.505,
    after: { yaw: -0.34, hip: -0.1, spY: -0.22, pitch: 0.04, bY: -0.05, rH: [-0.1, -0.06, 0.42], rP: [-0.7, -0.7, -0.1] },
  },
  palm: {
    coil: { yaw: -0.32, hip: -0.12, spY: -0.3, pitch: 0.02, spX: 0.02, bY: -0.12, bX: -0.03, bZ: -0.1, rH: [-0.06, -0.17, 0.1], rP: [-0.5, -0.4, -0.8] },
    mid: { rH: [-0.08, -0.1, 0.3], rP: [-0.65, -0.65, -0.4] },
    hit: { yaw: 0.14, hip: 0.1, spY: 0.26, pitch: 0.12, spX: 0.02, bY: -0.15, bX: 0.02, rP: [-0.7, -0.75, -0.2] }, reach: 0.51, S: S1,
    after: { yaw: 0.12, hip: 0.08, spY: 0.2, pitch: 0.1, bY: -0.07, rH: [-0.03, -0.04, 0.42], rP: [-0.7, -0.75, -0.2] },
  },
  double: {
    coil: { yaw: -0.06, hip: -0.02, spY: 0, pitch: -0.03, spX: -0.04, bY: -0.12, bX: 0, bZ: -0.06, rH: [-0.02, -0.15, 0.19], rP: [-0.7, -0.5, -0.5], lH: [0.02, -0.15, 0.19], lP: [0.7, -0.5, -0.5] },
    mid: { rH: [0.0, -0.09, 0.34], rP: [-0.7, -0.65, -0.35], lH: [0.0, -0.09, 0.34], lP: [0.7, -0.65, -0.35] },
    hit: { yaw: 0, hip: 0, spY: 0, pitch: 0.13, spX: 0.05, bY: -0.15, bX: 0, rP: [-0.7, -0.75, -0.2], lP: [0.7, -0.75, -0.2] }, reach: 0.5, S: S1, both: true,
    after: { yaw: 0, hip: 0, spY: 0, pitch: 0.1, spX: 0.02, bY: -0.07, rH: [0.03, -0.05, 0.42], rP: [-0.7, -0.75, -0.2], lH: [-0.03, -0.05, 0.42], lP: [0.7, -0.75, -0.2] },
  },
};
function hand(c) {
  const H = HAND[c.kind], S = feetOf(c.from, H.S), F = FREE[c.I.i], B = c.beat, q = Math.min(0.1, Math.max(0.075, B.W * (1 - (B.def.cock ?? 0.76)))), T = c.T;
  const both = H.both && !c.I.one, hit = strike({ ...H.hit, ...S }, -1, raised(c.hand, TALL), H.reach);
  if (both) hit.lH = [-hit.rH[0], hit.rH[1], hit.rH[2]];
  const free = (n) => (both ? {} : F[n]), set = -Math.max(-T(-0.17), (B.H || 0) + 0.14), coil = { ...H.coil, ...free(0), ...S };
  const list = [
    [set, coil],
    [-q, { ...coil, bY: coil.bY - 0.015, yaw: coil.yaw - 0.03, spY: coil.spY - 0.03 }],
    ...(H.mid ? [[-q * 0.45, { ...H.mid }]] : []),
    [0, { e: 'l', ...hit, ...free(1) }],
    [HOLD, { e: 'l', ...hit, ...free(1), bZ: hit.bZ + 0.01 }],
    [c.goes(0.19), { e: 'o', ...S, ...H.after, bX: hit.bX * 0.8, bZ: hit.bZ * 0.7, ...free(2) }],
  ];
  return { list, turns: 0, sparse: true };
}

/** The elbow: the foot on its side steps in with it, he stands side-on behind it. */
function elbow(c) {
  const T = c.T, B = c.beat, one = c.I.one, F = FREE[c.I.i], q = 0.09, set = -Math.max(-T(-0.18), (B.H || 0) + 0.14);
  const S = { rF: [-0.05, 0.4], lF: [0.16, -0.24], rFy: 0.3, lFy: 1.15, rK: [-0.1, 0, 1], lK: [0.6, 0, 0.8], flat: 0.95 };
  let hit = { yaw: 0.86, hip: 0.1, spY: 0.02, pitch: 0.05, roll: 0.06, spX: 0, spZ: 0.04, bY: -0.07, bX: 0, bZ: 0.1, rH: [0.28, 0.0, 0.16], rP: [-0.75, 0.05, 0.6], ...(one ? BEHIND : { lH: [0.1, -0.02, 0.3], lP: [0.8, -0.6, 0] }) };
  hit = { ...carry(hit, elbowAt(hit, -1), c.elbow, 0), ...S };
  if (!one) hit.lH = gripAt(hit, 1, raised(c.free, TALL)); // (the free one where the fight has it, before his chest)
  const list = [
    [set, { yaw: -0.24, hip: -0.1, spY: -0.3, pitch: 0.04, bY: -0.08, bX: -0.02, bZ: -0.04, roll: 0, spZ: 0, rH: [0.06, -0.12, 0.24], rP: [-0.8, -0.5, -0.3], ...F[0], ...feetOf(c.from) }],
    [-q, { yaw: -0.16, hip: -0.06, spY: -0.34, pitch: 0.06, bY: -0.09, bX: -0.02, bZ: 0.02, rH: [0.09, -0.08, 0.28], rP: [-0.85, -0.35, -0.2] }], // (clear of a chest that comes round under it)
    [0, { e: 'l', ...hit }],
    [HOLD, { e: 'l', ...hit, bZ: hit.bZ + 0.015, bY: -0.08 }],
    [c.goes(0.2), { e: 'o', ...hit, yaw: 0.8, bZ: hit.bZ * 0.8, rH: [0.2, -0.06, 0.22], rP: [-0.8, -0.4, 0.2] }],
  ];
  return { list, turns: 0, sparse: true };
}

/** The fist that comes the whole way round: a step across, he turns over the ball of it, the fist last. */
function spinFist(c) {
  const T = c.T, F = FREE[c.I.i], S = { lF: [0.1, 0.02], lFy: -TAU + 0.35, lK: [0.2, 0, 1], rF: [-0.17, 0.32], rFy: -TAU + 0.1, rK: [-0.15, 0, 1], flat: 0.95 };
  const hit = strike({ yaw: -TAU + 0.4, hip: -0.04, spY: 0.1, pitch: 0.05, spX: 0, bY: -0.05, bX: -0.02, rP: [-0.8, -0.5, -0.2], ...S }, -1, c.hand, 0.5);
  const list = [
    [T(-0.27), { yaw: -0.42, hip: -0.06, spY: -0.26, pitch: 0.06, bY: -0.09, bX: 0.05, bZ: 0.06, rH: [0.2, -0.06, 0.2], rP: [-0.6, -0.6, 0.4], ...F[0], lF: [0.09, 0.14], lFy: -0.7 }],
    [T(-0.15), { yaw: -2.5, hip: -0.04, spY: -0.34, pitch: 0.04, bY: -0.04, bX: 0.07, bZ: 0.06, rH: [0.14, -0.04, 0.24], rP: [-0.7, -0.5, 0.3], lF: [0.1, 0.06], lFy: -2.7 }],
    [T(-0.05), { yaw: -4.75, spY: -0.22, bZ: 0.05, rH: [0.02, 0.02, 0.36], rP: [-0.8, -0.4, 0.1], ...F[1] }],
    [0, { e: 'l', ...hit, ...F[1] }],
    [HOLD, { e: 'l', ...hit, yaw: hit.yaw - 0.05, ...F[1] }],
    [c.goes(0.2), { e: 'o', ...S, yaw: -TAU + 0.1, hip: 0, spY: -0.04, bY: -0.05, bX: 0, bZ: 0.05, rH: [-0.2, -0.08, 0.36], rP: [-0.7, -0.7, -0.1], ...F[2] }],
  ];
  return { list, turns: -1, unwind: { yaw: 1 }, spin: true };
}

// ================================================================ his kicks from the floor
/** The foot he stands on for a kick whose hips are over (x, z): where it is, if that is under them, else set there. */
const prop = (from, x, z) => (near(from.lF, [x, z]) < 0.17 ? [full(from.lF)[0], full(from.lF)[2]] : [x, z]);
/** Where the foot of a finished kick is set down. */
const setDown = (c) => (c.next === 'kickL' ? { rF: [-0.12, 0.26], rFy: -0.1 } : { rF: [-0.18, -0.22], rFy: -0.45 });
const leaves = (c, x = 0.9, z = 0.05) => (c.from.R ? { R: c.from.R } : { rF: [full(c.from.rF)[0] * x, ANK + 0.05, full(c.from.rF)[2] + z] });

/** Straight ahead: the knee up first, the shin after it, and back the same way. */
function front(c) {
  const T = c.T, P = { yaw: -0.02, hip: 0.22, spY: -0.24, hipX: -0.24, pitch: -0.1, spX: 0.06, roll: -0.04, hipZ: 0 };
  const g = seat(P, -1, c.at, { az: -0.05, el: 0.1 }), L = prop(c.from, g.bX + 0.09, g.bZ + 0.02), C = stand(P, -1, c.at, L, { az: -0.05, leg: 0.83 });
  const list = [
    [T(-0.27), { yaw: -0.14, hip: -0.02, spY: -0.02, pitch: 0.07, spX: 0, hipX: 0, roll: 0, bY: -0.07, bX: 0.05, bZ: C.bZ * 0.45, ...ARMS.easy, ...(c.from.R ? { R: c.from.R } : {}), lF: L, lFy: 0.25, lK: [0.12, 0, 1], flat: 0.9 }],
    [T(-0.19), { bY: -0.05, bX: C.bX * 0.8, bZ: C.bZ * 0.75, ...leaves(c), rK: [-0.1, 0, 1], flat: 0.5 }],
    [T(-0.075), { ...C, bY: C.bY - 0.01, pitch: 0.0, hipX: -0.1, hip: 0.1, spY: -0.1, ...ARMS.fists, R: [1.62, 0.05, 2.05], flat: 0.3 }],
    [-OUT, { e: 'l', ...C, bZ: C.bZ - 0.01, ...ARMS.backR, rF: [c.at[0], c.at[1], c.at[2] - 0.01], rK: [0, 0.6, 1], lF: L, flat: 0.2 }],
    [0, { e: 'l', ...C, rF: c.at, rK: [0, 0.6, 1] }],
    [folds(c), { e: 'l', ...C, bZ: C.bZ + 0.005, R: 'hold' }],
    [T(0.18), { yaw: -0.04, hip: 0.08, spY: -0.06, hipX: -0.06, pitch: 0.02, spX: 0, bX: C.bX * 0.9, bY: -0.02, bZ: C.bZ, ...ARMS.fists, R: [1.45, 0.05, 1.8], flat: 0.3 }],
  ];
  return homeward(c, list, L, 0.31);
}
/** Round: the knee up beside him, the hip turned over, the shin comes round level and stops in him. */
function round(c) {
  const T = c.T, P = { yaw: 1.0, hip: 0.28, spY: -0.42, hipX: 0, pitch: -0.02, roll: -0.34, spZ: 0.12, spX: 0, hipZ: 0 };
  const g = seat(P, -1, c.at, { az: 0.05, el: 0.2 }), L = prop(c.from, g.bX, g.bZ - 0.04), C = stand(P, -1, c.at, L, { az: 0.05, leg: 0.83 });
  const list = [
    [T(-0.28), { yaw: -0.1, hip: -0.04, spY: -0.1, pitch: 0.06, roll: 0, spZ: 0, bY: -0.06, bX: 0.05, bZ: C.bZ * 0.5, ...ARMS.easy, ...(c.from.R ? { R: c.from.R } : {}), lF: L, lFy: 0.5, lK: [0.25, 0, 1], flat: 0.9 }],
    [T(-0.205), { yaw: 0.2, spY: -0.1, bY: -0.04, bX: C.bX * 0.7, bZ: C.bZ * 0.7, ...leaves(c, 1, 0.03), rK: [-0.4, 0, 0.9], lFy: 0.9, flat: 0.5 }],
    // (the heel out behind him at the height of his belt, then the shin round level: the foot comes to him from the side, the leg out by then)
    [T(-0.13), { ...C, yaw: 0.55, hip: 0.14, spY: -0.25, roll: -0.2, ...ARMS.fists, R: [1.2, 0.95, 2.0, -0.9], lFy: 1.15, flat: 0.3 }],
    [T(-0.085), { ...C, yaw: 0.8, hip: 0.22, spY: -0.33, roll: -0.29, R: [1.3, 1.0, 1.15, -1.0], lFy: 1.35, flat: 0.25 }],
    [T(-0.05), { ...C, yaw: 0.92, hip: 0.25, spY: -0.38, roll: -0.32, R: [1.35, 1.18, 0.45, -1.0], lFy: 1.45, flat: 0.2 }],
    [-OUT, { e: 'l', ...C, yaw: 0.98, ...ARMS.backR, rF: c.at, rK: [-0.5, 0.8, 0.3], lF: L, lFy: 1.5, flat: 0.2 }],
    [0, { e: 'l', ...C, rF: c.at, rK: [-0.5, 0.8, 0.3] }],
    [folds(c), { e: 'l', ...C, yaw: 1.03, R: 'hold' }],
    [T(0.18), { yaw: 0.66, hip: 0.14, spY: -0.2, roll: -0.16, spZ: 0.04, bX: C.bX * 0.9, bY: -0.02, bZ: C.bZ, ...ARMS.fists, R: [1.15, 0.7, 1.9, 0], lFy: 1.2, flat: 0.3 }],
  ];
  return homeward(c, list, L, 0.32);
}
/** Side-on: the knee up before him, he turns his hip to the hero and the heel goes straight out from under it, his trunk away from it. */
function side(c) {
  const T = c.T, P = { yaw: 1.2, hip: 0.22, spY: -0.5, hipX: 0, pitch: 0.0, roll: -0.4, spZ: 0.16, spX: 0, hipZ: 0 };
  const g = seat(P, -1, c.at, { az: 0, el: 0.1 }), L = prop(c.from, g.bX, g.bZ - 0.03), C = stand(P, -1, c.at, L, { az: 0, leg: 0.83 });
  const list = [
    [T(-0.3), { yaw: 0.0, hip: -0.02, spY: -0.04, pitch: 0.07, roll: 0, spZ: 0, bY: -0.07, bX: 0.05, bZ: C.bZ * 0.5, ...ARMS.easy, ...(c.from.R ? { R: c.from.R } : {}), lF: L, lFy: 0.4, lK: [0.22, 0, 1], flat: 0.9 }],
    [T(-0.2), { yaw: 0.36, spY: -0.2, bY: -0.05, bX: C.bX * 0.7, bZ: C.bZ * 0.7, ...leaves(c, 1, 0.04), rK: [-0.1, 0, 1], lFy: 0.9, flat: 0.5 }],
    [T(-0.09), { ...C, yaw: 0.86, hip: 0.14, spY: -0.34, roll: -0.2, spZ: 0.08, bY: C.bY - 0.01, ...ARMS.fists, R: [1.75, 0.2, 2.3, -0.2], lFy: 1.4, flat: 0.3 }],
    [-OUT, { e: 'l', ...C, yaw: 1.18, ...ARMS.backR, rF: c.at, rK: [-0.3, 0.3, 1], lF: L, lFy: 1.65, flat: 0.15 }],
    [0, { e: 'l', ...C, rF: c.at, rK: [-0.3, 0.3, 1] }],
    [folds(c), { e: 'l', ...C, bZ: C.bZ + 0.01, R: 'hold' }],
    [T(0.18), { yaw: 0.8, hip: 0.1, spY: -0.3, roll: -0.14, spZ: 0.05, bX: C.bX * 0.9, bY: -0.03, bZ: C.bZ, ...ARMS.fists, R: [1.6, 0.25, 2.1, -0.1], lFy: 1.3, flat: 0.3 }],
  ];
  return homeward(c, list, L, 0.32);
}
/** After a kick the leg is drawn in and set down as a step; it stays up when the same one kicks again. */
function homeward(c, list, L, at) {
  if (c.next === 'again') return { list, turns: 0 };
  // (that foot is ahead of him where the other leg kicks next: he comes over it as his root goes on; leaned out to it he had to go back again)
  const D = setDown(c), ahead = D.rF[1] > 0 ? 0.5 * list[list.length - 1][1].bZ : 0.02;
  // (into another blow his arms and his chest are on their way there)
  list.push([c.T(at), { yaw: c.next === 'kickL' ? 0.06 : -0.08, pitch: 0.06, spX: 0, ...(c.next ? {} : { spY: 0, ...ARMS.easy }), hip: 0, hipX: 0, roll: 0, spZ: 0, bY: -0.05, bX: c.next === 'kickL' ? -0.03 : 0.02, bZ: ahead, ...D, rK: [-0.15, 0, 1], lF: L, lFy: 0.35, lK: [0.2, 0, 1], flat: 0.9 }]);
  return { list, turns: 0 };
}

/** Turning, his back to the hero: round on the ball of the left foot, the head first over the right shoulder, the knee drawn up in
 *  front of the hip and the heel straight out behind it; the turn goes on in the same way until he faces him again. */
function spinBack(c) {
  // (his chest is further round than his hips: he looks at the hero over that shoulder)
  const T = c.T, P = { yaw: -2.96, hip: -0.12, spY: -0.56, spX: -0.1, hipX: 0.1, pitch: 0.52, roll: 0.1, spZ: 0, hipZ: 0 };
  const g = seat(P, -1, c.at, { az: 0, el: 0.05 }), L = prop(c.from, g.bX + 0.02, g.bZ), C = stand(P, -1, c.at, L, { az: 0, leg: 0.82 });
  // (he turns to the side of the leg that kicks: one that is still up from the kick before, or stands in front of him, comes round
  // drawn up beside the other knee; left on the floor till his hips had turned it had to go through the leg he stands on)
  const up = !!c.from.R, ahead = !up && full(c.from.rF)[2] > -0.05;
  const list = [
    [T(-0.33), { yaw: 0.1, hip: 0.02, spY: 0.18, pitch: 0.07, spX: 0, hipX: 0, roll: 0, bY: -0.08, bX: 0.07, bZ: C.bZ * 0.6, ...ARMS.woundL, ...(up ? { R: [1.35, 0.14, 2.0] } : {}), lF: L, lFy: -0.5, lK: [0.05, 0, 1], flat: up ? 0.6 : 0.9 }],
    ...(ahead ? [[T(-0.27), { yaw: -0.2, spY: -0.06, bX: C.bX * 0.6, bZ: C.bZ * 0.75, R: [1.0, 0.1, 1.75], lFy: -0.8, flat: 0.65 }]] : []),
    [T(-0.22), { yaw: -0.95, hip: -0.06, spY: -0.4, pitch: 0.08, bY: -0.04, bX: C.bX * 0.7, bZ: C.bZ * 0.8, ...ARMS.whipR, ...(up || ahead ? { R: [1.4, 0.16, 2.1] } : leaves(c, 0.8, 0.04)), lFy: -1.3, flat: 0.5 }],
    [T(-0.105), { yaw: -2.3, hip: -0.1, spY: -0.52, pitch: 0.2, bY: -0.02, bX: C.bX, bZ: C.bZ, ...ARMS.drawn, R: [1.35, up || ahead ? 0.16 : 0.08, 2.1], lFy: -2.3, flat: 0.35 }],
    [-OUT, { e: 'l', ...C, yaw: -2.94, rH: [0.1, -0.2, 0.26], rP: [-0.8, -0.6, 0], lH: [0.12, -0.02, 0.3], lP: [0.8, -0.6, 0], rF: c.at, rK: [-0.35, -0.9, 0], lF: L, lFy: -2.75, flat: 0.25 }],
    [0, { e: 'l', ...C, rF: c.at, rK: [-0.35, -0.9, 0] }],
    [folds(c), { e: 'l', ...C, yaw: -2.99, R: 'hold' }],
    // (the last of a string: the knee is drawn in under him first and then round, there is time for it)
    ...(c.next ? [] : [[0.15, { yaw: -3.45, hip: -0.08, spY: -0.48, spX: -0.04, hipX: 0.05, pitch: 0.34, roll: 0.05, bX: C.bX * 0.95, bY: C.bY * 0.6, bZ: C.bZ * 0.93, R: [0.0, 0.1, 1.35], lFy: -3.25, flat: 0.3 }]]),
    [c.next ? T(0.18) : 0.225, { yaw: c.next ? -4.0 : -4.35, hip: -0.06, spY: -0.4, spX: 0, hipX: 0, pitch: 0.2, roll: 0, bX: C.bX * 0.8, bY: -0.02, bZ: C.bZ * 0.8, ...ARMS.drawn, R: [1.25, 0.2, 1.85], lFy: c.next ? -3.8 : -4.15, flat: 0.35 }],
    [c.next ? T(0.33) : 0.37, { yaw: -TAU - 0.02, hip: 0, spY: 0, pitch: 0.07, bY: -0.07, bX: 0.02, bZ: 0.04, ...(c.next ? {} : ARMS.easy), rF: [-0.18, -0.2], rFy: -TAU - 0.4, rK: [-0.2, 0, 1], lF: L, lFy: -TAU + 0.15, lK: [0.2, 0, 1], flat: 0.9 }],
  ];
  return { list, turns: -1, unwind: { yaw: 1 } };
}

/** The sweep: wound to his left, down on the left leg with a hand to the floor, round backward over the ball of that foot, the right leg
 *  long and low behind the turn: it is before the hero at the contact; the turn runs out, the leg comes in under him and he stands up. */
function sweep(c) {
  const T = c.T, S = [0.07, -0.02], at = c.at, F = FREE[c.I.i], hand = [0.0, 0.05, 0.34], one = c.I.one;
  // (low over the foot he turns on: his seat a hand's breadth behind it, and off the side the long leg is on)
  const low = (yaw, leg, o = {}) => onto({ yaw, hip: -0.06, hipX: 0, hipZ: 0, spY: -0.24, spX: 0.24, pitch: 0.46, roll: 0.05, spZ: 0, ...o }, 1, S, leg, -0.13 * Math.sin(yaw) + 0.05 * Math.cos(yaw), -0.13 * Math.cos(yaw) - 0.05 * Math.sin(yaw));
  const foot = [at[0], ANK + 0.045, at[2]], C = low(-4.72, 0.36), stands = (yaw) => ({ lF: S, lFy: yaw + 0.3, lK: [0.45, 0.35, 0.9], flat: 0.55 });
  const wide = { rH: [-0.34, -0.2, 0.2], rP: [-0.6, -0.5, -0.5], ...(one ? {} : { lH: [0.36, -0.12, 0.1], lP: [0.6, -0.5, -0.5] }) }, leg = { R: 'hold' };
  const down = low(-0.62, 0.42, { pitch: 0.78, spX: 0.5, spY: -0.1 }), down2 = low(-1.3, 0.38, { pitch: 0.74, spX: 0.46, spY: -0.14 });
  const list = [
    [T(-0.5), { yaw: 0.34, hip: 0.04, spY: 0.3, pitch: 0.1, spX: 0.04, bY: -0.13, bX: 0.04, bZ: 0.02, ...ARMS.woundL, rF: [-0.18, -0.2], rFy: -0.3, rK: [-0.25, 0, 1], lF: S, lFy: 0.0, lK: [0.25, 0, 1], flat: 0.9 }],
    [T(-0.33), { ...down, rH: gripAt(down, -1, hand), rP: [-0.7, 0.1, -0.3], ...(one ? {} : { lH: [0.34, -0.1, -0.1], lP: [0.7, 0.2, -0.6] }), rF: [-0.5, ANK + 0.02, -0.3], rFy: -1.0, rK: [-0.4, 0.5, 0.6], ...stands(-0.62) }],
    [T(-0.25), { ...down2, rH: gripAt(down2, -1, hand), rP: [-0.7, 0.1, -0.3], R: [0.3, 1.15, 0.2], ...stands(-1.3) }],
    [T(-0.18), { ...low(-2.2, 0.36, { pitch: 0.6, spX: 0.3 }), ...wide, ...leg, ...stands(-2.2) }],
    [T(-0.115), { ...low(-3.1, 0.36), ...wide, ...leg, ...stands(-3.1) }],
    [T(-0.055), { ...low(-3.95, 0.36), ...wide, ...leg, ...stands(-3.95) }],
    [0, { ...C, ...wide, rF: foot, rFy: -4.72 - 0.5, rK: [-0.1, 1, 0.3], ...stands(-4.72) }],
    [0.05, { ...low(-5.4, 0.36), ...wide, ...leg, ...stands(-5.4) }],
    [T(0.11), { ...low(-5.98, 0.38), ...wide, ...leg, ...stands(-5.98) }],
    [T(0.2), { ...low(-TAU - 0.18, 0.46, { pitch: 0.4, spX: 0.16 }), ...wide, R: [0.55, 0.85, 0.75], ...stands(-TAU - 0.18) }],
    [T(0.31), { yaw: -TAU - 0.3, hip: -0.04, spY: 0, pitch: 0.24, spX: 0.08, roll: 0, bY: -0.24, bX: 0.02, bZ: 0.0, ...ARMS.easy, ...F[2], rF: [-0.18, -0.2], rFy: -TAU - 0.45, rK: [-0.25, 0, 1], lF: S, lFy: -TAU + 0.12, lK: [0.25, 0, 1], flat: 0.85 }],
    [T(0.46), { yaw: -TAU - 0.24, pitch: 0.08, spX: 0, bY: -0.08, bX: 0.01, bZ: 0.0, ...ARMS.easy, ...F[2] }],
  ];
  return { list, turns: -1, unwind: { yaw: 1 } };
}

// ================================================================ a string in one breath
/** `n` blows over `dur` s (flurry.js), one hand after the other or the right one alone: he stands over both feet, each goes out with a
 *  little of his hips a frame ahead of it, and the last one is the longest, with a step. */
function burst(c) {
  const { n, dur, kind } = c.beat.def.flurry, T = c.T, step = dur / (n - 1), alone = kind !== 'chain', S = feetOf(c.from), F = FREE[c.I.i];
  const A = { yaw: 0.12, hip: 0.1, spY: 0.26, bX: 0.02 }, B = { yaw: -0.14, hip: -0.08, spY: -0.28, bX: -0.015 }, M = { yaw: 0.02, hip: 0.02, spY: -0.06, bX: 0 };
  const stand0 = { pitch: 0.08, spX: 0.02, roll: 0, spZ: 0, hipX: 0, hipZ: 0, bY: -0.13 }, rP = [-0.6, -0.8, -0.15], lP = [0.6, -0.8, -0.15];
  const place = (i) => raised(handAt(c.old(1 + i / n), alone || i % 2 === 0 ? -1 : 1), TALL), Z0 = strike({ ...stand0, ...A, ...S }, -1, place(0), 0.5).bZ;
  const back = { rH: [-0.02, -0.12, 0.17], lH: [0.02, -0.12, 0.17] }, mid = { rH: [0.0, -0.05, 0.25], lH: [0.0, -0.05, 0.25] };
  const list = [
    [-Math.max(-T(-0.2), (c.beat.H || 0) + 0.14), { ...stand0, yaw: -0.3, hip: -0.12, spY: -0.26, bY: -0.09, bX: -0.03, bZ: -0.05, rH: [0.0, -0.13, 0.11], rP: [-0.5, -0.5, -0.7], ...(alone ? F[0] : { lH: [0.0, 0.0, 0.32], lP }), ...S }],
  ];
  for (let i = 0; i < n; i++) {
    const s = i * step, right = alone || i % 2 === 0, last = i === n - 1, way = last ? 1.35 : 1, H = right ? A : B, side = right ? -1 : 1;
    const g = { ...stand0, yaw: H.yaw * way, hip: H.hip * way, spY: H.spY * way, bX: H.bX, bZ: Z0 + (last ? 0.07 : 0.006 * i), bY: stand0.bY - (last ? 0.03 : i % 2 ? 0.012 : 0), ...S };
    const to = place(i);
    if (last) to[2] += 0.06;
    const out = gripAt(g, side, to), hands = right ? { rH: out, rP, ...(alone ? F[1] : { lH: back.lH, lP }) } : { lH: out, lP, rH: back.rH, rP };
    const feet = i >= n - 2 ? { ...S, ...(S === S0 || S.lF[1] > 0 ? { lF: [S.lF[0], S.lF[1] + 0.17] } : { rF: [S.rF[0], S.rF[1] + 0.17] }) } : S;
    // (his hips are there a frame ahead of the hand; it was drawn in half way at least, and has the longer half of a blow's time for it:
    // out of the last one it is drawn, not gone)
    const from = alone ? { rH: [out[0] * 0.4 - 0.02, out[1] * 0.35 - 0.05, 0.2], rP, ...F[1] } : right ? { rH: mid.rH, rP, lH: mid.lH, lP } : { lH: mid.lH, lP, rH: mid.rH, rP };
    if (i > 0) list.push([s - step * 0.44, { yaw: alone ? M.yaw : (g.yaw + (right ? B : A).yaw) / 2, hip: alone ? M.hip : g.hip * 0.6, spY: alone ? M.spY : 0, bX: g.bX * 0.5, ...from }]);
    list.push([s, { e: 'i', ...g, ...hands, ...feet }], [s + (last ? HOLD : 0.006), { e: 'l', ...g, ...hands, bZ: g.bZ + 0.004, ...feet }]);
  }
  const end = list[list.length - 1][1];
  list.push([dur + c.goes(0.2), { ...stand0, e: 'o', yaw: 0.06, hip: 0.04, spY: 0.06, pitch: 0.06, bY: c.next ? end.bY + 0.01 : -0.05, bX: 0, bZ: end.bZ * 0.7, rH: [-0.05, -0.08, 0.36], rP: [-0.7, -0.7, -0.2], ...(alone ? F[2] : { lH: [0.04, -0.04, 0.32], lP: [0.7, -0.7, -0.1] }), rF: end.rF, lF: end.lF }]);
  return { list, turns: 0, sparse: true };
}

// ================================================================ his kicks off the floor
/** The turning kick: wound up on both feet, he unwinds over the left one, jumps, comes round and the right heel goes through at head
 *  height; down on the left foot, the right one after it, still turning: wound for a kick of the other side when one follows. */
function tornado(c) {
  const T = c.T, chain = c.chain, off = T(chain ? -0.19 : -0.235), land = T(0.165), F = [flight(off, land)], up0 = heightAt(F, 0) / Z;
  const foot = raised(c.at, -up0), C = seat({ yaw: 1.2 - TAU, spY: -0.2, roll: -0.36, pitch: -0.04, hip: 0, hipX: 0, hipZ: 0 }, -1, foot, { az: 0.02, el: 0.36 });
  const list = [], S = { rF: [-0.17, -0.18], lF: [0.17, 0.24], rFy: -0.35, rK: [-0.3, 0, 1], lK: [0.2, 0, 1], flat: 0.95 };
  if (c.first) list.push([-0.5, { yaw: 0.28, spY: 0.3, hip: 0.02, bY: -0.13, bX: 0.0, bZ: 0.0, pitch: 0.08, roll: 0, ...ARMS.woundL, ...S, lFy: 0.1 }]);
  list.push(
    [T(chain ? -0.29 : -0.37), { yaw: 0.36, spY: 0.42, hip: 0.02, bY: -0.19, bX: 0.03, bZ: 0.05, pitch: 0.13, roll: 0, ...ARMS.woundL, ...S, lFy: -0.1 }],
    [off, { e: 'i', yaw: -1.2, spY: -0.34, hip: 0, bY: 0.02, bX: 0.13, bZ: 0.19, pitch: 0.02, roll: -0.05, ...ARMS.whipR, R: [1.0, 0.35, 1.7], lF: [0.16, ANK + 0.06, 0.24], lFy: -1.0, lK: [0.1, 0, 1], flat: 0.6 }],
    [off * 0.56, { yaw: -2.85, spY: -0.3, hip: 0, bY: C.bY * 0.5, bX: C.bX * 0.5 + 0.05, bZ: C.bZ * 0.5 + 0.1, pitch: 0.06, roll: -0.13, ...ARMS.drawn, R: [1.25, 0.4, 1.9, 0.2], L: [0.5, 0.12, 1.4], flat: 0.4 }],
    [0, { e: 'k', ...C, ...ARMS.backR, rF: foot, rK: [0, 0.2, 1], L: [0.62, 0.1, 1.5], flat: 0.3 }],
    [stays(land), { e: 'l', ...C, yaw: C.yaw - 0.12, ...ARMS.backR, R: 'hold', L: [0.6, 0.1, 1.45] }],
    [opens(land), { yaw: -5.9, spY: -0.1, roll: -0.12, pitch: 0.03, R: 'on', L: [0.16, 0.06, 0.5], bX: C.bX * 0.4, bY: sinks(C), bZ: C.bZ * 0.7, flat: 0.6 }],
    [land, { yaw: -TAU - 0.12, spY: -0.12, roll: -0.04, pitch: 0.06, R: [0.9, 0.44, 1.15], lF: [0.1, 0.02], lFy: -TAU - 0.1, lK: [0.1, 0, 1], bX: 0.03, bY: -0.03, bZ: 0.06, ...(c.next === 'other' ? {} : ARMS.easy), flat: 0.9 }],
  );
  if (c.next === 'other') list.push([land + T(0.08), { yaw: -TAU - 0.36, spY: -0.42, hip: -0.02, roll: 0, pitch: 0.13, bY: -0.17, bX: -0.02, bZ: 0.06, ...flip(ARMS.woundL), rF: [-0.17, 0.24], rFy: -TAU + 0.1, rK: [-0.2, 0, 1], lF: [0.16, -0.12], lFy: -TAU + 0.3, flat: 0.95 }]);
  else list.push([land + T(0.08), { yaw: -TAU - 0.24, spY: -0.04, hip: -0.04, roll: 0, pitch: 0.08, bY: c.next ? -0.115 : -0.14, bX: 0, bZ: 0.04, ...(c.next ? {} : ARMS.easy), rF: [-0.17, -0.2], rFy: -TAU - 0.35, rK: [-0.2, 0, 1], lF: [0.14, 0.12], lFy: -TAU + 0.15, flat: 0.95 }]);
  return { list, flights: F, turns: -1, unwind: { yaw: 1 } };
}

/** The butterfly: the trunk swung down and across before him, the left leg first, off the right foot; he lies level over the floor and
 *  both legs wheel over it, the right heel through the hero; down on the left foot, the trunk still low: the other side's wind-up. */
function butterfly(c) {
  const T = c.T, off = T(-0.2), land = T(0.165), F = [flight(off, land)], up0 = heightAt(F, 0) / Z, foot = raised(c.at, -up0);
  const C = seat({ yaw: -3.55, spY: -0.1, spX: -0.12, hip: 0, hipX: 0.1, pitch: 1.22, roll: 0.16, hipZ: 0 }, -1, foot, { az: -0.12, el: 0.1 });
  const step = [-0.24, 0.2], list = [], chin = { hdX: -0.5 }; // (his back arched, his head up)
  if (!c.chain) {
    list.push(
      [T(-0.55), { yaw: 0.42, spY: 0.2, hip: 0.04, pitch: 0.2, spX: 0.12, hdX: -0.14, bY: -0.12, bX: 0.05, bZ: 0.0, ...ARMS.woundL, rF: [-0.17, -0.18], lF: [0.17, 0.2], rFy: -0.35, lFy: 0.2, rK: [-0.3, 0, 1], lK: [0.2, 0, 1], flat: 0.95 }],
      [T(-0.41), { yaw: 0.3, spY: 0.32, pitch: 0.42, spX: 0.28, hdX: -0.3, bY: -0.17, bX: 0.07, bZ: 0.04, ...ARMS.low, rF: [-0.2, ANK + 0.05, 0.02], flat: 0.8 }],
    );
  }
  else list.push([T(-0.31), { L: [0.35, 0.12, 0.8], flat: 0.8 }]); // (the leg he swings up first is on its way before he is off)
  list.push(
    [T(c.chain ? -0.265 : -0.31), { yaw: c.chain ? -0.3 : -0.45, spY: 0.02, hip: 0, pitch: c.chain ? 0.6 : 0.75, spX: 0.26, hdX: -0.45, roll: 0, bY: -0.18, bX: -0.06, bZ: 0.12, ...(c.chain ? {} : ARMS.wide), rF: step, rFy: -0.7, rK: [-0.2, 0, 1], ...(c.chain ? { L: [-0.05, 0.25, 0.5] } : { lF: [0.17, ANK + 0.03, 0.16] }), flat: 0.7 }],
    // (the second of two has no run-up to unwind out of: it turns at one pace from the floor on)
    [off, { e: c.chain ? 's' : 'i', ...onto({ yaw: c.chain ? -1.2 : -1.35, spY: -0.16, hip: 0, hipX: 0, pitch: c.chain ? 0.95 : 1.02, spX: 0.05, roll: 0.05 }, -1, step, 0.86, 0.02, 0.0), ...chin, ...ARMS.wide, L: [-0.8, 0.4, 0.2], rF: [step[0], ANK + 0.07, step[1]], rFy: -1.0, rK: [0, 0, 1], flat: 0.5 }],
    [off * 0.46, { yaw: -2.55, spY: -0.16, pitch: 1.24, spX: -0.12, roll: 0.12, bX: C.bX * 0.6 - 0.05, bY: C.bY * 0.6, bZ: C.bZ * 0.6 + 0.06, L: [-0.35, 0.9, 0.1], R: [-0.45, 0.35, 0.3], flat: 0.25 }],
    [0, { e: 'i', ...C, ...chin, ...ARMS.wide, rF: foot, rK: [-0.2, 0, 1], L: [0.0, 1.0, 0.12], flat: 0.2 }],
    [0.8 * stays(land), { e: 'l', ...C, yaw: -3.78, R: 'hold', L: [0.12, 0.9, 0.15] }],
    [opens(land), { yaw: -5.05, spY: -0.1, pitch: 0.86, spX: 0.08, hdX: -0.42, roll: 0.05, bX: C.bX * 0.3, bY: -0.12, bZ: C.bZ * 0.4 + 0.04, ...ARMS.wide, L: [1.45, 0.45, 1.05], R: [-0.1, 0.6, 0.3], flat: 0.5 }],
    [land, { yaw: -5.5, spY: -0.12, pitch: 0.7, spX: 0.12, hdX: -0.4, roll: 0, bX: 0.04, bY: -0.1, bZ: 0.05, lF: [0.18, 0.18], lFy: -TAU + 0.5, lK: [0.1, 0, 1], R: [0.2, 0.55, 0.6], flat: 0.8 }],
  );
  if (c.next === 'other') list.push([land + T(0.09), { yaw: -TAU - 0.16, spY: -0.32, hip: 0, pitch: 0.42, spX: 0.28, hdX: -0.35, bY: -0.17, bX: -0.06, bZ: 0.04, ...flip(ARMS.low), rF: [-0.17, -0.12], rFy: -TAU - 0.3, rK: [-0.25, 0, 1], lF: [0.22, 0.2], lFy: -TAU + 0.35, flat: 0.95 }]);
  else list.push([land + T(0.09), { yaw: -TAU - 0.12, spY: -0.02, hip: 0, pitch: 0.16, spX: 0.05, hdX: -0.12, bY: -0.15, bX: 0, bZ: 0.05, ...(c.next ? {} : ARMS.easy), rF: [-0.17, -0.18], rFy: -TAU - 0.35, rK: [-0.25, 0, 1], lF: [0.18, 0.18], lFy: -TAU + 0.15, flat: 0.95 }]);
  return { list, flights: F, turns: -1, unwind: { yaw: 1 } };
}

/** Short of where a kick in the air goes to: the leg is out there already, and the hips behind it take it the rest of the way (a man
 *  who stood a hand nearer than that was met by a knee still folded). */
const short = (foot) => [foot[0], foot[1] - 0.01, foot[2] - 0.14];

/** The flying side kick: a run into it, off the left foot with the right knee driven up; side-on in the air, the leg level and straight,
 *  the other one under the seat; down on the left foot, the right one behind it, the knees give. */
function flying(c) {
  const T = c.T, off = T(-0.235), land = T(0.19), F = [flight(off, land)], up0 = heightAt(F, 0) / Z, foot = raised(c.at, -up0);
  const P = { yaw: 1.05, hip: 0.14, spY: -0.44, hipX: 0, pitch: 0.02, roll: -0.42, spZ: 0.14, spX: 0, hipZ: 0 };
  const C = seat(P, -1, foot, { az: -0.02, el: 0.1 }), D = seat(P, -1, short(foot), { az: -0.02, el: 0.1 });
  const side = { rH: [-0.3, -0.24, 0.16], rP: [-0.7, -0.6, -0.4], lH: [0.06, -0.02, 0.26], lP: [0.8, -0.6, 0] };
  const list = [
    [T(-0.34), { yaw: 0.08, hip: 0, spY: 0.05, spZ: 0, pitch: 0.2, spX: 0.06, roll: 0, bY: -0.14, bX: 0.02, bZ: 0.06, ...ARMS.swungBack, rF: [-0.16, -0.26], rFy: -0.3, lF: [0.13, 0.24], lFy: 0.1, lK: [0.1, 0, 1], flat: 0.9 }],
    // (he springs off the left leg: the right heel comes up behind him and the knee is on its way before he is off)
    [T(-0.31), { R: [0.3, 0.04, 1.45], lF: [0.13, 0.24], lFy: 0.1, flat: 0.78 }],
    [T(-0.283), { R: [0.8, 0.06, 1.8], lF: [0.13, 0.24], lFy: 0.1, flat: 0.68 }],
    [T(-0.257), { R: [1.25, 0.09, 1.9], lF: [0.13, 0.24], lFy: 0.1, flat: 0.58 }],
    [off, { e: 'i', ...onto({ yaw: 0.34, hip: 0.04, spY: -0.1, spX: 0, pitch: 0.06, roll: -0.05 }, 1, [0.13, 0.2], 0.85, -0.02, 0.05), rH: [-0.16, 0.12, 0.32], rP: [-0.8, -0.5, -0.1], lH: [0.24, -0.14, 0.2], lP: [0.8, -0.5, -0.2], R: [1.35, 0.1, 1.8], lF: [0.13, ANK + 0.07, 0.2], flat: 0.5 }],
    [off * 0.58, { yaw: 0.8, hip: 0.1, spY: -0.32, roll: -0.24, spZ: 0.08, pitch: 0.04, bX: C.bX * 0.6, bY: C.bY * 0.6, bZ: D.bZ * 0.6 + 0.06, ...ARMS.fists, R: [1.7, 0.35, 2.3, 0], L: [0.7, 0.1, 1.6], flat: 0.3 }],
    [T(-0.055), { e: 'i', ...D, ...side, rF: short(foot), rK: [-0.2, 0.3, 1], L: [1.15, 0.14, 2.1], flat: 0.2 }],
    [T(0.015), { e: 'l', ...C, ...side, rF: foot, rK: [-0.2, 0.3, 1], L: [1.25, 0.14, 2.2], flat: 0.2 }],
    [stays(land), { e: 'l', ...C, ...side, R: 'hold', L: [1.2, 0.14, 2.1] }],
    [opens(land), { yaw: 0.6, hip: 0.06, spY: -0.2, roll: -0.12, spZ: 0.04, pitch: 0.06, bX: C.bX * 0.4, bY: sinks(C), bZ: C.bZ * 0.6, R: 'on', L: [0.24, 0.06, 0.5], flat: 0.5 }],
    [land, { yaw: 0.4, hip: 0.02, spY: -0.1, roll: -0.05, spZ: 0, pitch: 0.08, bX: 0.02, bY: -0.03, bZ: 0.06, ...ARMS.easy, lF: [0.12, 0.14], lFy: 0.3, lK: [0.15, 0, 1], R: [1.0, 0.19, 1.5], flat: 0.8 }],
    [land + T(0.1), { ...LAND, yaw: 0.0, hip: 0, spY: 0, roll: 0, pitch: 0.12, bY: -0.17, bX: 0, bZ: 0.05, ...(c.next ? {} : ARMS.easy) }],
  ];
  return { list, flights: F, turns: 0 };
}

/** The flying knee: off the left foot, the right knee driven up in front of him and the hip behind it, the left leg trailing. */
function flyKnee(c) {
  const T = c.T, off = T(-0.255), land = T(0.17), F = [flight(off, land)], up0 = heightAt(F, 0) / Z;
  const P = { yaw: -0.14, hip: 0.3, spY: -0.22, hipX: -0.24, pitch: -0.1, spX: 0.1, roll: 0, hipZ: 0, R: [1.82, 0.02, 2.35], L: [-0.24, 0.05, 0.75] };
  const C = carry({ ...P, bX: 0, bY: 0, bZ: 0 }, kneeOf(P, -1), raised(c.knee, -up0));
  const down = { rH: [-0.2, -0.4, -0.04], rP: [-0.6, -0.2, -0.8], lH: [0.02, 0.06, 0.32], lP: [0.8, -0.6, 0] };
  const list = [
    [T(-0.37), { yaw: 0.02, hip: 0, spY: 0.06, hipX: 0, pitch: 0.26, spX: 0.08, roll: 0, bY: -0.17, bX: 0.02, bZ: 0.06, rH: [-0.14, -0.3, 0.2], rP: [-0.6, -0.5, -0.6], lH: [0.2, -0.38, -0.1], lP: [0.6, -0.2, -0.8], rF: [-0.16, -0.22], rFy: -0.3, lF: [0.14, 0.2], lFy: 0.08, lK: [0.12, 0, 1], flat: 0.9 }],
    [off, { e: 'i', ...onto({ yaw: 0.0, hip: 0.1, spY: -0.06, hipX: 0, pitch: 0.12, spX: 0.02 }, 1, [0.14, 0.16], 0.86, -0.01, 0.12), ...down, R: [0.45, 0.05, 1.4], lF: [0.14, ANK + 0.08, 0.16], flat: 0.5 }],
    [off * 0.45, { yaw: -0.08, hip: 0.16, spY: -0.14, hipX: -0.06, pitch: 0.04, spX: 0.05, bX: C.bX * 0.6 + 0.02, bY: C.bY * 0.6, bZ: C.bZ * 0.6 + 0.06, ...down, R: [1.0, 0.04, 2.1], L: [-0.42, 0.04, 0.5], flat: 0.3 }],
    [0, { e: 'i', ...C, ...down, flat: 0.25 }],
    [stays(land), { e: 'l', ...C, ...down }],
    // (his hips hang low in the knee: he comes down on a bent leg, and goes on down into it at the pace of the fall)
    [opens(land), { yaw: -0.06, hip: 0.1, spY: -0.06, hipX: 0, pitch: 0.05, spX: 0.02, bX: C.bX * 0.4, bY: C.bY * 0.85, bZ: C.bZ * 0.5, R: [1.15, 0.06, 1.6], L: [0.24, 0.05, 0.5], flat: 0.5 }],
    [land, { yaw: -0.04, hip: 0.04, spY: 0, pitch: 0.08, bX: 0.02, bY: c.next ? -0.08 : C.bY * 0.57, bZ: 0.06, ...ARMS.easy, lF: [0.15, 0.18], lFy: 0.1, lK: [0.15, 0, 1], R: [0.75, 0.08, 1.35], flat: 0.8 }],
    [land + T(0.09), { ...LAND, lF: [0.15, 0.18], yaw: -0.1, hip: 0, spY: 0, spX: 0.03, pitch: 0.14, bY: c.next ? -0.13 : -0.21, bX: 0, bZ: 0.05, ...(c.next ? {} : ARMS.easy) }],
  ];
  return { list, flights: F, turns: 0 };
}

/** The kick over backward: a deep crouch, the arms swing him up and over; the right foot rises under the hero's chin as he goes, he
 *  draws in, opens again for the floor and lands on one foot and then the other. */
function flash(c) {
  const T = c.T, off = T(-0.165), top = 0.02, land = T(0.3), F = [flight(off, land)], up0 = heightAt(F, top) / Z, foot = raised(c.at, -up0);
  const C = seat({ yaw: 0, hip: 0, spY: 0, hipX: -0.12, pitch: -1.9, spX: -0.24, roll: 0, hipZ: 0 }, -1, foot, { az: 0, el: 0.5 });
  const tuck = { rH: [-0.04, -0.3, 0.26], rP: [-0.8, -0.5, -0.2], lH: [0.04, -0.3, 0.26], lP: [0.8, -0.5, -0.2] };
  const up = onto({ yaw: 0, hip: 0, pitch: -0.24, hipX: -0.06, roll: 0, hipZ: 0 }, -1, [-0.15, -0.06], 0.825, 0, -0.1); // (both legs behind the push, all of them)
  const list = [
    [-0.46, { yaw: -0.12, hip: 0, spY: 0, pitch: 0.12, spX: 0.02, bY: -0.1, bX: 0, bZ: 0, rH: [-0.12, -0.12, 0.36], rP: [-0.7, -0.7, -0.1], lH: [0.12, -0.12, 0.36], lP: [0.7, -0.7, -0.1], rF: [-0.15, -0.08], lF: [0.15, 0.06], rFy: -0.2, lFy: 0.12, rK: [-0.2, 0, 1], lK: [0.18, 0, 1], hdX: -0.05, hdY: 0.1, flat: 0.95 }],
    [T(-0.265), { yaw: 0, pitch: 0.4, spX: 0.14, bY: -0.3, bZ: -0.05, ...ARMS.swungBack, rF: [-0.15, -0.08], lF: [0.15, 0.06], hdX: -0.3, hdY: 0 }],
    [off, { e: 'i', ...up, bX: 0, bY: up.bY + 0.09, spX: -0.16, ...ARMS.up, rF: [-0.15, ANK + 0.09, -0.06], lF: [0.15, ANK + 0.09, 0.02], hdX: -0.35, flat: 0.4 }],
    // (the free knee goes up first and the right leg swings after it, long, close in front of him until it is as high as the man's belt)
    [off * 0.72, { pitch: -0.5, spX: -0.24, bY: up.bY + 0.05, bZ: up.bZ - 0.1, ...ARMS.up, R: [-0.12, 0.03, 0.12], L: [0.75, 0.08, 1.15], hdX: -0.4, flat: 0.25 }],
    [off * 0.25, { pitch: -1.1, spX: -0.26, hipX: -0.1, bX: C.bX * 0.5, bY: C.bY * 0.5 + 0.06, bZ: C.bZ * 0.6 - 0.14, ...ARMS.up, R: [0.12, 0.03, 0.12], L: [1.45, 0.08, 1.9], hdX: -0.5, flat: 0.25 }],
    [top, { ...C, rH: [-0.3, 0.2, 0.0], rP: [-0.8, 0.1, -0.5], lH: [0.3, 0.2, 0.0], lP: [0.8, 0.1, -0.5], rF: foot, rK: [0, 0, 1], L: [1.45, 0.08, 1.9], hdX: -0.5, flat: 0.2 }],
    [top + 0.05, { pitch: -2.55, spX: -0.1, hipX: 0, bX: C.bX * 0.7, bY: C.bY * 0.8, bZ: C.bZ * 0.6 - 0.04, R: [0.0, 0.05, 0.15], L: [1.5, 0.08, 1.9], hdX: -0.4 }],
    [T(0.15), { pitch: -3.85, spX: 0.24, bX: 0, bY: C.bY * 0.4, bZ: -0.14, ...tuck, R: [1.2, 0.08, 1.6], L: [1.5, 0.08, 1.9], hdX: 0.1, flat: 0.3 }],
    [T(0.235), { pitch: -5.15, spX: 0.2, bY: 0, bZ: -0.1, ...tuck, R: [1.0, 0.08, 1.2], L: [0.85, 0.08, 0.9], hdX: -0.1, flat: 0.5 }],
    [land, { pitch: -TAU + 0.34, spX: 0.12, bX: 0.02, bY: -0.04, bZ: -0.04, rH: [-0.26, -0.24, 0.2], rP: [-0.7, -0.4, -0.5], lH: [0.26, -0.24, 0.2], lP: [0.7, -0.4, -0.5], lF: [0.15, 0.1], lFy: 0.1, lK: [0.2, 0, 1], R: [0.62, 0.1, 1.0], hdX: -0.2, flat: 0.8 }],
    [land + 0.075, { yaw: -0.1, pitch: -TAU + 0.3, spX: 0.08, bX: 0, bY: -0.22, bZ: -0.02, ...(c.next ? {} : ARMS.easy), ...LAND, lF: [0.15, 0.1], hdX: -0.2, hdY: 0.1 }],
  ];
  return { list, flights: F, turns: null, unwind: { pitch: 1 } };
}

/** The cartwheel without a hand, at the hero: a dip over the right foot, the left leg swung up and over him first; that heel comes down
 *  on him, he stands up behind it. (Written for the left heel: it is the one that strikes.) */
function aerial(c) {
  const T = c.T, off = T(-0.2), land = T(0.165), F = [flight(off, land)], up0 = heightAt(F, 0) / Z, foot = raised(c.at, -up0);
  const C = seat({ yaw: 1.42, hip: 0, spY: 0, hipX: 0, pitch: 0.05, spX: 0, spZ: -0.1, roll: 3.5, hipZ: 0 }, 1, foot, { az: 0.02, el: 0.6 });
  const step = [-0.04, 0.36];
  const list = [
    [T(-0.275), { yaw: 1.15, hip: 0.04, spY: 0.1, roll: 0.42, spZ: 0.24, pitch: 0.14, spX: 0.06, bY: -0.13, bX: -0.02, bZ: 0.2, rH: [-0.24, -0.38, 0.12], rP: [-0.7, -0.2, -0.5], lH: [0.36, 0.14, 0.16], lP: [0.7, -0.5, -0.3], rF: step, rFy: 0.4, rK: [-0.2, 0, 1], L: [-0.5, 0.2, 0.3], flat: 0.8 }],
    [off, { ...onto({ yaw: 1.4, hip: 0, spY: 0, roll: 1.2, spZ: 0.12, pitch: 0.08, spX: 0 }, -1, step, 0.86, 0, 0), rH: [-0.4, -0.2, 0.26], rP: [-0.6, -0.45, -0.5], lH: [0.4, 0.12, 0.1], lP: [0.6, -0.5, -0.4], L: [0.0, 0.85, 0.12], rF: [step[0], ANK + 0.08, step[1]], flat: 0.4 }],
    [off * 0.45, { yaw: 1.42, roll: 2.5, spZ: 0, pitch: 0.06, bX: C.bX * 0.5, bY: C.bY * 0.5 + 0.04, bZ: C.bZ * 0.5 + 0.2, rH: [-0.44, 0.0, 0.18], rP: [-0.5, -0.6, -0.5], L: [0.0, 0.95, 0.08], R: [0.1, 0.5, 0.4], flat: 0.2 }],
    [0, { e: 'i', ...C, rH: [-0.36, -0.1, 0.18], rP: [-0.5, -0.6, -0.5], lH: [0.36, -0.08, 0.18], lP: [0.6, -0.5, -0.4], lF: foot, lK: [0.1, 0, 1], R: [0.1, 0.62, 0.3], flat: 0.2 }],
    // (both knees come in as he goes over: at the length of his legs his feet had a metre and more to go in every three frames)
    [0.33 * land, { ...C, roll: 4.2, L: [0.35, 0.8, 0.6], R: [0.3, 0.6, 0.9] }],
    [0.75 * land, { yaw: 1.2, spY: 0, roll: 5.1, spZ: 0.05, pitch: 0.12, spX: 0.05, bX: 0.02, bY: 0, bZ: 0.2, ...ARMS.easy, L: [0.6, 0.7, 0.9], R: [0.6, 0.35, 1.5], flat: 0.6 }],
    [land, { yaw: 1.05, roll: 5.55, pitch: 0.12, bX: 0.03, bY: -0.05, bZ: 0.2, lF: [0.15, 0.3], lFy: 0.7, lK: [0.3, 0, 1], R: [0.85, 0.2, 1.6], flat: 0.8 }],
    [land + 0.06, { yaw: 0.62, spY: 0.2, roll: TAU, spZ: 0, pitch: 0.12, bY: -0.14, bX: 0.03, bZ: 0.06, ...ARMS.woundL, rF: [-0.17, -0.12], rFy: -0.1, rK: [-0.25, 0, 1], lF: [0.15, 0.24], lFy: 0.3, flat: 0.95 }],
  ];
  return { list, flights: F, turns: 0, unwind: { roll: -1 } };
}

/** Kicks one after the other in the air: he leans back from each, one leg out straight while the other knee comes up for the next. */
function bicycle(c) {
  const T = c.T, H = 0.56, first = c.first;
  const rise = curve(first ? [[T(-0.26), [0], 's'], [0, [H], 'o'], [T(0.2), [H - 0.02], 's']] : [[T(-0.2), [H - 0.02], 's'], [0, [H + 0.01], 's'], [T(0.2), [H - 0.02], 's']]);
  const foot = raised(c.at, -H / Z), P = { yaw: 0.08, hip: 0.22, spY: -0.3, hipX: -0.2, pitch: -0.24, spX: 0.08, roll: -0.05, hipZ: 0 };
  const C = seat(P, -1, foot, { az: -0.04, el: 0.2 }), D = seat(P, -1, short(foot), { az: -0.04, el: 0.2 }), other = { rH: [-0.28, -0.22, -0.08], rP: [-0.6, -0.3, -0.8], lH: [0.06, 0.0, 0.36], lP: [0.8, -0.6, 0] };
  const list = [];
  if (first) {
    list.push(
      [T(-0.42), { yaw: 0, hip: 0, spY: 0, pitch: 0.24, spX: 0.08, bY: -0.19, bX: 0.01, bZ: 0.03, ...ARMS.swungBack, rF: [-0.16, -0.16], lF: [0.15, 0.12], rFy: -0.3, lFy: 0.1, rK: [-0.2, 0, 1], lK: [0.18, 0, 1], flat: 0.95 }],
      [T(-0.26), { e: 'i', yaw: 0.02, hip: 0.06, spY: -0.04, pitch: 0.02, spX: 0, bY: 0.03, bZ: 0.08, rH: [-0.2, 0.06, 0.32], rP: [-0.8, -0.5, -0.1], lH: [0.2, 0.0, 0.3], lP: [0.8, -0.5, -0.1], R: [0.95, 0.05, 1.4], lF: [0.14, ANK + 0.07, 0.1], flat: 0.5 }],
    );
  }
  list.push(
    [T(-0.145), { ...D, pitch: -0.16, hip: 0.1, spY: -0.14, hipX: -0.08, ...ARMS.fists, R: [1.55, 0.05, 2.1], L: first ? [0.3, 0.06, 0.9] : [0.75, 0.06, 1.2], flat: 0.3 }],
    [T(-0.065), { e: 'i', ...D, ...other, rF: short(foot), rK: [0, 0.6, 1], L: [0.65, 0.08, 1.6], flat: 0.2 }],
    [T(0.02), { e: 'l', ...C, ...other, rF: foot, rK: [0, 0.6, 1], L: [0.75, 0.08, 1.75], flat: 0.2 }],
    [KICK, { e: 'l', ...C, ...other, R: 'hold', L: [0.85, 0.08, 1.85] }],
    [T(0.17), { ...C, yaw: 0, hip: 0, spY: 0, pitch: -0.14, hipX: -0.1, ...ARMS.fists, R: [0.95, 0.06, 1.45], L: [1.25, 0.06, 2.0], flat: 0.3 }],
  );
  return { list, flights: (s) => Math.max(0, rise(s)[0]), turns: 0, air: H - 0.02 };
}

/** The dropped heel: off the left foot, the right leg swung straight up past his head, the other knee drawn in; the leg comes down in
 *  front of him with all of him behind it. From up there already after kicks in the air. */
function dropHeel(c) {
  const T = c.T, high = c.air || !!c.rise, off = T(-0.36), at = c.at, L = [0.14, -0.06], list = [];
  const rise = c.rise ?? (high ? curve([[T(-0.4), [high], 's'], [off * 0.6, [high + 0.24], 's'], [-0.03, [0], 'i']]) : null);
  if (!high) {
    list.push(
      [T(-0.46), { bY: -0.16, pitch: 0.1, yaw: -0.16, spY: 0, roll: 0, hip: 0, bX: 0.02, bZ: 0.05, spX: 0.04, ...ARMS.swungBack, rF: [-0.17, -0.2], lF: [0.15, 0.14], rFy: -0.35, lFy: 0.1, flat: 0.95 }],
      [off, { e: 'i', bY: 0.03, pitch: -0.04, yaw: -0.08, spY: 0.02, bZ: 0.1, spX: -0.02, R: [1.1, 0.04, 0.7], lF: [0.13, ANK + 0.05, 0.12], lK: [0.1, 0, 1], rH: [-0.24, 0.1, 0.28], rP: [-0.8, -0.3, -0.2], lH: [0.34, -0.14, 0.16], lP: [0.8, -0.4, -0.3], flat: 0.6 }],
    );
  }
  list.push(
    [off * 0.62, { bY: 0.02, pitch: -0.24, yaw: 0, spY: 0, hip: 0, hipX: 0, roll: 0, bX: 0.01, bZ: 0.04, spX: 0.1, R: [2.3, 0.04, 0.12], L: [0.9, 0.1, 1.6], rH: [-0.2, 0.42, 0.12], rP: [-0.9, 0.1, -0.2], lH: [0.42, -0.04, 0.12], lP: [0.7, -0.6, -0.3], flat: 0.3 }],
    [off * 0.42, { bY: 0.02, pitch: -0.2, bZ: 0.02, spX: 0.12, R: [2.32, 0.04, 0.04], L: [0.85, 0.1, 1.5] }],
    [-0.03, { bY: -0.05, pitch: 0.06, bZ: 0.0, R: [1.0, 0.04, 0.05], lF: L, lFy: 0.35, lK: [0.3, 0, 1], flat: 0.9 }],
    [0, { e: 'l', bY: -0.09, pitch: 0.1, yaw: 0, spY: 0, bZ: 0.0, spX: 0.08, rF: at, rFy: -0.08, rK: [0, 0, 1], lF: L, rH: [-0.2, -0.38, 0.04], rP: [-0.7, -0.2, -0.7], lH: [0.3, -0.24, 0.0], lP: [0.8, -0.3, -0.5], flat: 0.9 }],
    [0.09, { e: 'o', bY: -0.15, pitch: 0.12, spX: 0.1, rF: at, lF: L }],
    [T(0.22), { bY: -0.07, pitch: 0.07, spX: 0.03, rF: at, lF: L, rK: [-0.1, 0, 1] }],
  );
  return { list, flights: high ? (s) => (s > -0.03 ? 0 : Math.max(0, rise(s)[0])) : [flight(off, -0.03, 0.95)], turns: 0 };
}

// ================================================================ off a wall (wokenOne.js _wallRun: where his root is)
/** The run at the upright, two steps up its face, the push off it, and from there to the hero with the heel or side-on; without an
 *  upright in reach (`floor`) he plants his feet, turns to the hero and leaps. */
function wall(c) {
  const B = c.beat, heel = B.def.wallBlow === 'heel', s = (u) => B.at(u) - B.impact, W = s(1) - s(0), one = c.I.one, q = W / 1.05, floor = c.I.floor;
  const arm = (r, l, rp = [-0.6, -0.4, -0.7], lp = [0.6, -0.4, -0.7]) => ({ rH: r, rP: rp, ...(one ? {} : { lH: l, lP: lp }) });
  const fore = [-0.06, -0.12, 0.3], aft = [-0.14, -0.36, -0.2], other = ([x, y, z]) => [-x, y, z];
  const run = { yaw: 0, hip: 0, spY: 0, roll: 0, hipX: 0, spX: 0.04, bX: 0, bZ: 0, flat: 0.6 };
  // (three strides over some 3.2 m, on the balls of his feet: a foot that is down stays on its spot while he passes over it)
  const to = 0.42 * q, way = (t) => { const k = Math.min(1, Math.max(0, t / to)); return (3.2 / Z) * k * k * (3 - 2 * k); };
  const down = (t, mid, x) => [x, ANK + 0.06, way(mid * q) - way(t * q)];
  const list = [
    [s(0) + 0.05 * q, { ...run, pitch: 0.2, bY: -0.12, bZ: 0.05, ...arm([-0.12, -0.3, -0.05], other([-0.06, -0.2, 0.2])), R: [-0.1, 0.05, 0.9], lF: down(0.05, 0.075, 0.1), lFy: 0.05, lK: [0.05, 0, 1], flat: 0.6 }],
    [s(0) + 0.1 * q, { ...run, pitch: 0.34, bY: -0.08, hip: 0.12, spY: -0.18, ...arm(aft, other(fore)), R: [0.85, 0.04, 1.35], lF: down(0.1, 0.075, 0.09), lK: [0, 0, 1], flat: 0.4 }],
    [s(0) + 0.165 * q, { ...run, pitch: 0.32, bY: -0.07, hip: 0.1, spY: -0.14, ...arm([-0.1, -0.24, 0.1], other([-0.1, -0.24, 0.1])), rF: down(0.165, 0.2, -0.08), rFy: 0, rK: [0, 0, 1], L: [-0.15, 0.03, 1.5] }],
    [s(0) + 0.2 * q, { ...run, pitch: 0.31, bY: -0.1, hip: 0, spY: 0, ...arm(fore, other(aft)), rF: down(0.2, 0.2, -0.08), L: [0.55, 0.03, 1.9] }],
    [s(0) + 0.235 * q, { ...run, pitch: 0.3, bY: -0.05, hip: -0.1, spY: 0.16, ...arm(fore, other(aft)), rF: down(0.235, 0.2, -0.08), L: [1.05, 0.03, 1.3], flat: 0.4 }],
    [s(0) + 0.285 * q, { ...run, pitch: 0.2, bY: -0.08, hip: -0.1, spY: 0.14, ...arm([-0.12, -0.26, 0.05], other([-0.12, -0.26, 0.05])), R: [-0.2, 0.03, 1.6], lF: down(0.285, 0.33, 0.08), lK: [0, 0, 1], flat: 0.7 }],
    [s(0) + 0.33 * q, { ...run, pitch: 0.1, bY: -0.13, hip: 0, spY: 0, ...arm([-0.16, -0.36, -0.02], [0.16, -0.36, -0.02]), R: [0.65, 0.04, 2.0], lF: down(0.33, 0.33, 0.08) }],
  ];
  let high;
  if (floor) {
    // (no upright: as high as the fight has him (_wallRun's own numbers), off a crouch between his feet and down again where the blow is)
    const t0 = s(TUNING.wall.springAt), t9 = heel ? -0.03 : 0, [top, hit, far] = heel ? [2.6, 0, 3.2 - 1.15] : [1.25, 0.55, 3.2 - 1.4];
    const ease = (k) => k * k * (3 - 2 * k), part = (t) => clamp((t - t0) / (t9 - t0), 0, 1);
    const skip = [flight(s(0) + 0.4 * q, s(0) + 0.545 * q, 1.2)]; // (the last stride is a skip: he turns to the hero in it and is down in his crouch)
    high = (t) => (t < t0 ? heightAt(skip, t) : t > t9 ? hit * Math.max(0, 1 - ((t - t9) / DROP) ** 2) : part(t) < 0.55 ? top * ease(part(t) / 0.55) : top + (hit - top) * ease((part(t) - 0.55) / 0.45));
    // (a foot that still pushes stays on its spot while he goes up and forward over it)
    const toes = (t, x, z, heelUp) => [x, ANK + heelUp - high(t) / Z, z - (far / Z) * ease(part(t))];
    const swung = arm([-0.2, -0.34, -0.3], [0.2, -0.34, -0.3], [-0.6, 0.1, -0.9], [0.6, 0.1, -0.9]);
    list.push(
      [s(0) + 0.37 * q, { ...run, pitch: 0.08, bY: -0.08, bZ: -0.02, ...arm([-0.16, -0.2, 0.14], [0.18, -0.24, 0.1]), R: [1.0, 0.04, 1.5], lF: down(0.37, 0.33, 0.1), lK: [0.05, 0, 1], flat: 0.6 }],
      [s(0) + 0.4 * q, { ...run, pitch: 0.04, bY: -0.02, bZ: -0.03, ...arm([-0.2, -0.12, 0.2], [0.22, -0.14, 0.18]), R: [0.95, 0.04, 1.3], lF: down(0.4, 0.33, 0.1), flat: 0.3 }],
      [s(0) + 0.47 * q, { ...run, pitch: 0.06, spX: 0, bY: -0.02, bZ: -0.02, ...arm([-0.24, -0.1, 0.22], [0.26, -0.1, 0.2]), rF: [-0.15, ANK + 0.02, 0.22], rFy: -0.25, rK: [-0.2, 0, 1], lF: [0.13, ANK + 0.06, -0.14], lFy: 0.15, lK: [0.1, 0, 1], flat: 0.5 }],
      [s(0) + 0.545 * q, { ...run, pitch: 0.18, spX: 0.06, bY: -0.13, bZ: 0.0, ...arm([-0.24, -0.26, -0.04], [0.24, -0.26, -0.04]), rF: [-0.16, ANK, 0.26], lF: [0.13, ANK + 0.05, -0.2], flat: 0.8 }],
      [t0 - 0.035 * q, { ...run, pitch: 0.3, spX: 0.12, bY: -0.25, bZ: 0.02, ...swung, rF: [-0.16, ANK, 0.26], lF: [0.13, ANK + 0.05, -0.2], flat: 0.85 }],
      [t0, { ...run, pitch: 0.2, spX: 0.02, bY: -0.13, bZ: 0.06, ...arm([-0.2, -0.3, 0.06], [0.2, -0.3, 0.06]), rF: toes(t0, -0.16, 0.26, 0.03), lF: toes(t0, 0.13, -0.2, 0.08), flat: 0.6 }],
      [t0 + 0.034 * q, { ...run, pitch: 0.06, spX: -0.04, bY: -0.03, bZ: 0.05, ...arm([-0.18, -0.04, 0.3], [0.2, -0.06, 0.28]), rF: toes(t0 + 0.034 * q, -0.15, 0.26, 0.1), lF: toes(t0 + 0.034 * q, 0.13, -0.2, 0.13), flat: 0.35 }],
      [t0 + 0.055 * q, { ...run, pitch: 0.0, spX: -0.04, bY: 0.0, bZ: 0.04, ...arm([-0.16, 0.12, 0.3], [0.2, 0.0, 0.28]), R: [0.75, 0.06, 1.2], lF: toes(t0 + 0.055 * q, 0.12, -0.2, 0.16), flat: 0.2 }],
    );
  } else {
    // the face of it, before him, and how high he is: he goes up it at a steady pace
    const face = (0.15 + TUNING.radius) / Z - ANK, up = [[s(0) + 0.42 * q, 0], [s(0) + 0.45 * q, 0.09], [s(0) + 0.53 * q, 0.62], [s(0) + 0.655 * q, 1.48]];
    const tail = heel ? [[-0.29 * q, 1.86], [-0.2 * q, 1.9], [-0.03, 0]] : [[-0.27 * q, 1.78], [-0.13 * q, 1.4], [0, 0.55]];
    const rise = curve([...up, ...tail].map(([t, y]) => [t, [y], 's']));
    high = (t) => (!heel && t > 0 ? 0.55 * Math.max(0, 1 - (t / DROP) ** 2) : rise(t)[0]);
    const on = (t, h, x) => [x, (h - high(t)) / Z, face];
    const t1 = s(0) + 0.455 * q, t2 = s(0) + 0.535 * q, t3 = s(0) + 0.575 * q, t4 = s(0) + 0.65 * q;
    list.push(
      [s(0) + 0.375 * q, { ...run, pitch: 0.04, bY: -0.08, ...arm([-0.14, -0.1, 0.24], [0.14, -0.3, 0.05]), R: [1.25, 0.04, 2.05], lF: down(0.375, 0.33, 0.08), flat: 0.6 }],
      [s(0) + 0.42 * q, { ...run, pitch: -0.02, bY: 0.0, bZ: 0.02, ...arm([-0.1, 0.12, 0.34], [0.12, -0.24, 0.1]), R: [1.55, 0.04, 1.8], lF: down(0.42, 0.33, 0.08), flat: 0.3 }],
      // (the right foot on it at his hip's height, he straightens over it; the left one a step higher, and stays till it has pushed him off)
      [t1, { ...run, pitch: -0.08, bY: -0.02, bZ: 0.0, ...arm([-0.1, 0.2, 0.32], [0.14, -0.3, -0.02]), rF: on(t1, 0.98, -0.08), rK: [-0.1, 0.6, 1], L: [-0.2, 0.03, 0.7], flat: 0 }],
      [t2, { ...run, pitch: -0.1, bY: -0.02, bZ: 0.0, ...arm([-0.14, -0.1, 0.16], [0.08, 0.2, 0.32]), rF: on(t2, 0.98, -0.08), rK: [-0.1, 0.6, 1], lF: [0.08, 0.95, face - 0.04], lK: [0.1, 0.6, 1] }],
      [t3, { ...run, pitch: -0.12, bY: -0.03, ...arm([-0.18, -0.3, -0.04], [0.1, 0.18, 0.3]), R: [0.5, 0.06, 1.1], lF: on(t3, 1.62, 0.08), lK: [0.1, 0.6, 1] }],
      [t4, { ...run, pitch: -0.34, spX: -0.08, bY: 0.0, bZ: -0.06, ...arm([-0.3, 0.02, 0.18], [0.3, -0.1, 0.1]), R: [0.95, 0.12, 1.6], lF: on(t4, 1.62, 0.08), lK: [0.1, 0.6, 1] }],
    );
  }
  if (heel) {
    list.push([s(0) + 0.72 * q, { ...run, pitch: 0.06, spX: 0.1, bY: 0, bZ: 0, ...arm([-0.14, 0.2, 0.26], [0.2, -0.02, 0.24]), R: [1.4, 0.1, 1.5], L: [0.7, 0.1, 1.5], flat: 0.3 }]);
    const o = dropHeel({ ...c, rise: (t) => [high(t)] });
    return { ...o, list: [...list, ...o.list] };
  }
  const y0 = high(0) / Z, foot = raised(c.at, 0.55 / Z - y0);
  const C = seat({ yaw: 1.05, hip: 0.14, spY: -0.44, hipX: 0, pitch: 0.02, roll: -0.42, spZ: 0.14, spX: 0, hipZ: 0 }, -1, foot, { az: -0.02, el: 0.06 });
  const guard = arm([-0.3, -0.24, 0.16], [0.06, -0.02, 0.26], [-0.7, -0.6, -0.4], [0.8, -0.6, 0]);
  // (his hips go down in one curve while he unfolds under them, .2 m of it by the time he stands)
  const falls = (t) => C.bY + y0 - 0.2 * (t / DROP) ** 2 - high(t) / Z;
  list.push(
    [s(0) + 0.73 * q, { ...run, yaw: 0.4, spY: -0.2, roll: -0.05, pitch: 0.08, bY: 0, bZ: 0.02, ...arm([-0.1, 0.1, 0.3], [0.14, -0.02, 0.26]), R: [1.6, 0.25, 2.1], L: [0.6, 0.1, 1.5], flat: 0.3 }],
    [-0.12 * q, { yaw: 0.86, hip: 0.1, spY: -0.34, roll: -0.26, spZ: 0.08, pitch: 0.04, bX: C.bX * 0.7, bY: C.bY * 0.7, bZ: C.bZ * 0.7 + 0.05, ...ARMS.fists, R: [1.75, 0.35, 2.35, 0], L: [1.0, 0.12, 2.0], flat: 0.25 }],
    [-0.01, { e: 'l', ...C, ...guard, rF: foot, rK: [-0.2, 0.3, 1], L: [1.25, 0.14, 2.2], flat: 0.2 }],
    [KICK * 0.7, { e: 'l', ...C, ...guard, R: 'hold', L: [1.1, 0.14, 1.9] }],
    [0.1, { e: 'l', yaw: 0.88, hip: 0.1, spY: -0.35, roll: -0.31, spZ: 0.1, pitch: 0.04, bX: C.bX * 0.8, bY: falls(0.1), bZ: C.bZ * 0.85, R: [1.45, 0.24, 1.3], L: [0.75, 0.12, 1.3], flat: 0.3 }],
    [0.15, { e: 'l', yaw: 0.68, hip: 0.07, spY: -0.24, roll: -0.17, spZ: 0.05, pitch: 0.06, bX: C.bX * 0.5, bY: falls(0.15), bZ: C.bZ * 0.6, R: [1.25, 0.2, 1.6], L: [0.36, 0.08, 0.74], flat: 0.5 }],
    [DROP, { e: 'l', yaw: 0.44, hip: 0.02, spY: -0.11, roll: -0.05, spZ: 0, pitch: 0.08, bX: 0.02, bY: falls(DROP), bZ: 0.06, ...ARMS.easy, lF: [0.12, 0.14], lFy: 0.3, lK: [0.15, 0, 1], R: [0.9, 0.18, 1.4], flat: 0.8 }],
    [0.3, { ...LAND, yaw: 0.0, hip: 0, spY: 0, roll: 0, pitch: 0.12, bY: -0.17, bX: 0, bZ: 0.05, ...ARMS.easy }],
  );
  return { list, flights: (t) => Math.max(0, high(t)), turns: 0 };
}

// ================================================================ which one, and how long it has
/** [from the last key of the blow before to its contact (after the same kick of the other side), from there to its own last key] (s),
 *  as each is best. */
const NOM = {
  cross: [0.26, 0.19], hook: [0.26, 0.19], backfist: [0.26, 0.19], palm: [0.3, 0.2], double: [0.3, 0.2], elbow: [0.28, 0.2], spinFist: [0.28, 0.2],
  front: [0.27, 0.31], round: [0.28, 0.32], spinBack: [0.34, 0.33], tornado: [0.38, 0.245, 0.29], dropHeel: [0.47, 0.22], butterfly: [0.55, 0.255, 0.32],
  flying: [0.36, 0.29], flyKnee: [0.38, 0.26], flash: [0.46, 0.375], aerial: [0.3, 0.215], bicycle: [0.42, 0.17, 0.2],
  side: [0.3, 0.32], sweep: [0.5, 0.46], burst: [0.3, 0.2], wall: [0.6, 0.3],
};
/** … and how long before its contact its own first key is; after the same kick of the other side. */
const FIRST = {
  cross: 0.17, hook: 0.17, backfist: 0.17, palm: 0.17, double: 0.17, elbow: 0.18, spinFist: 0.27, front: 0.27, round: 0.28, spinBack: 0.33, tornado: 0.37, dropHeel: 0.46, butterfly: 0.55,
  flying: 0.34, flyKnee: 0.37, flash: 0.46, aerial: 0.275, bicycle: 0.42, side: 0.3, sweep: 0.5, burst: 0.2, wall: 0.6,
}, LINKED = { tornado: 0.29, butterfly: 0.265, bicycle: 0.145 };
const JOIN = 0.08; // s at the least from where one blow goes home to where the next is wound up: his arms and his chest go there, they are not put there
const MAKE = { cross: hand, hook: hand, backfist: hand, palm: hand, double: hand, elbow, spinFist, front, round, spinBack, tornado, dropHeel, butterfly, flying, flyKnee, flash, aerial, bicycle, side, sweep, burst, wall };
const KICKS = /^(front|round|side|spinBack)$/, FROM_HOLD = new Set(['cross', 'hook', 'backfist', 'palm', 'double', 'elbow', 'burst']);
const kindOf = (b) => {
  const d = b.def, part = d.part ?? '';
  if (b.feint) return null;
  if (d.wallBlow) return 'wall';
  if (d.flurry) return d.flurry.kind === 'kicks' ? null : 'burst';
  if (MAKE[d.blow]) return d.blow;
  if (/^elbow/.test(part)) return 'elbow';
  if (/^knee/.test(part) && d.dash) return 'flyKnee';
  const k = d.keys && contactOf(d.keys);
  return k && /^fist/.test(part) && Math.abs(k[1].yaw ?? 0) > 4 ? 'spinFist' : null;
};
const isLeft = (b, kind) => {
  const d = b.def, p = d.part ?? '';
  if (kind === 'burst') {
    const k = contactOf(d.keys)?.[1];
    return !!k && k.lH[2] > k.rH[2] + 0.1;
  }
  return kind === 'aerial' ? /R$/.test(p) : p === 'palms' ? !!d.mo?.left : /L$/.test(p);
};

// (one hand behind his back: a blow of the other side's string is thrown with the hand he has, to where a right one goes)
const ONE = { cross: [0.0, 1.21, 0.72], hook: [0.02, 1.2, 0.66], backfist: [-0.02, 1.24, 0.7], palm: [0.02, 1.24, 0.74], double: [0.0, 1.2, 0.72] };
const kept = (k) => ({ lH: onChest(k, [-0.16, -0.36, -0.215]), lP: onChest(k, BEHIND.lP) });

/** Every beat without keys of its own in `MOVES_D` (makeRealise's `drawn.each`). */
function each(I, old, b, beats) {
  const i = beats.indexOf(b), pb = beats[i - 1], nb = beats[i + 1], kind = kindOf(b), at = contactOf(old);
  if (!kind || !at) return null;
  const hands = (x) => I.one && !!ONE[x], sideOf = (x, kx) => !hands(kx) && isLeft(x, kx), bare = hands(kind) && isLeft(b, kind);
  const left = sideOf(b, kind), nom = NOM[kind], pk = pb && kindOf(pb), nk = nb && kindOf(nb), other = nk && sideOf(nb, nk) !== left;
  const chain = !!pk && pk === kind && sideOf(pb, pk) !== left;
  // the time to either side is shared between the two blows it lies between
  const need = (k, linked) => (linked && NOM[k][2]) || NOM[k][0];
  const lasts = (x) => x?.def.flurry?.dur ?? 0; // (a string's own time: its blows keep their clock)
  const before = pb ? b.impact - pb.impact - lasts(pb) - GAP : b.impact - 0.02, after = nb ? nb.impact - b.impact - lasts(b) - GAP : Infinity;
  const pre = Math.min(1, before / (need(kind, chain) + (pb ? (pk ? NOM[pk][1] : (pb.F ?? 0.2) + 0.02) : 0)));
  const post = nb ? Math.min(1, after / (nom[1] + (nk ? need(nk, nk === kind && other) : 0.7 * nb.W))) : 1;
  // (from this contact, or the last of a string, to where the next blow is wound up)
  // (a hand is there sooner when it is held back a while: its bait's hold)
  const first = !nk ? 0 : Math.max(((nk === kind && other && LINKED[nk]) || FIRST[nk]) * Math.min(1, after / (need(nk, nk === kind && other) + nom[1])), FROM_HOLD.has(nk) ? (nb.H || 0) + 0.14 : 0);
  const wound = !nb ? Infinity : after + GAP - (nk ? first : 0.7 * nb.W);
  const was = DONE.get(pb), from = { ...I.G, ...(was?.pose ?? {}) }, k = left ? flip(at[1]) : at[1], part = b.def.part ?? '', striker = kind === 'aerial' ? 1 : -1;
  const c = {
    I, beat: b, kind, left, first: !pb, chain, from: left ? flip(from) : from, air: was?.air ?? 0,
    next: !nb ? null : !nk ? 'on' : nk === kind && other && !KICKS.test(kind) ? 'other' : KICKS.test(kind) && KICKS.test(nk) ? (other ? 'kickL' : nk === 'spinBack' && after > 0.55 ? 'on' : 'again') : 'on',
    T: (s) => (s < 0 ? s * pre : s * post),
    goes: (s) => Math.max(HOLD + 0.03, Math.min(s * post, wound - JOIN)), // (a hand's follow-through)
    old: (u) => {
      const at = old.reduce((x, y) => (Math.abs(y[0] - u) < Math.abs(x[0] - u) ? y : x))[1];
      return left ? flip(at) : at;
    },
    at: /^foot/.test(part) ? footOf(k, b, striker) : null, knee: /^knee/.test(part) ? raised(kneeAt(k, -1), liftOf(b.def)) : null,
    hand: bare ? ONE[kind] : k.rH ? handAt(k, -1) : null, elbow: k.rH ? elbowAt(k, -1) : null, free: k.lH ? handAt(k, 1) : null,
  };
  if (kind === 'wall') WALLS.set(b, { I, old });
  const o = MAKE[kind](c);
  let list = left ? o.list.map(([s, p]) => [s, flip(p)]) : o.list;
  const end = Math.max(...list.map(([s]) => s));
  if (I.one) {
    let now = from;
    list = list.slice().sort((x, y) => x[0] - y[0]).map(([s, p]) => [s, { ...p, ...kept((now = { ...now, ...p })) }]);
  }
  let keys = fly(list, { from, flights: o.flights ?? [], turns: o.turns ? (left ? -o.turns : o.turns) : o.turns, dt: o.sparse ? 9 : 1 / 40 });
  if (o.unwind) keys = unwind(keys, end, Object.fromEntries(Object.entries(o.unwind).map(([f, n]) => [f, left && f !== 'pitch' ? -n : n])));
  // (what the next one starts from: every field as the last of these keys has it; a leg still in the air by its joints)
  const pose = {}, last = list.reduce((a, x) => (x[0] >= a[0] ? x : a))[1];
  for (const [, p] of keys) for (const [f, v] of Object.entries(p)) if (f !== 'e' && f !== 's' && f !== 'up') pose[f] = v;
  for (const f of ['R', 'L']) if (Array.isArray(last[f])) pose[f] = last[f];
  DONE.set(b, { pose, air: o.air ?? 0 });
  return keys.map(([s, p]) => [uOf(b, s), p]);
}

// ================================================================ what the realiser asks
/** makeRealise's `drawn` for a phase (0, 1, 2) or phase 1's second gear (3); `one`: his left hand is behind his back. */
export function drawnFor(i, one = false) {
  const I = { D: SETS_D[i], G: GUARDS_D[i], one, i };
  const moves = {};
  for (const [name, m] of [MOVES_D, SOURCE_D, FALL_D].flatMap(Object.entries)) {
    const { beats, recovery } = Array.isArray(m) ? { beats: m } : m;
    moves[name] = { beats: beats.map((f) => (...a) => f(I, ...a)) };
    if (recovery) moves[name].recovery = (...a) => recovery(I, ...a);
  }
  return { set: () => I.D, each: (old, b, beats, phase) => each(I, old, b, beats, phase), moves };
}

/** Borrowed Wall with no upright in reach (wokenOne.js _wallPick): what the body he is drawn with plays instead of the run up it. */
export function offTheFloor(A) {
  const b = A.beats.find((x) => x.def.wall), was = b && WALLS.get(b);
  if (was && A.clip.drawn) relaid(A, [[was.I, b, each({ ...was.I, floor: true }, was.old, b, A.beats)]]);
}
const WALLS = new WeakMap();

/** His reaction clips and the entrance as he is drawn (twin.js hangTwins): `old` gives the key he ships with. Those of his own that
 *  are posed anew are drawnFall.js's; all of them go out from his drawn guard. */
export function drawnClip(i, name, clip, old) {
  const keys = CLIPS_D[name] ? CLIPS_D[name](GUARDS_D[i], clip.keys) : clip.keys.map(([t, k]) => [t, old(k)]);
  const c = SETS_D[i].compileClip(keys.map(([t, k]) => ({ t, ...k })), clip.dur, { hold: !!clip.hold });
  if (keys.some(([, k]) => k.up > 0)) c.up = keys.map(([t, k]) => [t, k.up ?? 0]); // (how high he is drawn, m: drawnBody.js)
  return c;
}

/** The guard and the walk he is drawn with (kit.drawnPoses): `set` as poses.js posesOf counts them (4: phase 1 with both hands). */
export const drawnSet = (set) => SETS_D[set === 4 ? 3 : Math.min(2, Math.max(0, (set | 0) - 1))];
