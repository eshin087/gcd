import { DIM } from '../../player/heroDims.js';
import { contactOf, turned, turnThrough } from '../duelist/drawnParts.js';
import * as cuts from './drawnCuts.js';
import { add, azElOf, dirOf, frame, off, plain, sub } from './drawnFrame.js';
import { staffOf, through } from './drawnStaff.js';

// FORM 4 AS IT IS DRAWN: ONE LONG BLADE IN BOTH HANDS (drawnKeys.js; `?anatomy=poses`, ADR-boss-anatomy). The right arm swung it as it
// had swung the light one and the left hand was sent after the hilt: straight as a stick through his chest whenever that went to his
// right, a hand's breadth short of it, or off it. Two hands on one hilt are carried by the chest: it turns to wherever they are, and
// both elbows stay bent. The hilt is as long as his forearm: where the blade points ahead of him he stands a shoulder first, and
// its end goes past his side and not into his belly.
//
// Every blow leaves the vigil and comes back to it. From his right: the hilt at that shoulder, the blade over it, the chest wound that
// way; through, with the right foot; out over the left hip. A backhand is the same from the other side, on the other foot.
//
// Functions as in drawnCuts.js: (the keys it ships with, what its generator was asked for, what stands round it) => keys. Azimuths are
// the world's (0 at the hero, + to his left).

const { after, before, legs, pathOf, RAISE_D } = cuts, { sin, cos, min, max, hypot, sqrt, PI } = Math;
const TAU = PI * 2, ANK = DIM.ankle, OFF = DIM.offGrip;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** m: how far behind the right fist the left one takes the hilt; how far from its shoulder each of them goes with a bent elbow. */
const HILT = 0.15, LEFT = 0.5, RIGHT = 0.525;
/**
 * A key with both fists on the hilt.
 *
 *   c, twist   where his chest looks, and how much of that is his spine's (the rest his hips')
 *   lean, to   how far he leans, and where to
 *   a, el      where the blade points
 *   P          the right fist from his chest joint, in the chest's own level axes: to his left, up, ahead
 *   H          … its place, where a blow has one: his body goes where that asks, the fist `x` left of its middle, that arm `L` long
 *   by         … a place it is to be at, his body staying where it is
 *   g          how far behind it the left one holds: less where that arm would be straight
 *
 * The rest are a key's own fields.
 */
export function grip({ c, twist = 0.2, lean = 0.06, to = 0, a, el, P = null, H = null, by = null, x = -0.02, L = 0.5, g = HILT, ...k }, G) {
  const yaw = c - twist, D = dirOf([a, el]), side = [cos(c), -sin(c)], ahead = [sin(c), cos(c)];
  const q = {
    two: 1, arm: 0, hip: 0, spX: 0.03, spZ: 0, bX: 0, bZ: 0, hdX: -0.03, ...k,
    yaw, spY: twist, pitch: lean * cos(to - yaw), roll: -lean * sin(to - yaw), hdY: clamp(-c, -1.12, 1.12),
  };
  let f = frame(plain(q, G)), R = H ?? by;
  if (H) {
    const across = (H[0] - f.Cp[0]) * side[0] + (H[2] - f.Cp[2]) * side[1] - x, w = [H[0] - f.S.r[0] - side[0] * across, H[2] - f.S.r[2] - side[1] * across];
    const wide = w[0] * side[0] + w[1] * side[1], on = w[0] * ahead[0] + w[1] * ahead[1] - sqrt(max(0, L * L - wide * wide - (H[1] - f.S.r[1]) ** 2));
    q.bX += side[0] * across + ahead[0] * on;
    q.bZ += side[1] * across + ahead[1] * on;
    f = frame(plain(q, G));
  } else if (!R) R = [f.Cp[0] + side[0] * P[0] + ahead[0] * P[2], f.Cp[1] + P[1], f.Cp[2] + side[1] * P[0] + ahead[1] * P[2]];
  const r = sub(R, f.S.r), l = hypot(...r);
  if (l > RIGHT) R = add(f.S.r, r.map((v) => (v * RIGHT) / l));
  const v = sub(R, f.S.l), vD = dot(v, D), at = clamp(vD + sqrt(max(0, vD * vD - dot(v, v) + LEFT * LEFT)), OFF, g);
  const pole = (px, py, pz) => { const [qx, qz] = turned(px, pz, twist); return [qx, py, qz]; };
  return {
    rP: pole(-0.8, -0.5, -0.2), lP: pole(0.8, -0.55, -0.15),
    ...q, rH: off(f.B, sub(R, f.S.r)), sw: azElOf(off(f.B, D)), lH: off(f.B, sub(v, D.map((d) => d * at))), at: OFF - at,
  };
}

// ---------------------------------------------------------------- his feet
/** The stance of a blow, that foot ahead which its own keys have there. */
const stance = (yaw, left, front, rear) => (left ? legs(yaw, [-0.17, rear], -0.85, [0.13, front], 0.12) : legs(yaw, [-0.13, front], -0.05, [0.17, rear], 0.85));
/** … the foot behind as far back as that leg is long, his hips well ahead of it: a step further and it stood on its toes and was drawn after him. */
const REAR = -0.28;
const leads = (k) => (k.lF?.at(-1) ?? 0) > (k.rF?.at(-1) ?? 0);

// ---------------------------------------------------------------- cuts
/** A red blow's coil: the hips back over the rear leg and the trunk hinged down over the front one, the chest wound to his right with
 *  both hands at that hip and the blade trailing behind it. */
const COIL = { c: -0.85, twist: -0.5, lean: 0.42, to: -0.1, a: -2.45, el: -0.26, P: [-0.15, -0.22, 0.2], bX: -0.03, bZ: -0.1, bY: -0.38, spX: 0.12, hdX: -0.34 };
/** … of a backhand: at the other hip, the hilt drawn across him. */
const COIL_L = { ...COIL, c: 0.9, twist: 0.45, to: 0.1, a: 2.4, el: -0.2, P: [0.07, -0.16, 0.28], bX: 0.04 };
const coiled = (pre, G, left = false) => pre.map(([u, k]) => [u, { ...grip({ ...(left ? COIL_L : COIL), ...(left ? legs(0.45, [-0.17, 0.48], 0.05, [0.2, -0.52], 0.95) : legs(-0.35, [-0.16, 0.48], -0.1, [0.2, -0.54], 0.7)) }, G), ...(k.e ? { e: k.e } : {}) }]);

export function cut(old, K, X) {
  const { G, tell } = X, hit = contactOf(old)[1], T = staffOf(hit, G), { dir, fall } = pathOf(K), up = max(0, fall), low = max(0, -fall), L = leads(hit);
  const pre = before(old).filter(([, k]) => k.sw), cu = pre.at(-1)[0], out = [], black = tell === 'black', near = X.first ? 0.34 : 0.56;
  let from, at, to;
  if (dir > 0) {
    from = {
      c: -0.72, twist: -0.42, lean: 0.05, to: -0.8, a: -2.2, el: 0.45 + 0.55 * up - 0.87 * low, P: [-0.16, 0.09 + 0.1 * up - 0.29 * low, 0.31 - 0.04 * low], bX: -0.03, bZ: -0.11, bY: -0.21 - 0.05 * low + 0.03 * up,
      ...(black ? { c: -0.4, twist: -0.3, P: [-0.1, 0.36, 0.24], el: 1.1, a: -2.4, lean: 0.24, to: 0, bY: -0.32, bX: 0.07, bZ: 0.02, hdX: -0.1 } : {}), ...stance(-0.3, L, near, REAR),
    };
    at = { c: T.a + 0.9, twist: 0.4, x: -0.13, lean: 0.12 + 0.05 * fall, bY: -0.28 - 0.03 * fall, ...stance(T.a + 0.5, L, 0.62, REAR) };
    to = { c: 1.05, twist: 0.42, lean: 0.09 + 0.12 * up, to: 0.4, a: 2.05 - 0.25 * up, el: 0.04 + 0.85 * low - 0.44 * up, P: [0.1, -0.08 + 0.2 * low - 0.1 * up, 0.34], bX: -0.09, bZ: 0.13, bY: -0.25 - 0.08 * up + 0.04 * low, ...stance(0.63, L, 0.62, REAR) };
  } else {
    from = { c: 1.05, twist: 0.45, lean: 0.05, to: 0.9, a: 2.25, el: 0.35 + 0.55 * up - 0.8 * low, P: [0.13, 0.08 + 0.08 * up - 0.25 * low, 0.32], bX: 0.02, bZ: -0.1, bY: -0.21, ...stance(0.6, L, near, REAR) };
    at = { c: T.a - 0.55, twist: -0.3, x: 0.02, lean: 0.12 + 0.04 * fall, bY: -0.28 - 0.03 * fall, ...stance(T.a - 0.25, L, 0.6, REAR) };
    to = { c: -0.88, twist: -0.45, lean: 0.09 + 0.1 * up, to: -0.3, a: -1.95, el: 0.02 + 0.8 * low - 0.42 * up, P: [-0.1, -0.07 + 0.15 * low - 0.08 * up, 0.34], bX: 0.05, bZ: 0.12, bY: -0.25 - 0.06 * up, ...stance(-0.33, L, 0.6, REAR) };
  }
  if (tell === 'red') out.push(...coiled(pre, G, dir < 0));
  else {
    // (out of the vigil the hilt goes to that shoulder first, the blade still up)
    if (X.first) out.push([cu * 0.45, grip({ c: dir > 0 ? -0.32 : 0.4, twist: dir > 0 ? -0.24 : 0.2, lean: 0.02, a: dir > 0 ? -1.3 : 1.2, el: 1.15 - 0.6 * low, P: [dir > 0 ? -0.09 : 0.06, 0.04 + 0.05 * up, 0.29], bY: -0.15, bZ: -0.04, ...stance(0, L, 0.3, -0.3) }, G)]);
    out.push([cu, grip(from, G)]);
  }
  const hits = through(old, X, from, at, to, grip);
  // (a red backhand: the fight has it come out of the coil at his right, up the way it goes back, and stops it short of the hero for the
  // moment it lands. This one comes the other way, straight through that place)
  if (tell === 'red' && dir < 0 && hits.length === 3) {
    const [u, k] = hits[1], past = (d) => ({ ...k, bY: k.bY - 0.045, rH: add(k.rH, [-0.03, -0.03, 0]), lH: add(k.lH, [-0.03, -0.03, 0]), sw: [k.sw[0] + d, k.sw[1]] });
    hits[0] = [1 - 0.026 / X.b.W, { ...past(0.16), e: 'i' }];
    hits[1] = [u, past(-0.4)];
    hits[2][1].sw[0] -= 0.5;
  }
  out.push(...hits, [1.6, { ...grip(to, G), e: 'o' }], [2, { settle: true, ...grip({ ...to, a: to.a * 0.94, bY: to.bY + 0.02 }, G) }]);
  return out;
}

// ---------------------------------------------------------------- turns
/** Where his chest looks as the next blow is wound up: a whirl stops there. */
const woundFor = (K, tell) => {
  if (!K || tell === 'red') return K ? -0.7 : 0.4;
  if (K.gen === 'cut') return pathOf(K).dir > 0 ? -0.55 : 0.85;
  return K.gen === 'thrust' ? -0.35 : K.gen === 'bolt' || K.gen === 'push' ? 0.6 : 0.1;
};
/** A whirl: wound up to his right, and round on one foot with the blade before him all the way. */
export function spin(old, K, X) {
  const { G } = X, hit = contactOf(old)[1], T = staffOf(hit, G), t = turnThrough(old, { coil: 1.2, into: 0.6 - woundFor(X.nextK, X.next?.def.tell) });
  if (!t) return null;
  const cu = before(t).filter(([, k]) => k.sw).at(-1)[0], y1 = contactOf(t)[1].yaw, out = [];
  if (X.first) out.push([cu * 0.42, grip({ c: -0.35, twist: -0.25, lean: 0.02, a: -1.5, el: 0.9, P: [-0.1, 0.0, 0.29], bY: -0.15, bZ: -0.03, ...stance(0, false, 0.28, -0.28) }, G)]);
  out.push([cu, grip({ c: -0.95, twist: -0.5, lean: 0.06, to: -0.8, a: T.a - 1.7, el: 0.1, P: [-0.16, -0.03, 0.31], bX: -0.04, bZ: -0.06, bY: -0.24, ...legs(-0.45, [-0.12, 0.24], -0.2, [0.16, -0.28], 0.7) }, G)]);
  for (const [u, k] of t) {
    if (u < 1 - 1e-6) continue;
    if (k.yaw === undefined) { out.push([u, k]); continue; }
    const th = k.yaw - y1, [hx, hz] = turned(T.H[0], T.H[2], th);
    const q = grip({ c: T.a + 0.9 + th, twist: 0.3, x: -0.13, lean: 0.05, to: T.a + th, a: T.a + th, el: T.el, H: [hx, T.H[1], hz], bY: k.bY ?? hit.bY, flat: k.flat ?? 0.95 }, G);
    // (his own feet: under the hips he has now, turned as he is)
    const F = {}, y = q.yaw, place = (x, z) => { const [fx, fz] = turned(x, z, th); return [q.bX + fx, q.bZ + fz]; };
    if (k.rF) F.rF = place(-0.12, 0.28);
    if (k.lF) F.lF = place(0.15, -0.27);
    out.push([u, u > 2 + 1e-6 ? { ...k, ...F, yaw: y, rFy: y - 0.2, lFy: y + 0.65 } : { ...q, ...F, rFy: y - 0.2, lFy: y + 0.65, rK: [-0.25, 0, 1], lK: [0.45, 0, 0.9], ...(k.e ? { e: k.e } : {}) }]);
  }
  return out;
}

/** The low red one: out of the coil once round on the left foot, the other leg swept after the blade. */
export function sweep(old, K, X) {
  const { G } = X, hit = contactOf(old)[1], T = staffOf(hit, G), H = [T.H[0], T.H[1] + 0.045, T.H[2]], out = coiled(before(old).filter(([, k]) => k.sw), G);
  const legsAt = (y, r, a, up) => { const [x, z] = turned(0, r, y + a); return legs(y, up ? [x, ANK + up, z] : [x, z], y + a + 0.1, [0.02, -0.04], y + 0.35); };
  const at = (th, r, a, up, e) => {
    const [x, z] = turned(H[0], H[2], th), q = grip({ c: T.a + 0.9 + th, twist: 0.3, x: -0.13, lean: 0.6, to: T.a + 0.6 + th, spX: 0.14, hdX: -0.4, a: T.a + th, el: T.el + (th ? 0.1 : 0), H: [x, H[1] + (th ? 0.03 : 0), z], bY: -0.42, flat: 1 }, G);
    return { ...q, ...legsAt(q.yaw, r, a, up), ...(e ? { e } : {}) };
  };
  const { yaw, bX, bZ, rF, lF, rFy, lFy, rK, lK } = at(0, 0.6, -0.75, 0);
  out.push([1, at(0, 0.6, -0.75, 0, 'i')], ...cuts.round(X, (t, w) => [at(TAU * t, 0.6 + 0.1 * w, -0.75 - 0.2 * w, 0.16 * w), { yaw, bX, bZ, rF, lF, rFy, lFy, rK, lK }]));
  return out;
}

// ---------------------------------------------------------------- thrusts, and the blade driven down
/** The hilt beside his right shoulder with both hands on it, the blade level over the way to the hero from the first moment; then hips,
 *  chest and arms go behind it. The blue one is aimed from the cheek, the perilous one comes up out of the coil. */
export function thrust(old, K, X) {
  const { G, tell } = X, hit = contactOf(old)[1], T = staffOf(hit, G), out = [], pre = before(old).filter(([, k]) => k.sw), cu = pre.at(-1)[0];
  if (tell === 'red') out.push(...coiled(pre, G));
  else {
    const aim = { c: -0.42, twist: -0.3, lean: -0.02, a: T.a - 0.02, el: T.el + 0.03, P: [-0.19, tell === 'blue' ? 0.24 : 0.04, 0.3], bX: -0.02, bZ: -0.16, bY: -0.21, hdX: 0, ...legs(-0.12, [-0.14, 0.32], -0.1, [0.19, -0.36], 0.8) };
    if (X.first) out.push([cu * 0.4, grip({ ...aim, c: -0.2, twist: -0.15, el: aim.el + 0.5, P: [-0.1, 0.02, 0.32], bZ: -0.06, bY: -0.16 }, G)]);
    out.push([pre.length > 1 ? max(0.36, pre[0][0]) : cu, grip(aim, G)]);
    if (pre.length > 1) out.push([cu, grip({ ...aim, bZ: -0.19, bY: -0.23, e: 'h' }, G)]);
  }
  const lunge = (on) => { const q = grip({ c: T.a + 0.75, twist: 0.35, lean: 0.17, a: T.a, el: T.el, x: -0.13, L: 0.515, g: 0.1, bY: -0.31, H: [T.H[0], T.H[1] - 0.035, T.H[2] + on - 0.07] }, G); return { ...q, ...legs(q.yaw, [q.bX - 0.12, 0.72], 0, [q.bX + 0.16, -0.5], 0.8) }; };
  out.push([1, { ...lunge(0), e: 'i' }]);
  for (const [u, k] of after(old)) out.push([u, { ...(k.settle ? { settle: true } : {}), ...(k.e ? { e: k.e } : {}), ...lunge(k.settle ? 0.03 : 0.06) }]);
  return out;
}

/** The overhead: the hilt goes up the middle of him and over the crown with bent arms, and comes down with the back. */
const RAISED = { c: 0.28, twist: -0.02, lean: -0.05, a: -1.1, el: 1.15, P: [0.0, 0.71, 0.1], rP: RAISE_D.rP, lP: RAISE_D.lP, bY: -0.1, bZ: -0.05, hdX: 0.1, spX: -0.04 };
export function over(old, K, X) {
  const { G } = X, hit = contactOf(old)[1], T = staffOf(hit, G), pre = before(old).filter(([, k]) => k.sw), up = pre[0][0], out = [], S = legs(0.15, [-0.12, 0.4], -0.05, [0.19, -0.3], 0.8);
  out.push([X.first ? up * 0.42 : min(0.27, up * 0.6), grip({ c: 0.12, twist: 0.0, lean: 0.03, a: -0.35, el: 1.0, P: [0.0, 0.06, 0.31], bY: X.first ? -0.16 : -0.22, bZ: -0.02 }, G)]);
  pre.forEach(([u, k], i) => out.push([i || X.first ? u : max(u, 0.45), { ...grip({ ...RAISED, ...(k.e === 'h' ? { bY: -0.13, bZ: -0.08 } : {}), ...S }, G), ...(k.e ? { e: k.e } : {}) }]));
  const at = { c: T.a + 0.12, twist: 0.02, lean: 0.17, x: 0.0, spX: 0.08, hdX: -0.12, bY: -0.32, ...legs(0.15, [-0.12, 0.5], 0.0, [0.2, -0.42], 0.8) };
  const to = { ...at, c: 0.3, lean: 0.22, a: 0.6, el: -0.4, P: [0.05, -0.2, 0.42], bY: -0.35, bZ: 0.02, bX: 0.02 };
  out.push(...through(old, X, { ...RAISED, ...S }, at, to, grip), [1.6, { ...grip(to, G), e: 'o' }], [2, { settle: true, ...grip({ ...to, bY: -0.33, lean: 0.19 }, G) }]);
  return out;
}

/** The great leap: gathered with both hands at that hip, as every red blow of his. */
export function fall(old, K, X) {
  const [[u], ...rest] = cuts.fall(old, K, X);
  return [[u, grip({ ...COIL, bY: -0.41, bZ: -0.06, ...legs(-0.35, [-0.17, 0.28], -0.1, [0.22, -0.32], 0.75) }, X.G)], ...rest.map(([v, k]) => [v, k.rH === RAISE_D.rH ? { ...k, ...ALOFT } : k])];
}

/** Straight up with the long hilt: the lower hand is clear of his crown. */
const ALOFT = { rH: [0.14, 0.5, 0.18] };
const PLANT = legs(0.02, [-0.14, 0.42], -0.15, [0.2, -0.4], 0.7), DRIVEN = { c: -0.08, twist: -0.1, lean: 0.1, to: 0, spX: 0.1, bY: -0.38, bZ: 0.02, hdX: 0.18, a: 0, el: -1.5, g: 0.12, pl: 1, ...PLANT };
/** … and his weight on it, where nothing comes after it: the shared body folds him over a falling blow by half a right angle, so these lean him back against
 *  that, and the hilt he holds on to stays as high as it stood. */
const ON_IT = { ...DRIVEN, bY: -0.39, spX: 0.02, by: [-0.06, 1.17, 0.27] };
/** The blade lifted to the sky, turned over up there with the hands still high, and driven down into the floor with all of his weight. */
export function plant(old, K, X) {
  const { G } = X, S = legs(0.0, [-0.13, 0.34], -0.15, [0.2, -0.32], 0.7), high = { two: 1, arm: 0, yaw: 0.02, spY: 0, pitch: 0.16, spX: -0.02, bY: -0.01, bZ: 0.03, ...RAISE_D, ...ALOFT, ...S, flat: 0.85 };
  return [
    [0.2, grip({ c: 0.02, twist: 0, lean: 0.03, a: 0, el: 1.35, P: [0.0, 0.05, 0.3], bY: -0.14, ...S }, G)],
    [0.44, { ...high, sw: [0, 1.5], hdX: 0.16 }],
    [0.6, { ...high, bY: 0.0, sw: [0, 1.62], hdX: 0.18 }],
    [0.85, grip({ c: -0.3, twist: -0.24, lean: -0.05, bY: 0.0, bZ: -0.03, hdX: 0.05, a: 0, el: -1.42, by: [-0.04, 1.62, 0.3], g: 0.12, pl: 1, ...S, flat: 0.8 }, G)],
    [1, { ...grip({ ...DRIVEN, by: [-0.06, 1.0, 0.45] }, G), e: 'i' }],
    ...(X.next ? [[2, grip({ ...DRIVEN, bY: -0.4, lean: 0.13, by: [-0.06, 0.96, 0.45] }, G)]]
      : [[1.34, grip({ ...ON_IT, lean: -0.03, by: [-0.06, 1.08, 0.37] }, G)], [2, grip({ ...ON_IT, lean: -0.14 }, G)]]),
  ];
}
/** … and once more, where it stands: he comes up a hand under it and leans back in. */
export function night(old, K, X) {
  const { G } = X;
  return [
    [0.55, grip({ ...DRIVEN, bY: -0.31, lean: 0.04, by: [-0.06, 1.06, 0.45], hdX: 0.05 }, G)],
    [1, { ...grip({ ...DRIVEN, bY: -0.42, lean: 0.16, by: [-0.06, 0.95, 0.46], hdX: 0.26 }, G), e: 'i' }],
    [2, grip({ ...DRIVEN, bY: -0.41, lean: 0.15, by: [-0.06, 0.95, 0.46], hdX: 0.28 }, G)],
  ];
}

// ---------------------------------------------------------------- back to the vigil
/** `last`: the generator of a move's last blow, `off` where it left his hips (x, z). A string ends with the blade swept down and out, held
 *  for a breath and raised; any other blow is left one foot at a time, the body going up between them. */
export function recover(last, def, on, off, G) {
  if (last === 'night' || last === 'rift') {
    const h = last === 'night' ? 0.4 : on(0.24, 0);
    return [
      [h, grip(last === 'night' ? { ...DRIVEN, bY: -0.4, lean: 0.14, by: [-0.06, 0.96, 0.46], hdX: 0.26 } : { ...ON_IT, lean: -0.14 }, G)],
      [h + 0.2, grip({ c: -0.1, twist: -0.1, lean: last === 'night' ? 0.03 : -0.08, bY: -0.12, a: -0.3, el: -1.2, by: [-0.08, 1.38, 0.32], g: 0.12, ...legs(0, [-0.14, 0.3], -0.15, [0.2, -0.24], 0.6) }, G)],
      [h + 0.38, grip({ c: 0.0, twist: -0.04, lean: 0.0, bY: -0.08, a: -1.0, el: 0.2, P: [-0.04, 0.0, 0.34], ...legs(0, [-0.15, 0.2], -0.15, [0.19, -0.16], 0.5) }, G)],
    ];
  }
  if (last === 'storm' || last === 'star' || last === 'bolt' || last === 'push' || last === 'grip' || last === 'hurl' || last === 'pull') return null;
  const low = last === 'sweep', down = { c: -0.22, twist: -0.1, lean: 0.05, a: -1.0, el: -0.33, P: [-0.07, -0.13, 0.33], hdX: 0.02 };
  if (def.recoveryKeys) {
    const u = min(0.5, on(0.2));
    return [
      [u, grip({ ...down, bY: -0.24, ...(low ? { bZ: -0.08, ...legs(-0.12, [-0.3, 0.32], -0.35, [0.08, -0.08], 0.5) } : { bZ: 0.17, ...legs(-0.12, [-0.12, 0.42], -0.1, [0.19, -0.26], 0.7) }) }, G)],
      [u + 0.2, grip({ ...down, a: -1.08, bY: -0.17, bZ: low ? 0.0 : 0.08, ...legs(-0.12, [-0.14, 0.3], -0.12, [0.19, -0.2], 0.6) }, G)],
    ];
  }
  // (a blow that took him off to one side of his way gives him back step by step)
  const x = 0.6 * off[0], w = 0.22 * off[0];
  return [
    [on(0.4), grip({ c: 0.18, twist: 0.05, lean: low ? 0.24 : 0.1, a: -0.1, el: 0.15, P: [0.0, -0.06, 0.34], bX: x, bY: low ? -0.3 : -0.25, ...(low ? { bZ: -0.14, ...legs(0.1, [x - 0.3, 0.32], -0.35, [x + 0.08, -0.08], 0.5) } : { bZ: max(0.16, 0.6 * off[1]), ...legs(0.1, [x - 0.12, 0.6], -0.05, [x + 0.2, -0.3], 0.7) }) }, G)],
    [on(0.75), grip({ c: 0.1, twist: 0.03, lean: 0.04, a: 0, el: 0.9, P: [0.0, 0.0, 0.31], bX: w, bZ: low ? 0 : 0.06, bY: -0.13, ...legs(0.07, [w - 0.14, low ? 0.26 : 0.4], -0.1, [w + 0.19, -0.14], 0.55) }, G)],
  ];
}

/** The vigil: he stands up in it, the weight a little on the far leg; the hilt a hand lower and further out, the blade off his face. */
export const vigil = (G) => {
  const { at, spY, yaw, ...k } = grip({ c: 0.08, twist: -0.02, lean: 0, a: 0.05, el: 1.36, P: [0.01, -0.02, 0.29], g: OFF, bY: -0.045, hdX: 0.06, spX: 0, ...legs(0.1, [-0.16, 0.13], -0.15, [0.18, -0.13], 0.42) }, G);
  return { ...k, yaw, spY, rF: [-0.16, ANK, 0.13], lF: [0.18, ANK, -0.13], flat: 1 };
};
