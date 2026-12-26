import { contactOf, mix } from '../duelist/drawnParts.js';
import { after, aerial, before, bodyAt, cut, flip, legs, over, pathOf, sweep, thrust, yawed } from './drawnCuts.js';
import { keep } from './drawnFrame.js';

// FORM 2 AS IT IS DRAWN: TWO SABRES (drawnKeys.js; `?anatomy=poses`, ADR-boss-anatomy). One blade cut while the other hung off an arm
// that had nothing to do: across his knees, into the floor, up beside his ear. Now each has its place while the other one works: low and
// wide on its own side, its point out ahead of the hip as the cut is drawn back, swept back past the hip as it goes. Where both hands
// went to the one hilt with the second sabre still in the left (the overheads, the somersault), both blades are raised and fall side by
// side.
//
// Functions as in drawnCuts.js: (the keys it ships with, what its generator was asked for, what stands round it) => keys.

/** The left arm and its sabre while the right one cuts (body axes; `lsw` [az, el]): under a cut from his right across him … */
const FORE = {
  gather: { lH: [0.16, -0.27, 0.29], lP: [0.8, -0.5, -0.2], lsw: [0.9, -0.36] },
  cock: { lH: [0.15, -0.23, 0.33], lP: [0.8, -0.5, 0.0], lsw: [0.75, -0.3] },
  strike: { lH: [0.3, -0.36, 0.0], lP: [0.8, 0.0, -0.6], lsw: [2.15, -0.3] },
  follow: { lH: [0.3, -0.34, -0.14], lP: [0.8, 0.1, -0.6], lsw: [2.3, -0.2] },
  settle: { lH: [0.28, -0.37, -0.06], lP: [0.8, 0.0, -0.6], lsw: [2.05, -0.32] },
};
/** … and under a backhand: beneath the arm that is drawn across, then opened the other way. */
const BACK = {
  gather: { lH: [0.2, -0.38, 0.1], lP: [0.9, -0.2, -0.5], lsw: [1.5, -0.4] },
  cock: { lH: [0.2, -0.41, 0.04], lP: [0.9, -0.1, -0.6], lsw: [1.7, -0.38] },
  strike: { lH: [0.35, -0.32, -0.06], lP: [0.75, 0.1, -0.7], lsw: [1.9, -0.25] },
  follow: { lH: [0.37, -0.27, -0.15], lP: [0.7, 0.0, -0.75], lsw: [2.1, -0.12] },
  settle: { lH: [0.33, -0.34, -0.08], lP: [0.75, 0.0, -0.7], lsw: [1.9, -0.3] },
};
const each = (T, f) => Object.fromEntries(Object.entries(T).map(([u, k]) => [u, f(k)]));
const over0 = ([x, y, z]) => [-x, y, z];
/** The same for the other arm. */
const other = (k) => ({ arm: 0, rH: over0(k.lH), rP: over0(k.lP), sw: [-k.lsw[0], k.lsw[1]] });
const L_REST = [FORE, BACK].map((T) => each(T, (k) => ({ larm: 0, ...k }))), R_REST = [FORE, BACK].map((T) => each(T, other));
/** The left arm's place under a cut of the right one that goes `dir`. */
const wing = (dir) => L_REST[dir > 0 ? 0 : 1];
export const cutR = (old, K, X) => cut(old, K, { ...X, free: wing });

/** The left sabre's cut: what the right one's is, the other way round. Its edge came to the hero `late` s after the blow's moment (it was
 *  eased after the pose, and the hold of a contact waits for the edge: combat/contact.js), so it does still: the hand is there in time, the
 *  blade comes off the wrist behind it, and what is held is the blade on him, not the arm gone past his own chin. */
export function cutL(old, K, X) {
  const { dir, fall } = pathOf(K), FH = R_REST[dir < 0 ? 0 : 1], hit = contactOf(old)[1], out = [], F = X.b.F || 0.2;
  const late = dir > 0 ? 0 : fall > 0.2 ? 0.03 : 0.065, back = late * 8, POLE = (u) => ({ lP: u < 1 ? [0.75, -0.55, -0.35] : [0.45, -0.85, -0.4] });
  for (const [u, k] of before(old)) {
    if (!k.lsw) continue;
    if (k.gather) out.push([u, { ...k, bY: -0.16, ...POLE(u), ...FH.gather }]);
    else out.push([u, { ...yawed(k, k.yaw - 0.12 * dir), bY: -0.2 - 0.07 * Math.max(0, -fall) + 0.05 * Math.max(0, fall), bZ: -0.1, pitch: 0.06 - 0.09 * fall, roll: 0.09 * dir, hdX: 0.05 * fall, ...POLE(u), ...FH.cock }]);
  }
  const at = keep(hit, { ...hit, ...bodyAt(fall, dir, 1), ...POLE(1), ...FH.strike }, X.G, { side: 'l' }), end = after(old).filter(([, k]) => k.lsw);
  // (the hand where it was, the blade short of him)
  const lag = (k, a, up) => keep(hit, { ...k, dL: undefined, lsw: [k.lsw[0] - dir * a, k.lsw[1] + up], llead: dir * a }, X.G, { side: 'l', blade: false });
  out.push([1, late ? lag(at, back, (K.from[1] - K.through[1]) * back * 0.55) : at]);
  const u0 = 1 + 0.068 / F;
  if (late) {
    if (late < 0.06) out.push([1 + late / F, { ...at, e: 'l' }]);
    out.push([u0, { ...at, e: 'l', yaw: at.yaw + (end[0][1].yaw - at.yaw) * 0.3, lsw: [at.lsw[0] + dir * 0.12, at.lsw[1]], llead: dir * 0.12 }]);
  }
  // (out of a fast string the next wind-up is the follow-through: there is no time to go past and come back)
  if (late && X.next && F < 0.2) return out;
  end.forEach(([u, k]) => {
    const rest = k.settle ? { ...FH.settle, bY: -0.22 - 0.06 * fall, pitch: 0.06 + 0.08 * fall } : FH.follow;
    // (a rising one ends before the far shoulder, under his chin; a falling one short of the floor)
    out.push([late ? Math.max(u, u0 + (0.075 / F) * (k.settle ? 1.6 : 1)) : u, { ...k, ...bodyAt(fall, dir, u), ...POLE(u), ...rest, lsw: [k.lsw[0], Math.max(-0.24, k.lsw[1])], ...(fall < -0.2 ? { dL: [-0.03, -0.2, 0.04] } : {}) }]);
  });
  return out;
}

// ---------------------------------------------------------------- both at once
/** What two hands on one hilt do, done with a sabre in each: `hit`: the right hand stays where the blow has it. */
function pair(k, hit = false) {
  const { two, ...q } = k, up = k.rH[1] > 0.1, r = hit ? k.rH : [Math.min(-0.02, k.rH[0] - 0.17), k.rH[1] - (up ? 0.04 : 0), k.rH[2]], y = k.yaw ?? 0, w = y + k.sw[0];
  const back = Math.abs(k.sw[1]) > Math.PI / 2, side = hit ? 0.12 : back ? 0 : Math.max(0.1, Math.abs(w)), rP = up ? [-0.9, 0.1, 0.4] : [-0.85, -0.35, 0];
  return {
    ...q, two: 0, arm: 0, larm: 0, rH: r, rP, lH: [-r[0], r[1], r[2]], lP: [-rP[0], rP[1], rP[2]],
    ...(hit ? { lsw: [k.sw[0] + side, k.sw[1]] } : { sw: [-side - y, k.sw[1]], lsw: [side - y, k.sw[1]] }),
  };
}
/** Both raised in a fork over his crown, then down side by side, the points low ahead of him. */
export const overBoth = (old, K, X) => over(old, K, X).map(([u, k]) => [u, u < 1 ? pair(k) : u < 1.01 ? pair(k, true) : bothDown(k)]);
const bothDown = (k) => ({ ...pair(k), yaw: 0.16, hip: -0.02, rH: [-0.02, -0.34, 0.37], lH: [0.02, -0.35, 0.35], rP: [-0.8, -0.3, -0.1], lP: [0.8, -0.3, -0.1], sw: [-0.1, -0.46], lsw: [0.08, -0.5] });
export const flipBoth = (old, K, X) => flip(old, K, X).map(([u, k]) => (k.rH ? [u, u < 1 - 1e-6 ? pair(k) : u < 1.001 ? pair(k, true) : bothDown(k)] : [u, k]));

/** The cartwheel with both blades carried round over him. */
export const aerialBoth = (old, K, X) => {
  const c = K.cock ?? 0.34, up = { lH: [0.24, 0.28, 0.06], lP: [0.9, 0.4, -0.2], lsw: [0.4, 1.25] }, k0 = (u) => (u - c) / (1 - c);
  // (the left one opens out and down as he comes round, clear of the cut)
  const down = (k) => (k < 0.7 ? null : k < 0.85 ? { lH: [0.33, 0.12, 0.05], lsw: [0.9, 0.85] } : k < 0.93 ? { lH: [0.36, -0.1, 0.02], lsw: [1.45, 0.35] } : { lH: [0.33, -0.27, 0.0], lsw: [1.9, -0.05] });
  return aerial(old, K, { ...X, free: wing, air: up }).map(([u, k]) => [u, u < 1 && k.rH ? { ...k, larm: 0, lH: over0(k.rH), lsw: [-k.sw[0], k.sw[1]], ...down(k0(u)) } : k]);
};

/** A thrust: the left sabre is a bar before him while the right one is drawn back, and goes back down its hip as that one goes. */
export const thrustR = (old, K, X) => thrust(old, K, X).map(([u, k]) => {
  if (!k.rH && !k.arm) return [u, k];
  if (X.tell === 'red' && u < 1) return [u, { ...k, larm: 0, lH: [0.16, -0.24, 0.36], lP: [0.8, -0.5, -0.1], lsw: [0.1 - (k.yaw ?? 0), -0.12] }];
  if (u < 1) return [u, { ...k, larm: 0, lH: k.gather ? [0.14, -0.2, 0.34] : [0.1, -0.08, 0.42], lsw: k.gather ? [0.2, -0.1] : [-0.95 - (k.yaw ?? 0), 0.3] }];
  return [u, { ...k, larm: 0, lsw: [2.55, u < 1.1 ? -0.12 : -0.2] }];
});

/** The low sweep with both: the second one goes round half a turn behind the first. */
export const sweepBoth = (old, K, X) => sweep(old, K, X).map(([u, k]) => (u < 1 && u >= 0.3 && K.twin ? [u, { ...k, larm: 1, lext: 0.55, llead: 0, lsw: [1.5, -0.3] }] : [u, k]));

/** Both sabres driven out at once on the run: from the cheek and the hip to the hero they went in two frames. His hips and his chest go
 *  first, the hands come after them and are fastest as they land. */
export function thrustBoth(old) {
  const [c, k] = before(old).at(-1), hit = contactOf(old)[1], w = 1 - c, HANDS = ['arm', 'ext', 'sw', 'rH', 'rP', 'larm', 'lext', 'lsw', 'lH', 'lP'];
  const at = (u, body, out) => {
    const q = mix(k, hit, body), h = mix(k, hit, out);
    for (const f of HANDS) if (f in h) q[f] = h[f];
    return [c + w * u, { ...q, e: 'l' }];
  };
  return [...before(old), at(0.3, 0.2, 0.06), at(0.55, 0.52, 0.26), at(0.78, 0.8, 0.58), [1, { ...hit, e: 'l' }], ...after(old)];
}

/** The scissor cut: both drawn back wide with the chest open, then crossed low before him, one forearm over the other. */
export function cross(old, K, X) {
  const hit = contactOf(old)[1], [[c, k]] = before(old).filter(([, q]) => q.sw), S = { rP: [-0.7, -0.6, -0.35], lP: [0.7, -0.6, -0.35] };
  const shut = { bY: -0.3, bZ: 0.13, pitch: 0.18, spX: 0.1, hdX: -0.14, yaw: 0.04 }, apart = (q, d) => ({ ...q, dH: [0, d + (q.dH?.[1] ?? 0), 0.03 + (q.dH?.[2] ?? 0)], dL: [0, (q.dL?.[1] ?? 0) - d, q.dL?.[2] ?? 0] });
  return [
    [c, { ...k, bY: -0.2, bZ: -0.12, pitch: -0.05, spX: -0.08, hdX: 0.08, arm: 1, ext: 0.62, lead: 0.1, sw: [-1.95, 0.42], larm: 1, lext: 0.62, llead: -0.1, lsw: [1.95, 0.42], ...S }],
    [1, { ...apart(keep(hit, keep(hit, { ...hit, ...shut }, X.G), X.G, { side: 'l' }), 0.035), e: 'i' }],
    ...after(old).map(([u, q]) => [u, apart({ ...q, ...shut, bY: -0.28, pitch: 0.16 }, 0.045)]),
  ];
}

/** The blade thrown: he turns away over the far leg with the arm wrapped across him, and lets it fly backhand off the near one; the arm
 *  goes on out to his right and stays there, open, for what comes back. */
export function toss(old, K, X) {
  const hit = contactOf(old)[1], [[c, k]] = before(old).filter(([, q]) => q.sw), F = (y) => legs(y, [-0.14, 0.24], 0.15, [0.22, -0.34], 0.85);
  const rest = (h, sw) => (X.form === 2 ? { larm: 0, lH: h, lP: [0.85, 0.0, -0.6], lsw: sw } : { lH: h, lP: [0.85, 0.0, -0.6] });
  const out = { yaw: -0.16, hip: -0.12, spY: -0.12, bY: -0.25, bZ: 0.12, pitch: 0.1, roll: 0.05, spX: 0.02, hdY: 0.3, hdX: -0.02 };
  return [
    [c * 0.45, { gather: true, ...yawed(k, 0.75), arm: 0.8, bY: -0.17, bZ: -0.04, hip: 0.05, pitch: 0.05, hdY: -0.65, ...rest([0.2, -0.36, 0.08], [1.5, -0.4]), ...F(0.75) }],
    [c, { ...k, yaw: 1.2, sw: [k.sw[0] - 0.05, k.sw[1]], bY: -0.26, bZ: -0.14, hip: 0.14, pitch: 0.1, roll: -0.05, spX: 0.05, hdY: -1.0, rP: [-0.5, -0.4, 0.6], ...rest([0.22, -0.38, -0.04], [1.85, -0.34]), ...F(1.2) }],
    [1, { ...keep(hit, { ...hit, ...out, ...rest([0.33, -0.33, -0.08], [1.9, -0.25]) }, X.G), e: 'i' }],
    [1.45, { ...hit, ...out, e: 'o', yaw: -0.42, bY: -0.22, bZ: 0.1, pitch: 0.04, roll: 0.02, arm: 1, ext: 1, lead: 0, sw: [-1.0, 0.2], hdY: 0.45, ...rest([0.34, -0.3, -0.14], [2.0, -0.2]) }],
    [2, { ...hit, ...out, yaw: -0.36, bY: -0.17, bZ: 0.05, pitch: 0.02, roll: 0, arm: 1, ext: 0.85, lead: 0, sw: [-0.95, 0.12], hdY: 0.4, ...rest([0.28, -0.36, -0.04], [1.7, -0.32]) }],
  ];
}
/** And taken out of the air: the hand goes out to meet it, and it is drawn in along the arm. */
export const catching = (old) => old.map(([u, k], i) => [u, {
  ...k, yaw: i ? 0.3 : 0.38, bY: i ? -0.2 : -0.17, bZ: i ? -0.06 : 0.02, pitch: 0.02, hip: i ? 0.06 : 0, ...(i ? {} : { rH: [-0.4, 0.03, 0.27] }), larm: 0, lH: [0.2, -0.36, 0.14], lP: [0.85, -0.1, -0.5], lsw: [1.3, -0.4],
}]);

/** The backflip that lets a blade's edge fly: he sinks, swings both arms up past his head and goes over behind them, knees to the chest,
 *  opens out, and has both feet under him before the cut. (A quarter over, the turn is told by what is left of it, not by what is done: a
 *  man leant back by more than a radian lies on his back to drawnReact.js, which then lays his feet as if he did.) */
export function backflip(old, K, X) {
  const c = K.cock ?? 0.3, v = (k) => c + (1 - c) * k, hit = contactOf(old)[1], TAU = Math.PI * 2, two = K.two ? 1 : 0, pairs = X.form === 2;
  const foot = (th, x, L) => [x, 0.92 - L * Math.cos(th), -L * Math.sin(th)], kn = { rK: [-0.2, 0.2, 1], lK: [0.25, 0.2, 1] };
  const arms = (rH, sw, rP = [-0.85, -0.2, -0.3]) => ({ arm: 0, rH, rP, sw, ...(two ? { two: 1 } : pairs ? { two: 0, larm: 0, lH: over0(rH), lP: over0(rP), lsw: [-sw[0], sw[1]] } : { two: 0, lH: over0(rH), lP: over0(rP) }) });
  const air = (k, th, R, L, flat, a) => [v(k), { e: 'l', bY: -0.03, pitch: th, yaw: 0.16, ...a, rF: foot(th, -0.11, R), lF: foot(th, 0.13, L), ...kn, flat }];
  const land = keep({ ...hit, pitch: 0.12 }, { ...hit, ...bodyAt(0, 1, 1), bY: hit.bY + 0.02, bZ: hit.bZ ?? 0.06, pitch: 0.12, ...(two ? {} : (X.free?.(1) ?? wing(1)).strike) }, X.G);
  if (!pairs) delete land.lsw;
  return [
    [c * 0.5, { bY: -0.35, bZ: -0.05, pitch: 0.24, yaw: 0.2, hdX: -0.16, ...arms(two ? [0.02, -0.3, 0.26] : [-0.16, -0.38, -0.02], two ? [-0.6, 0.0] : [-2.1, -0.16], [-0.8, 0.1, -0.6]), rF: [-0.15, 0.12], lF: [0.17, -0.12], rK: [-0.2, 0, 1], lK: [0.3, 0, 1], flat: 1 }],
    [c * 0.98, { e: 'i', bY: 0.0, bZ: -0.08, pitch: -0.12, yaw: 0.18, spX: -0.06, hdX: 0.04, ...arms(two ? [0.08, 0.2, 0.28] : [-0.12, 0.22, 0.3], [-0.3, 1.2]), rF: [-0.14, 0.09, 0.12], lF: [0.16, 0.085, -0.06], ...kn, flat: 0.55 }],
    air(0.13, -0.75, 0.82, 0.76, 0.1, arms([-0.14, 0.1, 0.32], [-0.5, 0.9])), [v(0.162), { e: 'l', pitch: -0.94 }], [v(0.163), { e: 'h', pitch: TAU - 0.94 }],
    air(0.33, TAU * 0.69, 0.5, 0.56, 0, arms([-0.18, -0.08, 0.3], [-0.9, 0.5])), air(0.465, TAU * 0.535, 0.48, 0.54, 0, arms([-0.19, -0.08, 0.29], [-1.05, 0.42])),
    air(0.6, TAU * 0.38, 0.48, 0.55, 0, arms([-0.2, -0.08, 0.28], [-1.2, 0.35])), air(0.79, TAU * 0.16, 0.66, 0.72, 0.3, arms([-0.24, -0.06, 0.16], [-1.6, 0.25])),
    [v(0.91), { e: 'l', bY: -0.1, bZ: 0.0, pitch: 0.04, yaw: 0.08, ...arms([-0.24, -0.1, -0.04], [-1.95, 0.12], [-0.85, 0.0, -0.6]), rF: [-0.12, 0.075, 0.27], lF: [0.2, 0.08, -0.38], ...kn, flat: 0.95 }],
    [1, { ...land, e: 'l' }],
    ...after(old).map(([u, k]) => (u < 1.01 ? [u, k] : [u, { ...k, ...bodyAt(0, 1, u), ...(two ? {} : (X.free?.(1) ?? wing(1))[u > 1.8 ? 'settle' : 'follow']), ...(pairs || two ? {} : { lsw: undefined }) }])).map(([u, k]) => { if (k.lsw === undefined) delete k.lsw; return [u, k]; }),
  ];
}
