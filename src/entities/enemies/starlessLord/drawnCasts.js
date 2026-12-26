import { contactOf } from '../duelist/drawnParts.js';
import { after, before, legs, yawed } from './drawnCuts.js';
import { keep } from './drawnFrame.js';

// WHAT HIS LEFT HAND DOES, AS IT IS DRAWN (drawnKeys.js; `?anatomy=poses`, ADR-boss-anatomy): the Void pushed, called, dragged,
// crushed. The arm did all of it alone, over a trunk that stood and a hand that hung. Now the hips carry it: back over the far leg as
// the hand is drawn in, through and onto the near one as it goes; and the hand says what it does (drawnHands.js).
//
// Functions as in drawnCuts.js: (the keys it ships with, what its generator was asked for, what stands round it) => keys. The left
// hand is where it was as the spell leaves it, the blade too (drawnFrame.js `keep`).

const { sin, cos } = Math;
/** A way in the world (azimuth from the hero, + to his left; elevation) in the axes of a body turned `yaw`. */
const way = (yaw, az, el) => [cos(el) * sin(az - yaw), sin(el), cos(el) * cos(az - yaw)];
/** The hand `shape`, its fingers to [az, el] and its palm to [az, el] of the world. */
const hand = (shape, yaw, d, n, lw = 1) => ({ hand: shape, lw, lD: way(yaw, ...d), lN: way(yaw, ...n) });
/** The new body `next` under the hands and the blade of `hit`. */
const under = (hit, next, X) => keep(hit, keep(hit, { ...hit, ...next }, X.G), X.G, { side: 'l', blade: false });
const at = (k) => k.yaw ?? 0;
/** Form 4's blade is a hand longer: held as low as the others its point went into the floor. */
const over = (X, k, by = 0.13) => (X.form === 4 && k.sw?.[1] < 0 ? { ...k, sw: [k.sw[0], k.sw[1] + by] } : k);
/** Form 2 has a sabre in that hand: it does the gesture, its point to [az, el] (it hung off the fist like a stick on a strap). */
const steel = (X, yaw, az, el) => (X.form === 2 ? { larm: 0, lsw: [az - yaw, el] } : {});

/** The push: he sits into the far leg with the palm drawn back to his ribs, fingers up, then steps through and drives it out from the
 *  heel: hip, shoulder, hand. He stood on a foot ahead of his hips, leaning back, with the hand hanging off its wrist. */
export function push(old, K, X) {
  const hit = contactOf(old)[1], back = before(old).filter(([, k]) => k.sw).at(-1)[1], cock = (yaw, k) => ({ ...yawed(back, yaw), two: 0, pitch: 0.08, ...k });
  const load = (yaw) => legs(yaw, [-0.15, 0.17], -0.3, [0.21, -0.33], 0.62);
  const drive = {
    yaw: -0.22, hip: -0.1, spY: -0.1, bY: -0.25, bZ: 0.03, pitch: 0.13, spX: 0.05, roll: 0.03, hdY: 0.14, hdX: -0.06, lP: [0.75, -0.55, 0.1],
    ...legs(-0.22, [-0.2, -0.36], -0.8, [0.14, 0.6], 0.1), ...hand('palm', -0.22, [-0.1, 1.05], [0, -0.45]),
  };
  return [
    [0.3, { gather: true, ...cock(0.5, { bY: -0.15, bZ: 0.0, lH: [0.15, -0.16, 0.3], lP: [0.8, -0.5, -0.2], hdY: -0.42 }), ...load(0.5), ...hand('palm', 0.5, [-0.4, 0.7], [0, -0.7], 0.7), ...steel(X, 0.5, 0.5, 0.95) }],
    [0.62, { ...cock(0.8, { hip: 0.12, spY: 0.1, bY: -0.26, bZ: -0.02, spX: 0.06, roll: -0.05, lH: [0.17, -0.2, 0.02], lP: [0.75, 0.0, -0.75], hdY: -0.68, hdX: -0.02 }), ...load(0.8), ...hand('palm', 0.8, [-0.2, 1.2], [0, -0.3]), ...steel(X, 0.8, 1.0, 1.2) }],
    [1, { ...under(hit, drive, X), ...steel(X, -0.22, 0.35, 1.2), e: 'i' }],
    // (and he goes on behind it)
    ...after(old).map(([u, k]) => [u, { ...under({ ...k, bZ: (k.bZ ?? 0) + 0.06 }, { ...drive, bY: -0.27, bZ: 0.11 }, X), ...steel(X, -0.22, 0.2, 1.05) }]),
  ];
}

const BOLT_FEET = (yaw) => legs(yaw, [-0.17, 0.36], -0.2, [0.21, -0.3], 0.65);
/** Lightning: thrown. The hand is drawn back beside his head with the bolt in its fingers, the chest wound open under it and his
 *  weight on the far leg; hip, chest and arm come through one after the other, and the hand stands open behind what has left it. */
export function bolt(old, K, X) {
  const hit = contactOf(old)[1], back = before(old).filter(([, k]) => k.sw).at(-1)[1], c = K.cock ?? 0.7;
  const wound = (yaw, k) => ({ ...yawed(back, yaw), two: 0, ...k, ...BOLT_FEET(yaw) });
  const cast = {
    yaw: -0.14, hip: -0.14, spY: -0.18, bY: -0.2, bZ: -0.04, pitch: 0.11, spX: 0.03, hdY: 0.24, hdX: -0.03, lP: [0.75, -0.5, 0.1], ...BOLT_FEET(-0.14),
  };
  return [
    [c * 0.45, { gather: true, ...wound(0.45, { hip: 0.05, bY: -0.15, bZ: -0.03, pitch: 0.03, lH: [0.17, -0.06, 0.28], lP: [0.9, -0.3, -0.3], hdY: -0.34 }), ...hand('claw', 0.45, [0.2, 0.9], [-0.4, 0.3], 0.8), ...steel(X, 0.45, 0.5, 1.0) }],
    [c, { ...wound(0.74, { hip: 0.16, spY: 0.12, bY: -0.2, bZ: -0.13, pitch: -0.05, roll: -0.05, lH: [0.25, 0.09, 0.02], lP: [0.9, -0.25, -0.5], hdY: -0.62, hdX: 0.02 }), ...hand('claw', 0.74, [2.2, 1.25], [0, 0.35]), ...steel(X, 0.74, 2.3, 0.9) }],
    [1, { ...under(hit, { ...cast, ...hand('palm', -0.14, [-0.15, 0.5], [0, -0.9]) }, X), ...steel(X, -0.14, -0.05, 0.12), e: 'i' }],
    ...after(old).map(([u, k]) => [u, { ...under(k, { ...cast, bZ: 0.02, bY: -0.21, ...hand('palm', -0.14, [-0.1, 0.95], [0, -0.55]) }, X), ...steel(X, -0.14, 0, 0.2) }]),
  ];
}

/** The pull: he leans out over the near leg with the hand open and hooked, it shuts on what it has, and the hips go back with it. */
export function pull(old, K, X) {
  const hit = contactOf(old)[1], pre = before(old).filter(([, k]) => k.sw), out = [];
  const reach = (yaw, k) => ({ hip: -0.08, spY: -0.1, pitch: 0.12, spX: 0.05, hdY: 0.1, hdX: -0.04, lP: [0.75, -0.45, 0.1], ...k, yaw, ...legs(yaw, [-0.15, 0.38], -0.2, [0.21, -0.28], 0.62) });
  pre.forEach(([u, k], i) => {
    const last = i === pre.length - 1, y = last ? -0.16 : -0.06;
    out.push([last ? 0.88 : 0.52, { ...yawed(k, y), two: 0, bY: k.bY - 0.02, bZ: last ? 0.13 : 0.09, ...reach(y), lH: last ? [0.0, 0.0, 0.5] : [0.03, 0.05, 0.47], ...hand(last ? 'fist' : 'claw', y, [0, last ? 0.1 : 0.45], [0, last ? -1.4 : -0.9]), ...steel(X, y, last ? 0.25 : 0, last ? 0.85 : 0.5) }]);
  });
  const home = {
    yaw: 0.68, hip: 0.14, spY: 0.1, bY: -0.24, bZ: -0.15, pitch: -0.04, spX: 0.04, roll: -0.04, hdY: -0.62, hdX: 0.02, lP: [0.8, -0.1, -0.7],
    ...legs(0.68, [-0.13, 0.26], -0.2, [0.22, -0.38], 0.75), ...hand('fist', 0.68, [-0.1, 0.15], [0.6, 1.2]),
  };
  out.push([1, { ...under(hit, home, X), ...steel(X, 0.68, 0.7, 1.15), e: 'i' }], ...after(old).map(([u, k]) => [u, { ...under(k, { ...home, bY: -0.22 }, X), ...steel(X, 0.68, 0.8, 1.05) }]));
  return out;
}

/** The Crushing Dark: the hand opens on him and closes little by little, the arm rising, the blade's point coming up behind; then the
 *  fist, and shoulders and hips go down with it. An arm moved over a statue. */
export function grip(old, K, X) {
  const hit = contactOf(old)[1], [first, ...rest] = before(old).filter(([, k]) => k.sw), held = rest.at(-1) ?? first;
  const F = (yaw) => legs(yaw, [-0.17, 0.26], -0.27, [0.21, -0.24], 0.58);
  const on = (k, yaw, o) => ({ ...yawed(k, yaw), two: 0, lP: [0.75, -0.45, 0.1], ...F(yaw), ...o });
  const down = { yaw: 0.36, hip: 0.1, spY: 0.1, bY: -0.27, bZ: 0.02, pitch: 0.2, spX: 0.1, roll: -0.06, hdX: 0.02, hdY: -0.4, lP: [0.85, -0.35, -0.3], ...F(0.36), ...hand('fist', 0.36, [0, 0.05], [0, -1.5]) };
  return [
    [0.3, on(first[1], 0.08, { bY: -0.11, bZ: 0.02, pitch: 0.03, lH: [0.05, 0.0, 0.46], ...hand('claw', 0.08, [0, 0.55], [0, -0.8]), ...steel(X, 0.08, 0.2, 1.05) })],
    [0.78, on(held[1], -0.08, { hip: -0.05, spY: -0.08, bY: -0.15, bZ: 0.05, pitch: 0.02, spX: -0.02, lH: [0.04, 0.15, 0.48], rH: [-0.13, -0.38, -0.04], sw: [held[1].sw[0] + (held[1].yaw ?? 0) + 0.08, held[1].sw[1] + 0.32], hdY: 0.04, ...hand('claw', -0.08, [0, 0.85], [0, -0.6]), ...steel(X, -0.08, 0.3, 1.32) })],
    [0.88, on(held[1], -0.1, { hip: -0.05, spY: -0.09, bY: -0.14, bZ: 0.06, pitch: 0.0, spX: -0.03, lH: [0.04, 0.18, 0.47], rH: [-0.13, -0.37, -0.05], sw: [held[1].sw[0] + (held[1].yaw ?? 0) + 0.1, held[1].sw[1] + 0.36], hdY: 0.06, ...hand('claw', -0.1, [0, 0.95], [0, -0.5]), ...steel(X, -0.1, 0.5, 1.42) })],
    [1, { ...over(X, under(hit, down, X)), ...steel(X, 0.36, 0.1, -0.4), e: 'i' }],
    ...after(old).map(([u, k]) => [u, { ...over(X, under(k, { ...down, bY: -0.25, pitch: 0.17 }, X), 0.32), ...steel(X, 0.36, 0.15, -0.46) }]),
  ];
}

/** Stones hurled: scooped off the floor over a bent hip, carried up behind his ear, and thrown off the far leg onto the near one. */
export function hurl(old, K, X) {
  const hit = contactOf(old)[1], [low, high] = before(old).filter(([, k]) => k.sw).map(([, k]) => k);
  const F = (yaw, z = 0.3) => legs(yaw, [-0.16, z], -0.2, [0.22, -0.28], 0.65);
  const cast = { yaw: -0.2, hip: -0.14, spY: -0.16, bY: -0.24, bZ: 0.03, pitch: 0.18, spX: 0.05, roll: 0.04, hdY: 0.24, hdX: -0.12, lP: [0.75, -0.5, 0.15], ...F(-0.2, 0.52), ...hand('palm', -0.2, [-0.1, 0.35], [0, -1.0]) };
  return [
    [0.3, { ...yawed(low, 0.42), two: 0, bY: -0.27, bZ: -0.08, pitch: 0.5, spX: 0.2, roll: -0.08, lH: [0.13, -0.42, 0.28], lP: [0.8, -0.3, -0.5], hdX: -0.36, hdY: -0.3, ...F(0.42), ...hand('claw', 0.42, [-0.4, -0.5], [-0.2, 1.0]), ...steel(X, 0.42, 0.1, 0.32) }],
    [0.8, { ...yawed(high, 0.76), two: 0, hip: 0.14, spY: 0.12, bY: -0.17, bZ: -0.15, pitch: -0.08, spX: -0.03, roll: -0.08, lH: [0.24, 0.3, 0.04], lP: [0.9, 0.1, -0.4], hdX: 0.02, hdY: -0.62, ...F(0.76), ...hand('claw', 0.76, [2.6, 1.0], [0.2, 0.9]), ...steel(X, 0.76, 2.5, 0.8) }],
    [1, { ...under(hit, cast, X), ...steel(X, -0.2, -0.05, 0.15), e: 'i' }],
    ...after(old).map(([u, k]) => [u, { ...under({ ...k, bZ: (k.bZ ?? 0) + 0.06 }, { ...cast, bY: -0.26, bZ: 0.11, pitch: 0.2 }, X), ...steel(X, -0.2, -0.1, 0.1) }]),
  ];
}

/** The hand that only seems to call: a bolt's, half drawn. */
export function feintHand(old, K, X) {
  return old.map(([u, k], i) => [u, { ...k, hip: 0.08, spY: 0.06, bZ: i ? -0.02 : -0.06, lH: i ? [0.2, 0.0, 0.3] : [0.24, 0.07, 0.1], lP: [0.9, -0.25, -0.4], ...hand('claw', at(k), [1.2, 1.2], [0, 0.3], i ? 0.5 : 1) }]);
}

const CALL_FEET = (yaw) => legs(yaw, [-0.18, 0.36], -0.12, [0.23, -0.32], 0.75);
/** The Dark Star: the hand cupped under it, chest and hips turned round what grows there, his weight going down into the far leg; then the
 *  legs push, the hips come round and the arm sends it up. */
export function star(old, K, X) {
  const hit = contactOf(old)[1], back = before(old).filter(([, k]) => k.sw).at(-1)[1];
  const round = (yaw, k) => ({ ...yawed(back, yaw), two: 0, lP: [0.9, -0.4, 0], ...CALL_FEET(yaw), flat: 1, ...hand('claw', yaw, [-1.0, 0.1], [0.3, 1.35]), ...k });
  const cast = { yaw: -0.05, hip: -0.1, spY: -0.08, bY: -0.1, bZ: 0.0, pitch: -0.02, spX: -0.12, hdX: -0.16, hdY: 0.06, lP: [0.9, 0.2, 0.1], ...CALL_FEET(-0.05), ...hand('palm', -0.05, [0, 1.2], [0, 0.25]) };
  return [
    [0.28, { gather: true, ...round(0.24, { hip: 0.06, bY: -0.15, bZ: -0.05, pitch: 0.05, spX: 0.04, lH: [0.06, -0.12, 0.33], hdX: 0.06, hdY: -0.2 }), ...steel(X, 0.24, 0.4, 0.9) }],
    [0.52, { ...round(0.42, { hip: 0.16, spY: 0.1, bY: -0.24, bZ: -0.12, pitch: 0.1, spX: 0.1, lH: [0.04, -0.16, 0.26], hdX: 0.14, hdY: -0.36 }), ...steel(X, 0.42, 0.5, 1.0) }],
    [0.85, { ...round(0.52, { hip: 0.18, spY: 0.12, bY: -0.3, bZ: -0.15, pitch: 0.1, spX: 0.12, lH: [0.05, -0.2, 0.22], hdX: 0.16, hdY: -0.46 }), ...steel(X, 0.52, 0.6, 1.05) }],
    [1, { ...under(hit, cast, X), ...steel(X, -0.05, 0.1, 1.3), e: 'i' }],
    ...after(old).map(([u, k]) => [u, { ...under(k, { ...cast, bY: -0.12 }, X), ...steel(X, -0.05, 0.1, 1.3) }]),
  ];
}

/** Called down: he goes low and gathers it off the floor on both sides of him, and is drawn up through his heels with both arms flung over
 *  his head and the chest open to it. */
export function storm(old, K, X) {
  const hit = contactOf(old)[1];
  const low = (yaw, k) => ({ two: 0, arm: 0, yaw, lP: [0.85, -0.2, -0.5], rP: [-0.85, -0.2, -0.5], ...CALL_FEET(yaw), flat: 1, ...hand('claw', yaw, [0.4, -0.8], [0, -1.1]), ...k });
  const up = { yaw: 0.06, hip: -0.04, bY: -0.06, bZ: 0.02, pitch: -0.08, spX: -0.16, hdX: -0.28, hdY: 0, ...CALL_FEET(0.06), flat: 0.95, ...hand('claw', 0.06, [0, 1.35], [0, 0.2]) };
  return [
    [0.42, { ...over(X, low(0.3, { hip: 0.1, bY: -0.19, bZ: -0.1, pitch: 0.16, spX: 0.1, lH: [0.17, -0.34, 0.2], rH: [-0.12, -0.34, 0.2], sw: [-0.85, -0.3], hdX: 0.14, hdY: -0.26 })), ...steel(X, 0.3, 1.0, -0.3) }],
    [0.74, { ...over(X, low(0.34, { hip: 0.1, bY: -0.33, bZ: -0.14, pitch: 0.26, spX: 0.14, lH: [0.2, -0.39, 0.1], rH: [-0.15, -0.37, 0.14], sw: [-1.0, -0.36], hdX: 0.04, hdY: -0.3 })), ...steel(X, 0.34, 1.3, -0.34) }],
    [1, { ...under(hit, up, X), ...steel(X, 0.06, 0.2, 1.45), e: 'i' }],
    ...after(old).map(([u, k]) => [u, { ...under(k, { ...up, bY: -0.08 }, X), ...steel(X, 0.06, 0.2, 1.45) }]),
  ];
}
