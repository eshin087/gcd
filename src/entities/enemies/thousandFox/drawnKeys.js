import { DIM } from '../../player/heroDims.js';
import { createDuelPoses } from '../duelist/poses.js';
import { chamber, contactOf, mix, room } from '../duelist/drawnParts.js';
import { X } from '../ascendant/moves.js';
import { GUARD } from './poses.js';

// WEN YAO AS HE IS DRAWN (`?anatomy=poses`; duelist/twin.js, ADR-boss-anatomy): his own keys for the eye. The fight is read off
// moves.js (Tian Lei's builders); what stands here plays on the same clock, and the hand or foot that strikes is where it was at
// every contact. A fox: he waits loose and light, gathers low, is let go like a spring (hips first, the paw last) and comes down soft.
//
//   punches    landed with both feet under him and both knees bent. He sits back over the rear leg, the hips go first, the rear foot
//              is over on its ball a long pace behind
//   kicks      a leg lifted from the hip. The knee is drawn up first, the foot snaps out of it, is folded back and set down
//   leaps      were his stance carried through the air: a crouch, a push off both feet, the legs drawn up, the reach, a landing
//   the sweep  stood at its contact with the leg out to his own right. A long low stance, the leg goes round past the hero as it lands
//   kneels     changed legs on the way: down on the knee that is behind anyway

const { F, mirror } = X;
const ANK = DIM.ankle, TAU = Math.PI * 2;
const D = createDuelPoses(GUARD, { breath: { k: 1.1, period: 3.4 } });

const lim = (v, m) => Math.max(-m, Math.min(m, v));
/** A whole pose; the eyes stay on the hero whatever the hips and the chest do. */
const K = (p) => {
  const o = F(p);
  if (p.hdY === undefined) o.hdY = lim(-((p.yaw ?? 0) + (p.hip ?? 0) + (p.spY ?? 0)) * 0.88, 1.15);
  if (p.hdX === undefined) o.hdX = lim(0.02 - ((p.pitch ?? 0) + (p.spX ?? 0)) * 0.55, 0.7);
  return o;
};
export { K as pose };
/** The old contact, with what is mended on it (never the limb that strikes, nor what carries it there). */
const hitOf = (old, p = {}) => ({ ...contactOf(old)[1], ...p });

// ---------------------------------------------------------------- punches
const REAR = { rF: [-0.2, -0.3], lF: [0.18, 0.22], rFy: -0.75, lFy: 0.15, rK: [-0.45, 0, 0.9], lK: [0.22, 0, 1] };
const LOAD = K({ yaw: -0.48, hip: -0.05, bY: -0.17, bZ: -0.04, pitch: 0.06, rH: [0.02, -0.14, 0.12], rP: [-0.8, -0.5, -0.5], lH: [0.03, 0, 0.43], lP: [0.7, -0.7, 0.05], ...REAR, rF: [-0.19, -0.25] });
const PUNCH = {
  cross: {
    coil: K({ yaw: -0.68, hip: -0.14, spY: -0.12, bY: -0.25, bZ: -0.11, pitch: 0.05, roll: 0.04, spX: 0.05, rH: [-0.06, -0.06, 0.03], rP: [-0.75, -0.25, -0.75], lH: [0.05, 0.01, 0.45], lP: [0.7, -0.6, 0], ...REAR }),
    lead: { rP: [-0.8, -0.25, -0.6], lH: [0.04, 0.02, 0.34], lP: [0.7, -0.6, -0.2] },
    hit: { hip: 0.26, spY: 0.02, rF: [-0.16, -0.46], lF: [0.19, 0.4], rFy: 0.1, lFy: 0.18, rK: [-0.05, -0.1, 1], lK: [0.22, 0, 1] },
    thru: { bZ: 0.05, yaw: 0.08 },
  },
  hook: {
    coil: K({ yaw: -0.72, hip: -0.12, spY: -0.14, bY: -0.27, bZ: -0.08, pitch: 0.06, roll: 0.08, spX: 0.05, rH: [-0.3, -0.04, 0.05], rP: [-0.9, 0, -0.5], lH: [0.04, 0.06, 0.38], lP: [0.7, -0.6, 0], ...REAR }),
    lead: { rP: [-0.9, 0.25, -0.2], lH: [0.02, 0.08, 0.28], lP: [0.7, -0.6, -0.2] },
    hit: { hip: 0.26, spY: 0.08, rF: [-0.2, -0.4], lF: [0.2, 0.32], rFy: 0.35, lFy: 0.3, rK: [0.02, -0.1, 1], lK: [0.25, 0, 1] },
    thru: { yaw: 0.22, bZ: 0.02 },
  },
  uppercut: {
    coil: K({ yaw: -0.5, hip: -0.16, spY: -0.1, bY: -0.31, bZ: -0.06, pitch: 0.16, roll: 0.14, spX: 0.1, rH: [-0.02, -0.4, 0.1], rP: [-0.8, -0.4, -0.4], lH: [0.02, 0.08, 0.34], lP: [0.7, -0.6, 0], ...REAR, rF: [-0.24, -0.26], lF: [0.22, 0.26], rK: [-0.5, 0, 0.9], lK: [0.4, 0, 0.9] }),
    lead: { rP: [-0.8, -0.5, 0], lH: [0.02, 0.06, 0.3] },
    hit: { hip: 0.2, spY: -0.06, rF: [-0.17, -0.24], lF: [0.19, 0.2], rFy: 0.1, lFy: 0.2, flat: 0.8 },
    thru: { bY: 0.02, yaw: 0.12 },
  },
  backfist: {
    coil: K({ yaw: 0.52, hip: 0.12, spY: 0.16, bY: -0.24, bZ: -0.06, pitch: 0.08, spX: 0.06, rH: [0.34, 0.04, 0.12], rP: [-0.5, 0.1, 0.7], lH: [0.04, -0.12, 0.32], lP: [0.8, -0.5, 0], rF: [-0.2, -0.2], lF: [0.2, 0.22], rFy: -0.3, lFy: 0.4 }),
    lead: { rP: [-0.7, 0.2, 0.4], lH: [0.04, -0.06, 0.28] },
    hit: { hip: -0.16, spY: 0.04, rF: [-0.2, -0.32], lF: [0.2, 0.4], rFy: -0.6, lFy: 0.15, lK: [0.25, 0, 1] },
    thru: { yaw: -0.14, bZ: 0.02 },
  },
  palm: {
    coil: K({ yaw: -0.74, hip: -0.14, spY: -0.12, bY: -0.3, bZ: -0.14, pitch: 0.02, roll: 0.02, spX: 0.02, rH: [-0.07, -0.26, -0.03], rP: [-0.75, -0.2, -0.75], lH: [0.05, 0.03, 0.45], lP: [0.7, -0.6, 0], ...REAR, rF: [-0.2, -0.46], lF: [0.18, 0.24], rK: [-0.55, 0, 0.85] }),
    lead: { rP: [-0.8, -0.3, -0.6], lH: [0.02, -0.02, 0.34] },
    hit: { rF: [-0.2, -0.46], lF: [0.2, 0.56], lH: [0, -0.14, 0.14], lP: [0.8, -0.3, -0.6] },
    thru: { bZ: 0.04, bY: -0.02 },
  },
};
const TRUNK = ['yaw', 'hip', 'spY', 'roll', 'pitch', 'spX', 'bX', 'bY', 'bZ'], FEET = ['rF', 'lF', 'rFy', 'lFy', 'rK', 'lK'];
/** The body `k` of the way from the wind-up to the blow: a turn that starts slow. (bossBody.js reads the hips 0.13 s ahead of the hand, the chest
 *  0.06 s, and winds them up and lets them go on its own on top: hips keyed to lead as well went, stood and went again.) */
function carried(a, b, k = 0.35) {
  const o = {};
  for (const f of TRUNK) if (a[f] !== undefined && b[f] !== undefined) o[f] = a[f] + (b[f] - a[f]) * k;
  return o;
}
/** A blow of the hand: back over the rear leg, the hips, the fist; through, and home. */
function punched(old, b, kind, left, beats) {
  const T = PUNCH[kind], m = left ? mirror : (p) => p, cock = b.def.cock ?? 0.76, e = room(b, 0.3, 0.55), h = left ? 'lH' : 'rH';
  const was = old.filter(([u]) => u <= cock + 1e-6).pop()?.[1] ?? old[0][1], coil = mix(was, m(T.coil), 0.45 + 0.55 * e);
  const hit = { ...hitOf(old, m(T.hit)), e: 'l' }, end = old.filter(([u]) => u > 1).pop()?.[1] ?? hit;
  const push = m(T.thru), thru = { ...hit, e: 'o' };
  for (const f in push) thru[f] = (hit[f] ?? 0) + push[f];
  // (in a string he stays in the stance the blows are thrown from)
  for (const f of FEET) if (hit[f] !== undefined && coil[f] !== undefined) coil[f] = mix({ v: hit[f] }, { v: coil[f] }, b.def.flit ? 0 : e).v;
  const lead = { ...coil, ...m(T.lead), ...carried(coil, hit) };
  for (const f of FEET) lead[f] = hit[f];
  // (the foot behind turns on its ball with the hips, not before them)
  for (const f of left ? ['lFy', 'lK'] : ['rFy', 'rK']) if (hit[f] !== undefined && coil[f] !== undefined) lead[f] = mix({ v: coil[f] }, { v: hit[f] }, 0.45).v;
  if (hit[h] && coil[h]) lead[h] = coil[h].map((v, i) => v + (hit[h][i] - v) * 0.4);
  // (after a round kick: its leg comes down ahead of him as he goes in, and the other one steps past it to lead)
  const down = !left && beats[beats.indexOf(b) - 1]?.def.mo?.kind === 'round' ? [[cock * 0.6, { ...mix(was, coil, 0.55), rF: [-0.16, 0.06], rFy: -0.3 }]] : [];
  return [
    [cock * 0.45, { ...m(LOAD), gather: true }],
    ...down,
    [cock, coil],
    [cock + (1 - cock) * 0.5, lead],
    [1, hit],
    [1.45, thru],
    [2, { ...mix(thru, m(LOAD), 0.45), bY: Math.min(-0.16, thru.bY + 0.03), rH: end.rH, lH: end.lH }],
  ];
}

// ---------------------------------------------------------------- kicks
const HANDS_UP = { rH: [0.1, 0.02, 0.22], lH: [0.0, 0.08, 0.34], rP: [-0.8, -0.6, -0.2], lP: [0.8, -0.6, -0.1] };
/** The foot's place in the old keys at `u` (three numbers). */
function footAt(old, f, u) {
  const three = (v) => (v.length === 2 ? [v[0], ANK, v[1]] : v), K0 = old.filter(([, k]) => k[f]), i = K0.findIndex(([t]) => t >= u);
  if (i <= 0) return three(K0[i < 0 ? K0.length - 1 : 0][1][f]);
  const [a, p] = K0[i - 1], [c, q] = K0[i], k = (u - a) / (c - a), P0 = three(p[f]), Q0 = three(q[f]);
  return P0.map((v, n) => v + (Q0[n] - v) * k);
}
/** The round kick (his right leg): on to the front foot, which turns out; the knee up and across; the shin comes out of it with the hips held
 *  back, and the hips carry the open leg the last of the way (the blow is held where it first touches: a shin still on its way out was held
 *  there folded). It hangs, folds again and only then comes down. */
function rounded(old, b, beats) {
  const cock = b.def.cock ?? 0.68, hit = hitOf(old, { e: 'l', lF: [0.1, -0.02], roll: -0.4 }), at = hit.rF, rest = 1 - cock, u3 = cock + rest * 0.78;
  const load = K({ yaw: -0.3, bY: -0.26, bZ: 0.02, pitch: 0.12, ...HANDS_UP, rF: [-0.2, -0.32], lF: [0.12, 0.08], rFy: -0.6, lFy: 0.7, rK: [-0.3, 0, 1], lK: [0.4, 0, 0.9] });
  const up = K({ yaw: 0.45, hip: 0.05, bY: -0.12, bZ: -0.04, roll: -0.16, pitch: 0.02, rH: [0, -0.1, 0.14], lH: [0, 0.09, 0.32], rP: [-0.9, -0.35, -0.35], lP: [0.8, -0.55, -0.05], lF: [0.1, -0.02], lFy: 1.1, lK: [0.4, 0, 0.9], flat: 0.9 });
  const c1 = chamber(up, -1, at, { kind: 'round', up: 0.1, fold: 1.0, out: 0.7 });
  const over = { ...hit, yaw: hit.yaw - 0.26, roll: -0.3, bZ: -0.08, e: 's' }, c2 = chamber(over, -1, at, { kind: 'round', up: 0.1, fold: 1.55, out: 0.4 }), c3 = chamber(hit, -1, at, { kind: 'round', up: 0.05, fold: 1.2, out: 0.25 });
  const arms = { rH: [-0.16, -0.24, 0.02], rP: [-0.9, -0.1, -0.5], lH: [-0.02, 0.1, 0.3], lP: [0.8, -0.5, 0] }, open = footAt(old, 'rF', u3 + rest * 0.04);
  const back = [[2, { ...hit, ...HANDS_UP, yaw: 0.95, roll: -0.2, bY: -0.12, rF: c3.foot, rK: c3.knee, e: 's' }]];
  if (beats[beats.length - 1] === b) back.push([2.7, K({ yaw: 0.35, bY: -0.17, bZ: 0.02, pitch: 0.08, ...HANDS_UP, rF: [-0.2, -0.16], rK: [-0.3, 0, 1], lF: [0.12, 0.06], rFy: -0.2, lFy: 0.7, lK: [0.4, 0, 0.9] })]);
  return [
    [cock * 0.55, { ...load, gather: true }],
    [cock, { ...up, rF: c1.foot, rK: c1.knee }],
    [cock + rest * 0.38, { ...over, ...arms, rF: c2.foot, rK: c2.knee }],
    [u3, { ...hit, ...arms, yaw: hit.yaw - 0.08, bZ: -0.1, rF: open, e: 's' }],
    [1, { ...hit, ...arms }],
    [1.5, { ...hit, ...arms, e: 'o', yaw: hit.yaw + 0.05 }],
    ...back,
  ];
}

/** The knee (his right): both hands take hold high and pull down as it comes up; he is over the ball of the other foot. */
function kneed(old, b) {
  const cock = b.def.cock ?? 0.68, hit = hitOf(old, { e: 'i' });
  const reach = K({ yaw: -0.22, bY: -0.17, bZ: 0.02, pitch: 0.06, rH: [0.06, 0.14, 0.46], lH: [-0.02, 0.14, 0.48], rP: [-0.8, -0.4, 0], lP: [0.8, -0.4, 0], rF: [-0.18, -0.3], lF: [0.15, 0.12], rFy: -0.3, lFy: 0.25, rK: [-0.2, 0, 1], lK: [0.3, 0, 1] });
  return [
    [cock, reach],
    [1, { ...hit, lF: [0.13, 0.02], pitch: -0.12, spX: 0.12, flat: 0.75 }],
    [1.35, { ...hit, lF: [0.13, 0.02], pitch: -0.12, spX: 0.12, e: 'o', bY: hit.bY + 0.02, flat: 0.75 }],
    [2, K({ yaw: -0.2, bY: -0.17, pitch: 0.04, rH: [0.08, -0.1, 0.24], lH: [0.02, -0.02, 0.36], rF: [-0.17, -0.12], lF: [0.15, 0.08], rFy: -0.4, lFy: 0.2 })],
  ];
}

// ---------------------------------------------------------------- leaps
// (heights are over his own root, which the fight carries: a foot drawn up 0.3 m is 0.3 m nearer his hips; and with the hands over
// his head the layer behind the blow, bossBody.js `chain`, leans him back 20 degrees more than the key says: they lean him on)
const CROUCH = { yaw: -0.08, bY: -0.42, bZ: -0.02, pitch: 0.34, spX: 0.18, rF: [-0.2, -0.16], lF: [0.19, 0.12], rFy: -0.3, lFy: 0.2, rK: [-0.35, 0, 1], lK: [0.35, 0, 1], flat: 0.75 };
const PUSH = { yaw: -0.04, bY: 0.02, bZ: 0.08, pitch: 0.24, spX: -0.02, rF: [-0.16, -0.22], lF: [0.15, -0.04], rFy: -0.15, lFy: 0.1, rK: [-0.1, 0, 1], lK: [0.1, 0, 1], flat: 0.3 };
const TUCK = { bY: -0.02, bZ: 0.02, pitch: 0.12, rF: [-0.13, 0.36, -0.3], lF: [0.15, 0.5, 0.1], rK: [-0.25, -0.1, 1], lK: [0.25, 0.5, 1], flat: 0.2, rFy: -0.1, lFy: 0.1 };
/** On the way up the legs still trail out of the push; they are drawn up as he hangs. */
const RISE = { ...TUCK, bY: 0, pitch: 0.24, rF: [-0.14, 0.13, -0.38], lF: [0.15, 0.27, 0], rK: [-0.2, -0.1, 1], lK: [0.2, 0.2, 1], flat: 0.1 };
/** Off both feet, or out of a run off one: the right foot set down ahead of him, he sinks over it with the left leg folded under him, and
 *  the left knee goes up first. */
const BOTH = { crouch: CROUCH, push: PUSH, rise: RISE };
const ONE = {
  crouch: { yaw: 0, bY: -0.33, bZ: 0.02, pitch: 0.22, spX: 0.12, rF: [-0.1, 0.17], lF: [0.1, 0.34, -0.2], rFy: 0, lFy: 0, rK: [-0.12, 0.1, 1], lK: [0.12, 0.1, 1], flat: 0.9 },
  push: { ...PUSH, bY: 0.03, bZ: 0.13, pitch: 0.16, rF: [-0.11, 0.05], lF: [0.13, 0.5, 0.2], rFy: 0, lFy: 0, lK: [0.12, 0.7, 0.8] },
  arms: [{ rH: [0, -0.46, 0.04], lH: [0, -0.46, 0.04] }, { rH: [0.03, -0.14, 0.42], lH: [-0.03, -0.14, 0.42] }], // (they come forward with the knee)
  rise: { ...RISE, rF: [-0.13, 0.1, -0.4], lF: [0.14, 0.46, 0.14], lK: [0.15, 0.6, 0.9] },
};
const REACH = { rF: [-0.2, 0.2, -0.16], lF: [0.2, 0.14, 0.34], rK: [-0.3, 0.1, 1], lK: [0.3, 0.3, 1], flat: 0.5, rFy: -0.35, lFy: 0.2 };
const SWING = { rH: [-0.02, -0.42, -0.14], lH: [0.02, -0.42, -0.14], rP: [-0.4, 0, -1], lP: [0.4, 0, -1] };
/** … and by the push they are out in front of his chest. */
const SCOOP = { rH: [0.03, -0.02, 0.45], lH: [-0.03, -0.02, 0.45], rP: [-0.75, -0.5, -0.3], lP: [0.75, -0.5, -0.3] };
const OVERHEAD = { rH: [0.17, 0.44, -0.14], lH: [-0.17, 0.44, -0.14], rP: [-0.75, 0.6, 0.2], lP: [0.75, 0.6, 0.2] };
/** When the hold in a beat's wind-up ends, seconds from its contact (null: none worth a key). A held tell repeats its cocked pose there
 *  (realise.js): in the air, where no layer behind the blow moves him, he hung like a picture. A key of its own (`s`) lets it draw on. */
const letGo = (b) => (b.H > 0.04 ? -(1 - (b.def.cock ?? 0.8)) * b.W : null);
/** Both fists brought down out of the air: `up` when he leaves the floor (u), `top` when he hangs over the hero with the fists over his
 *  head; from there they are drawn on behind it, the knees with them, until he is let go. `wait` keys for the time before the crouch,
 *  `off` how he leaves the floor, `aloft` arms that carry something up. */
function hammered(old, b, { up, top, wait = null, crouch = up * 0.62, off = BOTH, aloft = null }) {
  const hit = hitOf(old, { rF: [-0.26, -0.34], lF: [0.26, 0.36], rFy: -0.45, lFy: 0.25, e: 'l' }), s = letGo(b);
  const high = K({ ...TUCK, rF: [-0.13, 0.32, -0.32], lF: [0.15, 0.47, 0.08], pitch: 0.2, spX: -0.05, rH: [0.13, 0.5, 0.04], lH: [-0.13, 0.5, 0.04], rP: [-0.8, 0.4, 0.1], lP: [0.8, 0.4, 0.1], ...aloft, hdX: 0.06 });
  const bow = K({ ...TUCK, rF: [-0.13, 0.46, -0.24], lF: [0.16, 0.57, 0.15], bZ: -0.02, pitch: 0.14, spX: -0.2, ...OVERHEAD, rH: [0.17, 0.4, -0.2], lH: [-0.17, 0.4, -0.2], hdX: 0.2 });
  // (the fists meet the hero before they are all the way down, and the blow's freeze holds him there: his feet are on the floor before that)
  const at = top + (1 - top) * 0.55, reach = { ...K({ ...REACH, bY: -0.1, pitch: 0.24, spX: 0.06, rH: [0.15, 0.4, 0.26], lH: [-0.15, 0.4, 0.26], rP: OVERHEAD.rP, lP: OVERHEAD.lP }), e: 'i' };
  return [
    ...(wait ?? []),
    [crouch, K({ ...off.crouch, ...SWING, ...off.arms?.[0], ...aloft })],
    [up, K({ ...off.push, ...SCOOP, ...off.arms?.[1], ...aloft })],
    [up + Math.min((top - up) * 0.5, 0.12 / b.W), K({ ...off.rise, spX: 0.02, rH: [0.1, 0.4, 0.3], lH: [-0.1, 0.4, 0.3], rP: [-0.8, 0.3, 0], lP: [0.8, 0.3, 0], ...aloft })],
    ...(s === null ? [[up + (top - up) * 0.62, high], [top, bow]] : [[top, high], [top, { ...bow, s }]]),
    [at, reach],
    [at + (1 - at) * 0.2, { ...mix(reach, hit, 0.2), rF: hit.rF, lF: hit.lF, rFy: hit.rFy, lFy: hit.lFy }],
    [1, hit],
    [1.35, { ...hit, e: 'o', bY: hit.bY - 0.035, pitch: hit.pitch + 0.08 }],
    [2, K({ yaw: -0.12, bY: -0.34, pitch: 0.24, spX: 0.1, rH: [0.1, -0.3, 0.3], lH: [-0.02, -0.22, 0.36], rF: [-0.24, -0.3], lF: [0.23, 0.32], rFy: -0.45, lFy: 0.25, rK: [-0.4, 0, 1], lK: [0.35, 0, 1] })],
  ];
}

// ---------------------------------------------------------------- the sweep
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/** The leg at azimuth `a` (0 at the hero, - to his right), `l` m long over the floor; he sits on the ball of the other foot. */
function low(a, p = {}, l = 0.86, y = ANK + 0.05) {
  const st = [0.05, 0.02], yaw = p.yaw ?? a + 0.9;
  const q = { bY: -0.5, bX: 0.04, pitch: 0.12, roll: -0.22, spY: 0, flat: 0.75, ...p, yaw, rF: [st[0] + Math.sin(a) * l, y, st[1] + Math.cos(a) * l], lF: [st[0], st[1]], rFy: a - 0.5, lFy: yaw + 0.35 };
  q.rK = p.rK ?? [-0.75, 0.55, 0.45];
  q.lK = [0.55, 0.35, 0.75];
  if (p.hdY === undefined) q.hdY = lim(-wrap(yaw + q.spY) * 0.85, 1.15);
  return K(q);
}
/** The tail's sweep: a long low stance, the leg laid out behind him to his right; it comes round forward, past the hero as it lands,
 *  and all the way round (as the fox spirit's tails go); the arms go against it and come in with the turn; he comes up out of it. */
function swept(old, b) {
  const cock = b.def.cock ?? 0.62;
  const wait = { rH: [-0.3, 0.12, -0.24], rP: [-0.9, 0.3, -0.5], lH: [0.08, -0.12, 0.44], lP: [0.8, -0.5, 0.1] };
  const against = { rH: [-0.42, -0.16, -0.12], rP: [-0.9, 0.1, -0.5], lH: [0.02, 0.06, 0.42], lP: [0.8, -0.4, 0] };
  const inn = { rH: [-0.12, -0.12, 0.26], rP: [-0.9, -0.2, -0.2], lH: [0.2, -0.04, 0.3], lP: [0.9, -0.2, -0.1] };
  const lay = (k, e) => ({ ...low(-2.0, { ...wait, yaw: -0.8, bY: -0.3 - 0.05 * k, bX: 0.03, roll: 0.16, pitch: 0.26 + 0.05 * k, spX: 0.1, hdY: 0.8, rK: [-0.3, 0.2, 0.95] }, 0.84, ANK), ...(e ? { e } : null) });
  const keys = [
    [cock * 0.28, { ...K({ yaw: -0.5, bY: -0.26, pitch: 0.16, ...wait, rF: [-0.4, ANK + 0.12, -0.32], lF: [0.1, 0.06], rFy: -1.7, lFy: 0.1, rK: [-0.4, 0.1, 0.9], lK: [0.4, 0, 0.9] }), gather: true }],
    [cock * 0.66, lay(0)],
    [cock, lay(1)],
    [cock + (1 - cock) * 0.5, { ...low(-1.35, { ...against, yaw: -0.05, spY: -0.35, bY: -0.45 }), e: 'i' }],
    [1, { ...low(-0.05, { ...against, yaw: 0.95, spY: -0.5, bY: -0.43 }), e: 'l' }],
  ];
  for (const [u, a, l, p] of [[1.22, 0.95, 0.86, { ...inn, spY: -0.3 }], [1.46, 2.0, 0.86, { ...inn, spY: -0.1 }], [1.72, 3.0, 0.84, { ...inn, spY: 0, bY: -0.44 }], [2, 3.75, 0.66, { ...against, spY: -0.1, bY: -0.36, roll: -0.12 }]]) keys.push([u, { ...low(a, { bY: -0.44, ...p }, l), e: 'l' }]);
  return keys;
}

// ---------------------------------------------------------------- every beat without keys of its own
function each(old, b, beats) {
  const mo = b.def.mo;
  if (!mo || !contactOf(old)) return null;
  if (PUNCH[mo.kind]) return punched(old, b, mo.kind, mo.left, beats);
  if (mo.kind === 'round' && !mo.left) return rounded(old, b, beats);
  if (mo.kind === 'knee') return kneed(old, b);
  if (mo.kind === 'sweep') return swept(old, b);
  return null;
}

// ---------------------------------------------------------------- moves of their own
/** Waiting while his selves are at it: light on his feet, the open hand out. `x` his weight to a side, `h` how the hand is held. */
const ease = (x = 0, h = 0, p = {}) => K({
  yaw: -0.3 + 0.12 * x, bX: 0.04 * x, bY: -0.17 - 0.02 * Math.abs(x), pitch: 0.06, roll: -0.03 * x, hip: 0.05 * x,
  rH: [0.02, -0.26 + 0.03 * x, 0.1], rP: [-0.8, -0.5, -0.5], lH: [0.05, -0.08 + 0.22 * h, 0.44 - 0.1 * h], lP: [0.7, -0.8, 0.1],
  rF: [-0.19, -0.24], lF: [0.18, 0.2], rFy: -0.7, lFy: 0.2, rK: [-0.4, 0, 0.9], lK: [0.25, 0, 1], ...p,
});

/** The signal: a charm drawn out of each sleeve, the wrists crossed before his chest, and both flung out wide in front of him. (The old
 *  hands were pressed into his chest, the arms folded as far as they go: an elbow could leave there either way, and did it in one frame.) */
function scattered(old) {
  const stand = { rF: [-0.22, -0.26], lF: [0.2, 0.22], rFy: -0.6, lFy: 0.25, rK: [-0.45, 0, 0.9], lK: [0.35, 0, 1] }, wide = { ...contactOf(old)[1], ...stand, yaw: 0, bY: -0.15, bZ: 0.03 };
  return [
    [0.26, { ...K({ yaw: -0.2, bY: -0.22, pitch: 0.06, rH: [0.06, -0.18, 0.28], lH: [0, -0.1, 0.36], rP: [-0.8, -0.5, -0.3], lP: [0.8, -0.6, -0.1], ...stand }), gather: true }],
    [0.5, K({ yaw: -0.1, bY: -0.3, bZ: -0.03, pitch: 0.14, spX: 0.14, hdX: 0.1, rH: [0.2, -0.13, 0.26], lH: [-0.19, -0.03, 0.31], rP: [-0.85, -0.5, -0.1], lP: [0.85, -0.5, -0.05], ...stand })],
    [0.76, { ...K({ yaw: -0.03, bY: -0.21, bZ: 0.02, pitch: 0.02, spX: -0.02, hdX: 0.06, rH: [-0.17, 0.05, 0.43], lH: [0.17, 0.1, 0.45], rP: [-0.9, -0.2, -0.2], lP: [0.9, -0.2, -0.2], ...stand }), e: 'i' }],
    [1, { ...wide, e: 'l' }],
    [1.5, { ...wide, e: 'o', bY: -0.17, rH: [-0.48, 0.1, 0.03], lH: [0.48, 0.1, 0.03], spX: -0.12 }],
    [2, { ...mix(wide, ease(0, 0.4), 0.45), e: 's' }],
  ];
}

/** The Kite String's heel: he flies them (a tug of the open hand for each that kicks up), sinks, goes up after them; the knee comes to
 *  his chest, the leg opens over his head and falls. */
function kited(old, b) {
  const hit = hitOf(old, { e: 'i', bY: -0.4, bZ: -0.04, pitch: 0.2, lF: [0.16, -0.2], lFy: 0.4, rK: [0, 0.3, 1], lK: [0.4, 0, 0.9], flat: 0.8, rH: [-0.28, -0.12, 0.06], rP: [-0.9, 0, -0.5], lH: [0.24, 0.02, 0.26], lP: [0.9, -0.2, -0.2] });
  const string = (k) => ({ rH: [0.1, -0.22 + 0.1 * k, 0.2 + 0.06 * k], lH: [0.02, -0.12 + 0.5 * k, 0.42 - 0.16 * k] });
  const wide = { rH: [-0.34, 0.14, 0.02], rP: [-0.9, 0.2, -0.4], lH: [0.34, 0.16, 0.08], lP: [0.9, 0.2, -0.4] };
  return [
    [0.12, ease(-0.6, 0, { ...string(0), bY: -0.26, pitch: 0.14 })],
    [0.235, ease(0.5, 0, { ...string(0.3), bY: -0.2, pitch: 0.08 })],
    [0.35, ease(-0.9, 0, { ...string(-0.15), bY: -0.28, pitch: 0.16 })],
    [0.41, ease(0.2, 0, { ...string(0.8), bY: -0.15, pitch: -0.04 })],
    [0.49, ease(-0.5, 0, { ...string(0.05), bY: -0.24, pitch: 0.1 })],
    [0.57, ease(0.4, 0, { ...string(1), bY: -0.13, pitch: -0.08 })],
    [0.645, K({ ...CROUCH, ...SWING, lH: [0.05, -0.4, 0.14], lP: [0.6, -0.4, -0.7] })],
    [0.7, K({ ...PUSH, ...SCOOP })],
    [0.78, K({ ...TUCK, pitch: 0.06, ...wide, rH: [-0.2, 0.3, 0.16], lH: [0.2, 0.32, 0.18] })],
    [0.86, K({ yaw: -0.1, bY: -0.02, pitch: -0.12, spX: 0.1, ...wide, rF: [-0.1, 0.62, 0.3], rK: [-0.1, 0.9, 0.7], lF: [0.15, 0.24, -0.16], lK: [0.3, 0.1, 1], flat: 0.2 })],
    [0.93, K({ yaw: -0.1, bY: -0.02, pitch: -0.24, spX: 0.06, ...wide, rF: [-0.1, 1.42, 0.5], rK: [-0.05, 0.5, 0.9], lF: [0.15, 0.12, -0.12], lK: [0.3, 0, 1], flat: 0.4 })],
    [1, hit],
    [1.4, { ...hit, e: 'o', bY: -0.44, bZ: 0.1, pitch: 0.28 }],
    [2, K({ yaw: 0.1, bY: -0.32, bZ: 0.2, pitch: 0.2, rH: [0.04, -0.2, 0.2], lH: [0.04, -0.1, 0.36], rF: [-0.12, 0.5], lF: [0.17, -0.26], rFy: -0.15, lFy: 0.7, rK: [-0.15, 0, 1], lK: [0.45, 0, 0.9] })],
  ];
}

/** Fox-Fire Pounce: down on all fours, off both hind legs, long through the air; the claws drawn up over his head and driven down. */
function pounced(old, b) {
  const cock = b.def.cock ?? 0.72, hit = hitOf(old, { e: 'l', rF: [-0.22, -0.46], lF: [0.2, 0.5], pitch: 0.16 }), s = letGo(b);
  const claws = (k) => K({ yaw: 0, bY: -0.06, bZ: -0.04 * k, pitch: 0.26 - 0.1 * k, spX: -0.08 - 0.16 * k, hdX: 0.05 * k, rH: [0.02 - 0.03 * k, 0.48 - 0.1 * k, 0.04 - 0.24 * k], lH: [-0.02 + 0.03 * k, 0.48 - 0.1 * k, 0.04 - 0.24 * k], rP: [-0.8, 0.5 + 0.1 * k, 0.1], lP: [0.8, 0.5 + 0.1 * k, 0.1], rF: [-0.16, 0.38 + 0.08 * k, -0.22 + 0.1 * k], lF: [0.16, 0.5 + 0.1 * k, 0.02 + 0.16 * k], rK: [-0.3, 0.3, 1], lK: [0.3, 0.6, 1], flat: 0.1 });
  const paws = { rH: [0.02, -0.34, 0.42], lH: [-0.02, -0.34, 0.42], rP: [-0.8, 0.1, -0.5], lP: [0.8, 0.1, -0.5] };
  return [
    [0.12, K({ yaw: 0, bY: -0.46, bZ: -0.1, pitch: 0.72, spX: 0.42, hdX: -0.7, ...paws, rF: [-0.22, -0.3], lF: [0.2, -0.06], rFy: -0.35, lFy: 0.3, rK: [-0.55, 0.1, 0.9], lK: [0.55, 0.1, 0.9], flat: 0.55 })],
    [0.19, K({ yaw: 0, bY: -0.5, bZ: -0.16, pitch: 0.76, spX: 0.46, hdX: -0.75, ...paws, rH: [0.02, -0.38, 0.38], lH: [-0.02, -0.38, 0.38], rF: [-0.22, -0.3], lF: [0.2, -0.06], rFy: -0.35, lFy: 0.3, rK: [-0.55, 0.1, 0.9], lK: [0.55, 0.1, 0.9], flat: 0.45 })],
    [0.35, K({ yaw: 0, bY: -0.12, bZ: 0.16, pitch: 0.72, spX: 0.1, hdX: -0.6, rH: [0.03, 0.04, 0.5], lH: [-0.03, 0.04, 0.5], rP: [-0.9, -0.1, -0.2], lP: [0.9, -0.1, -0.2], rF: [-0.16, 0.12, -0.62], lF: [0.15, 0.14, -0.5], rK: [-0.1, -0.2, 1], lK: [0.1, -0.2, 1], flat: 0 })],
    [0.54, K({ yaw: 0, bY: -0.06, bZ: 0.04, pitch: 0.42, spX: -0.06, hdX: -0.4, rH: [0.02, 0.44, 0.22], lH: [-0.02, 0.44, 0.22], rP: [-0.9, 0.2, 0], lP: [0.9, 0.2, 0], rF: [-0.15, 0.4, -0.34], lF: [0.15, 0.48, -0.16], rK: [-0.3, 0, 1], lK: [0.3, 0.2, 1], flat: 0 })],
    [cock, claws(0)],
    ...(s === null ? [] : [[cock, { ...claws(1), s }]]),
    [cock + (1 - cock) * 0.55, { ...K({ yaw: 0, bY: -0.14, bZ: 0.06, pitch: 0.1, spX: 0.06, ...REACH, lF: [0.2, 0.16, 0.44], rH: [0.06, 0.3, 0.36], lH: [-0.06, 0.3, 0.36], rP: [-0.9, 0.3, -0.1], lP: [0.9, 0.3, -0.1] }), e: 'i' }],
    [1, hit],
    [1.4, { ...hit, e: 'o', bY: hit.bY - 0.1, pitch: 0.36, spX: 0.12, rH: [0.12, -0.24, 0.48], lH: [-0.12, -0.24, 0.48] }],
    [2, K({ yaw: -0.1, bY: -0.4, bZ: 0.12, pitch: 0.4, spX: 0.16, rH: [0.06, -0.4, 0.3], lH: [0, -0.36, 0.36], rF: [-0.22, -0.34], lF: [0.2, 0.42], rFy: -0.4, lFy: 0.2, rK: [-0.4, 0, 1], lK: [0.35, 0, 1] })],
  ];
}

/** The black pearl: scooped up off the floor, pressed over his head by the legs, held there on a slow breath, carried up into the leap. */
const WIDE = { rF: [-0.27, -0.1], lF: [0.27, 0.12], rFy: -0.5, lFy: 0.4, rK: [-0.6, 0, 0.8], lK: [0.6, 0, 0.8] };
const ALOFT = { yaw: 0, pitch: 0.2, spX: -0.02, hdX: -0.3, rP: [-0.9, 0.3, 0], lP: [0.9, 0.3, 0], ...WIDE, rK: [-0.4, 0, 0.9], lK: [0.4, 0, 0.9], flat: 0.85 };
const GREAT = [
  [0.12, K({ yaw: -0.05, bY: -0.44, pitch: 0.5, spX: 0.26, hdX: -0.1, rH: [0.1, -0.44, 0.3], lH: [-0.1, -0.44, 0.3], rP: [-0.9, -0.1, -0.3], lP: [0.9, -0.1, -0.3], ...WIDE })],
  [0.25, K({ yaw: -0.03, bY: -0.33, pitch: 0.24, spX: 0.04, hdX: -0.12, rH: [0.06, 0.02, 0.38], lH: [-0.06, 0.02, 0.38], rP: [-0.9, -0.4, 0], lP: [0.9, -0.4, 0], ...WIDE })],
  [0.36, K({ ...ALOFT, bY: -0.05, bZ: 0.02, rH: [0.1, 0.52, 0.14], lH: [-0.1, 0.52, 0.14] })],
  [0.45, K({ ...ALOFT, bY: -0.09, bX: 0.02, bZ: 0.02, rH: [0.1, 0.5, 0.12], lH: [-0.1, 0.52, 0.12] })],
];
const UP = { rH: [0.12, 0.46, 0.06], lH: [-0.12, 0.46, 0.06], rP: [-0.9, 0.3, 0.1], lP: [0.9, 0.3, 0.1] };

/** A run of 0.48 s keyed foot by foot, [s, height over the sole, z]: the one that comes down is under him as he passes over it. (The planner
 *  would hold both a hand off the floor at this pace.) The last step is the right foot's, set down ahead of him: he goes up off it. */
const RUN = {
  rF: [[0, 0.03, -0.42], [0.06, 0.33, -0.3], [0.12, 0.26, 0.1], [0.17, 0.09, 0.36], [0.2, 0, 0.3], [0.29, 0.03, -0.44], [0.345, 0.34, -0.34], [0.385, 0.27, 0.06], [0.405, 0.13, 0.24], [0.45, 0, 0.2]],
  lF: [[0, 0, 0.12], [0.07, 0.03, -0.4], [0.13, 0.34, -0.32], [0.2, 0.26, 0.1], [0.26, 0.09, 0.38], [0.3, 0, 0.3], [0.39, 0.03, -0.42], [0.45, 0.3, -0.38], [0.52, 0.28, -0.2]],
};
const footOf = (T, s) => {
  let i = 1;
  while (i < T.length - 1 && T[i][0] < s) i++;
  const [a, h0, z0] = T[i - 1], [c, h1, z1] = T[i], k = lim((s - a) / (c - a) - 0.5, 0.5) + 0.5;
  return [ANK + h0 + (h1 - h0) * k, z0 + (z1 - z0) * k];
};
/** The Burial: he watches them fall (a hand up to them, his weight rocking onto the leg that will push), runs at the pile as it is made
 *  (low, the arms driving), both arms go back as the last foot comes down ahead of him and he is gone over it, off that one leg. */
function buried(old, b) {
  const W = b.W, up = 0.62, from = up - 0.574 / W, keys = [
    [0.07, ease(-0.7, 0.9, { bY: -0.2, pitch: 0.1, hdX: -0.2 })],
    [0.2, ease(0.5, 1, { bY: -0.16, hdX: -0.26 })],
    [from - 0.11 / W, K({ yaw: -0.16, bY: -0.32, bZ: -0.04, pitch: 0.36, spX: 0.1, rH: [-0.02, -0.34, 0.16], lH: [0.08, -0.32, -0.2], rP: [-0.7, -0.3, -0.7], lP: [0.7, 0.1, -0.8], rF: [-0.16, -0.36], lF: [0.16, 0.14], rFy: -0.25, lFy: 0.1, rK: [-0.3, 0, 1], lK: [0.25, 0, 1], flat: 0.8 })],
  ];
  for (let s = 0; s < 0.49; s += 0.03) {
    const R = footOf(RUN.rF, s), L = footOf(RUN.lF, s), w = Math.cos(((s - 0.2) / 0.2) * Math.PI); // (1: the right foot comes down in front, the left arm with it)
    const k = lim((s - 0.22) / 0.2 - 0.5, 0.5) + 0.5, back = k * k * (3 - 2 * k), up1 = Math.max(0, (s - 0.4) / 0.09); // (both arms go back over the last two steps; he comes upright over the last)
    keys.push([from + s / W, K({
      yaw: -0.14 * w * (1 - back), spY: 0.26 * w * (1 - back), bY: -0.15 - 0.04 * Math.cos(((s - 0.24) / 0.1) * Math.PI * 2) - 0.04 * up1, bZ: 0.1 - 0.1 * up1, pitch: 0.72 - 0.4 * up1, spX: 0.14,
      rH: mix({ v: [0.0, -0.27 - 0.1 * w, 0.06 - 0.24 * w] }, { v: SWING.rH }, back).v, lH: mix({ v: [0, -0.27 + 0.1 * w, 0.06 + 0.24 * w] }, { v: SWING.lH }, back).v, rP: [-0.35, 0, -1], lP: [0.35, 0, -1],
      rF: [-0.09, R[0], R[1]], lF: [0.09, L[0], L[1]], rFy: 0, lFy: 0, rK: [-0.1, 0.3, 1], lK: [0.1, 0.3, 1], flat: 0.1,
    })]);
  }
  return hammered(old, b, { up: up + 0.003 / W, top: 0.875, crouch: up - 0.052 / W, wait: keys, off: ONE });
}

/** The Round's palm from above: he beats time for them, sinks, goes up over them, the palm drawn back behind his head, and comes down. */
function capped(old, b) {
  const L = b.def.lift, up = L[0][0], cock = b.def.cock ?? 0.9, hit = hitOf(old, { e: 'l', rF: [-0.2, -0.46], lF: [0.2, 0.56] });
  const beat = [], from = 0.82 / b.W, gap = 0.36 / b.W, high = K({ ...TUCK, rF: [-0.13, 0.44, -0.26], lF: [0.16, 0.56, 0.14], yaw: -0.7, hip: -0.1, spX: -0.14, spY: -0.16, bZ: -0.05, rH: [-0.18, 0.2, -0.24], rP: [-0.75, 0.3, -0.7], lH: [0.04, 0.06, 0.47], lP: [0.7, -0.5, 0] });
  beat.push([0.15, ease(-0.8, 0.1)], [0.24, ease(0.6, 0.35)]);
  for (let u = from, i = 0; u < up - 0.1; u += gap, i++) {
    const x = i % 2 ? -1 : 1;
    beat.push([u - 0.36 * gap, ease(x * 0.5, 0.8, { bY: -0.13 })], [u + 0.08 * gap, ease(x * 1.5, -0.45, { bY: -0.22, pitch: 0.14 })]);
  }
  return [
    ...beat.filter(([u]) => u < up - 0.13),
    [up - 0.06, K({ ...CROUCH, ...SWING })],
    [up, K({ ...PUSH, ...SCOOP })],
    [up + (cock - up) * 0.3, K({ ...RISE, yaw: -0.14, spX: 0, rH: [-0.02, 0.5, 0.14], rP: [-0.9, 0.3, 0], lH: [0.0, 0.42, 0.3], lP: [0.9, 0.2, 0] })],
    [up + (cock - up) * 0.62, K({ ...TUCK, rF: [-0.13, 0.28, -0.34], lF: [0.15, 0.44, 0.06], yaw: -0.4, spX: -0.05, spY: -0.04, rH: [-0.14, 0.38, -0.04], rP: [-0.85, 0.3, -0.5], lH: [0.02, 0.16, 0.45], lP: [0.7, -0.4, 0] })],
    [cock, high],
    [cock + (1 - cock) * 0.5, { ...high, ...REACH, ...carried(high, hit), rH: [0.0, 0.14, 0.12], rP: [-0.8, 0.1, -0.6], lH: [0.02, 0.0, 0.34] }],
    [1, hit],
    [1.35, { ...hit, e: 'o', bY: hit.bY - 0.05, bZ: hit.bZ + 0.03 }],
    [2, { ...mix(hit, LOAD, 0.35), bY: -0.26 }],
  ];
}

/** The hop back before the Pearl: off the front foot, the hips first, both hands left where he was. */
const HOP = [
  [0.3, K({ yaw: -0.36, bY: -0.24, bZ: -0.05, pitch: 0.2, spX: 0.06, rH: [0.06, -0.12, 0.3], lH: [0.04, -0.02, 0.48], rF: [-0.19, -0.26], lF: [0.18, 0.24], rFy: -0.6, lFy: 0.2, rK: [-0.35, 0, 0.95], lK: [0.25, 0, 1] })],
  [1.0, K({ yaw: -0.36, bY: -0.27, bZ: -0.03, pitch: 0.14, rH: [0.06, -0.14, 0.28], lH: [0.03, -0.06, 0.46], rF: [-0.22, -0.32], lF: [0.2, 0.26], rFy: -0.65, lFy: 0.2, rK: [-0.45, 0, 0.9], lK: [0.3, 0, 1] })],
];
/** The Pearl shaped: the palms go round it, one over, one under, as it grows; drawn to the hip; `throwIt` from there. */
function shaped(b, home) {
  const cock = b.def.cock ?? 0.86, keys = [], n = Math.max(2, Math.round((cock - 0.22) * b.W / 0.3));
  for (let i = 0; i <= n; i++) {
    const k = i / n, s = i % 2 ? 1 : -1, r = 0.1 + 0.07 * k;
    keys.push([0.1 + (cock - 0.24) * k, K({
      yaw: -0.24 + 0.1 * s, hip: 0.05 * s, bX: 0.025 * s, bY: -0.3 - 0.03 * k, bZ: -0.02 * s, pitch: 0.08, spX: 0.04,
      rH: [0.1, -0.08 + r * s, 0.35 + 0.03 * s], lH: [-0.02, -0.08 - r * s, 0.39 - 0.03 * s], rP: [-0.8, -0.5 + 0.4 * s, -0.1], lP: [0.8, -0.5 - 0.4 * s, 0.1],
      rF: [-0.28, -0.3], lF: [0.28, 0.32], rFy: -0.6, lFy: 0.3, rK: [-0.6, 0, 0.8], lK: [0.6, 0, 0.8],
    })]);
  }
  return [...keys, ...home(cock)];
}
/** … and driven home: drawn back to his right hip in both hands, the hips, the palm (a little lower and further out than the old contact asks:
 *  on both his soles his shoulders are higher than the fight's, and the palm lands where the fight has it). */
function driven(old, b) {
  const was = hitOf(old, { e: 'l', rF: [-0.2, -0.46], lF: [0.2, 0.56] }), [x, y, z] = was.rH, hit = { ...was, rH: [x + 0.03, y - 0.05, z + 0.04] };
  const coil = K({ yaw: -0.76, hip: -0.12, spY: -0.14, bY: -0.34, bZ: -0.14, pitch: 0.08, roll: 0.05, spX: 0.05, rH: [-0.02, -0.26, 0.04], rP: [-0.8, -0.2, -0.7], lH: [-0.16, -0.18, 0.24], lP: [0.7, -0.7, 0.2], ...REAR, rF: [-0.24, -0.36], lF: [0.2, 0.26], rK: [-0.55, 0, 0.85] });
  return shaped(b, (cock) => [
    [cock, coil],
    [cock + (1 - cock) * 0.5, { ...coil, ...carried(coil, hit), rH: [0.02, -0.18, 0.2], rP: [-0.8, -0.3, -0.6], lH: [-0.08, -0.14, 0.28], lP: [0.8, -0.6, 0], rF: [-0.2, -0.46], lF: [0.2, 0.56], rFy: -0.15, lFy: 0.15, rK: [-0.2, -0.2, 0.9], lK: [0.3, 0, 1] }],
    [1, hit],
    [1.35, { ...hit, e: 'o', bZ: hit.bZ + 0.04, yaw: hit.yaw + 0.08 }],
    [2, { ...mix(hit, LOAD, 0.35), bY: -0.26 }],
  ]);
}
/** … or torn in two and flung. */
const flung = (old, b) => shaped(b, (cock) => [
  [cock, K({ yaw: -0.12, bY: -0.36, bZ: -0.04, pitch: 0.24, spX: 0.16, rH: [0.2, -0.16, 0.24], lH: [-0.2, -0.12, 0.26], rP: [-0.9, -0.2, -0.2], lP: [0.9, -0.2, -0.2], rF: [-0.28, -0.3], lF: [0.28, 0.32], rFy: -0.6, lFy: 0.3, rK: [-0.6, 0, 0.8], lK: [0.6, 0, 0.8] })],
  ...old.filter(([u]) => u >= 1).map(([u, k]) => [u, { ...k, rF: [-0.24, -0.34], lF: [0.22, 0.34], ...(u > 1 ? { spX: -0.12, bY: -0.2 } : null) }]),
]);

/** The change: down on the knee that is behind anyway, the hand on the floor; up into a wide stance, gathered, and out. */
function changed(old) {
  const down = { yaw: -0.1, bY: -0.55, pitch: 0.3, spX: 0.12, hdX: 0.5, hdY: 0.05, rH: [0.02, -0.52, 0.26], rP: [-0.8, 0, -0.4], lH: [0.06, -0.3, 0.3], lP: [0.8, -0.3, 0], lF: [0.16, 0.3], rF: [-0.16, -0.42], lFy: 0.45, rFy: -0.55, lK: [0.15, 0, 1], rK: [-0.1, -0.85, 0.5], flat: 0.7 };
  return [
    [0.16, K(down)],
    [0.42, K({ ...down, pitch: 0.36, hdX: 0.62, bY: -0.56 })],
    [0.6, K({ ...down, bY: -0.42, pitch: 0.24, hdX: 0.2, rF: [-0.24, -0.3], rK: [-0.35, -0.2, 0.9], rH: [-0.02, -0.34, 0.24], lH: [0.08, -0.28, 0.28] })],
    ...old.filter(([u]) => u > 0.6),
  ];
}

const VERDICT = {
  slam: { yaw: 0, bY: -0.5, bZ: -0.04, pitch: 0.74, spX: 0.5, hdX: -0.75, hdY: 0, rH: [0.05, -0.36, 0.4], lH: [-0.05, -0.36, 0.4], rP: [-0.9, 0.1, -0.4], lP: [0.9, 0.1, -0.4], rF: [-0.28, -0.12], lF: [0.28, 0.06], rK: [-0.65, 0.1, 0.8], lK: [0.65, 0.1, 0.8], rFy: -0.8, lFy: 0.8, flat: 0.75 },
  raise: { yaw: 0, bY: -0.14, bZ: 0.05, pitch: -0.02, spX: -0.16, hdX: -0.32, hdY: 0, rH: [0.12, 0.42, 0.32], lH: [-0.12, 0.42, 0.32], rP: [-0.9, 0.2, -0.1], lP: [0.9, 0.2, -0.1], rF: [-0.28, -0.12], lF: [0.28, 0.14], rK: [-0.5, 0, 0.8], lK: [0.5, 0, 0.8], rFy: -0.45, lFy: 0.35, flat: 0.95 },
};
/** The Howl: both palms on the paving, the breath going through his back as the fox comes up; thrown up to its jaws; both palms
 *  into the beam, the rear leg behind them. */
function howled(old) {
  const [, hit] = contactOf(old), brace = { rH: [0.14, -0.03, 0.53], lH: [-0.14, -0.03, 0.53], bY: -0.29, bZ: 0.12, rF: [-0.28, -0.46], lF: [0.26, 0.36], rFy: -0.4, lFy: 0.2, rK: [-0.35, -0.1, 0.95], lK: [0.4, 0, 0.9] };
  const S = VERDICT.slam, R = VERDICT.raise, su = old.find(([u, k]) => u > 0.1 && (k.rH?.[1] ?? 0) > 0.2)?.[0] ?? 0.6;
  const keys = [[0.035, K({ ...R, bY: -0.2, spX: -0.1, rH: [0.1, 0.4, 0.2], lH: [-0.1, 0.4, 0.2] })], [0.08, K({ ...S, e: undefined })]];
  for (let i = 1; i < 6; i++) keys.push([0.08 + (su - 0.2) * (i / 5), K({ ...S, bY: S.bY + (i % 2 ? 0.03 : -0.01), spX: S.spX - (i % 2 ? 0.12 : 0), hdX: S.hdX + (i % 2 ? 0.12 : 0), roll: i % 2 ? 0.02 : -0.02 })]);
  keys.push([su, K(R)]);
  for (let i = 1; i < 5; i++) { const u = su + (0.93 - su) * (i / 4), k = i / 4; keys.push([u, K({ ...R, bY: -0.14 - 0.05 * k, spX: -0.16 - 0.06 * k, rH: [0.12 + (i % 2 ? 0.03 : 0), 0.42, 0.32 - 0.05 * k], lH: [-0.12 - (i % 2 ? 0 : 0.03), 0.42, 0.32 - 0.05 * k] })]); }
  keys.push([1, { ...hit, ...brace, e: 'i' }]);
  for (const [u, k] of [[1.1, 0], [1.24, 0.05], [1.5, 0.01], [1.74, 0.05], [1.96, 0.02]]) keys.push([u, { ...hit, ...brace, e: 's', bZ: 0.12 - k, bY: -0.29 - k * 0.5, spX: -0.04 + k }]);
  return keys;
}
const KNEEL_D = { yaw: -0.1, hdY: 0.05, bY: -0.55, pitch: 0.28, spX: 0.1, hdX: 0.5, rH: [0.02, -0.44, 0.16], rP: [-0.6, -0.4, -0.6], lH: [0.02, -0.34, 0.3], lP: [0.7, -0.5, 0], lF: [0.16, 0.3], rF: [-0.16, -0.42], lFy: 0.45, rFy: -0.55, lK: [0.15, 0, 1], rK: [-0.1, -0.85, 0.5], flat: 0.7 };

// (tripoJab, tripoWeave, tripoHigh, tripoSpin: his model plays a clip of its own over the stock blow's keys; tripo.js OWN_CLOCK)
const moves = {
  moonLadder: { beats: { 0: (old, b) => hammered(old, b, { up: 0.35, top: 0.72, crouch: 0.17 }) } },
  foxPearl: { beats: { 0: HOP, 1: driven } },
  twinPearl: { beats: { 0: HOP, 1: driven } },
  pearlRain: { beats: { 0: HOP, 1: flung } },
  twinFall: { beats: { 0: scattered } },
  buryingLeaves: { beats: { 0: scattered, 1: buried } },
  foxRing: { beats: { 1: capped } },
  kiteString: { beats: { 0: scattered, 1: kited } },
  foxPounce: { beats: { 0: pounced } },
  greatPearl: { beats: { 0: (old, b) => hammered(old, b, { up: 0.55, top: 0.85, crouch: 0.505, wait: GREAT, aloft: UP }) } },
  foxVerdict: { beats: { 1: howled }, recovery: () => [[0.05, K({ ...KNEEL_D, bY: -0.42, rK: [-0.3, -0.4, 0.9] })], [0.18, K(KNEEL_D)], [0.36, K({ ...KNEEL_D, bY: -0.56, pitch: 0.32, hdX: 0.6 })], [0.54, K({ ...KNEEL_D, pitch: 0.26, hdX: 0.52 })], [0.72, K({ ...KNEEL_D, bY: -0.56, pitch: 0.32, hdX: 0.6 })], [0.84, K({ ...KNEEL_D, pitch: 0.24, hdX: 0.25 })], [1.0, K({ yaw: -0.3, bY: -0.3, pitch: 0.12, rH: [0.02, -0.26, 0.12], lH: [0.04, -0.14, 0.38], rF: [-0.2, -0.3], lF: [0.18, 0.24], rFy: -0.6, lFy: 0.2 })]] },
  thousandBodies: { beats: { 0: changed } },
  foxMantle: { beats: { 0: changed } },
};

// ---------------------------------------------------------------- his own clips
/** Asleep: on the floor with his legs crossed, his hands in his lap, the chin down. (He hung on his toes, hips and knees in the air.) */
export const SEAT = K({ yaw: 0, bY: -0.83, bZ: -0.06, pitch: 0.06, spX: 0.1, hdX: 0.34, hdY: 0, rH: [0.09, -0.46, 0.2], lH: [-0.09, -0.46, 0.22], rP: [-0.7, -0.3, -0.6], lP: [0.7, -0.3, -0.6], rF: [0.06, 0.06, 0.17], lF: [-0.06, 0.06, 0.3], rK: [-1, 0.12, 0.35], lK: [1, 0.12, 0.35], rFy: 0, lFy: 0, flat: 0 });
/** The clips of his own, by name: [[s, pose]] on the fight's clock. */
const OWNED = {
  meditate: [[0, SEAT]],
  /** Awake: the head comes up; the left foot is set flat before him, over it and up; the fist in the palm, pressed till it cracks; the
   *  left hand goes out, open: come on. */
  intro: [
    [0, SEAT],
    [0.3, { ...SEAT, hdX: -0.02, spX: 0.04 }],
    [0.42, K({ yaw: 0.02, bY: -0.68, bZ: 0.0, pitch: 0.36, spX: 0.16, hdX: -0.2, hdY: 0, rH: [-0.02, -0.42, 0.3], lH: [0.02, -0.38, 0.33], rP: [-0.8, -0.2, -0.5], lP: [0.8, -0.2, -0.5], rF: [0.0, 0.075, 0.12], lF: [0.04, 0.1, 0.24], rK: [-0.95, 0.2, 0.5], lK: [0.9, 0.35, 0.5], rFy: -0.3, lFy: 0.25, flat: 0.35 })],
    [0.54, K({ yaw: 0.02, bY: -0.5, bZ: 0.04, pitch: 0.46, spX: 0.16, hdX: -0.25, hdY: 0, rH: [-0.06, -0.38, 0.28], lH: [0.06, -0.34, 0.32], rP: [-0.8, -0.2, -0.5], lP: [0.8, -0.2, -0.5], rF: [-0.11, 0.09, 0.03], lF: [0.13, 0.17], rK: [-0.7, 0, 0.75], lK: [0.6, 0, 0.8], rFy: -0.6, lFy: 0.45, flat: 0.85 })],
    [0.7, K({ yaw: 0.02, bY: -0.3, bZ: 0.06, pitch: 0.28, spX: 0.12, hdX: -0.1, hdY: 0, rH: [-0.02, -0.24, 0.26], lH: [0.02, -0.2, 0.28], rP: [-0.8, -0.4, -0.4], lP: [0.8, -0.4, -0.4], rF: [-0.15, -0.03], lF: [0.15, 0.18], rK: [-0.45, 0, 0.9], lK: [0.4, 0, 0.9], rFy: -0.5, lFy: 0.3 })],
    [0.95, K({ yaw: 0, bY: -0.07, bZ: 0.05, pitch: 0.04, spX: 0.04, hdX: 0.1, hdY: 0, rH: [0.13, -0.05, 0.29], lH: [-0.14, -0.04, 0.31], rP: [-0.9, -0.25, -0.3], lP: [0.9, -0.25, -0.3], rF: [-0.16, -0.04], lF: [0.15, 0.18], rFy: -0.4, lFy: 0.2 })],
    [1.12, K({ yaw: 0, bY: -0.06, bZ: 0.04, pitch: 0, spX: -0.08, hdX: 0.16, hdY: 0, hdZ: 0.1, rH: [0.13, -0.02, 0.26], lH: [-0.14, -0.01, 0.28], rP: [-1, 0.05, -0.2], lP: [1, 0.05, -0.2], rF: [-0.16, -0.04], lF: [0.15, 0.18], rFy: -0.4, lFy: 0.2 })],
    [1.35, K({ yaw: -0.02, bY: -0.08, bZ: 0.04, pitch: 0.02, spX: 0, hdX: 0.1, hdY: 0, hdZ: -0.1, rH: [0.13, -0.03, 0.28], lH: [-0.14, -0.02, 0.3], rP: [-0.95, -0.1, -0.25], lP: [0.95, -0.1, -0.25], rF: [-0.16, -0.04], lF: [0.15, 0.18], rFy: -0.4, lFy: 0.2 })],
    [1.62, K({ yaw: -0.3, bY: -0.15, bZ: 0, pitch: 0, spX: 0.02, rH: [0, -0.26, 0.16], lH: [0, -0.16, 0.34], rP: [-0.8, -0.3, -0.6], lP: [0.7, -0.8, 0], rF: [-0.18, -0.1], lF: [0.18, 0.2], rFy: -0.6, lFy: 0.15 })],
    [1.88, K({ yaw: -0.46, bY: -0.15, bZ: -0.03, pitch: -0.02, spX: 0, hdX: 0.02, hdZ: 0.12, rH: [0.05, -0.3, 0.1], lH: [0.04, 0, 0.5], rP: [-0.8, -0.2, -0.7], lP: [0.5, -0.9, 0.1], rF: [-0.18, -0.2], lF: [0.18, 0.24], rFy: -0.7, lFy: 0.15 })],
    [2.04, K({ yaw: -0.46, bY: -0.16, bZ: -0.03, pitch: -0.02, spX: 0, hdX: -0.08, hdZ: 0.14, rH: [0.05, -0.3, 0.1], lH: [0.03, 0.06, 0.42], rP: [-0.8, -0.2, -0.7], lP: [0.5, -0.9, 0.1], rF: [-0.18, -0.2], lF: [0.18, 0.24], rFy: -0.7, lFy: 0.15 })],
    [2.16, K({ yaw: -0.46, bY: -0.15, bZ: -0.03, pitch: -0.02, spX: 0, hdX: 0, hdZ: 0.12, rH: [0.05, -0.3, 0.1], lH: [0.04, 0.01, 0.48], rP: [-0.8, -0.2, -0.7], lP: [0.5, -0.9, 0.1], rF: [-0.18, -0.2], lF: [0.18, 0.24], rFy: -0.7, lFy: 0.15 })],
    [2.3, K({ yaw: -0.45, bY: -0.16, bZ: -0.03, pitch: -0.02, spX: 0, hdX: -0.06, hdZ: 0.12, rH: [0.05, -0.3, 0.1], lH: [0.03, 0.06, 0.42], rP: [-0.8, -0.2, -0.7], lP: [0.5, -0.9, 0.1], rF: [-0.18, -0.2], lF: [0.18, 0.24], rFy: -0.7, lFy: 0.15 })],
    [2.8, K({ ...GUARD, bY: -0.15 })],
  ],
};
const clips = (name, c) => (OWNED[name] ? D.compileClip(OWNED[name].map(([t, k]) => ({ t, ...k })), c.dur, { hold: true }) : null);

export const DRAWN = { ...D, set: () => D, each, moves, clips };
