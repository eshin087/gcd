import { DIM } from '../../player/heroDims.js';
import { contactOf, mix, turned, turnThrough } from '../duelist/drawnParts.js';
import { after, before, fall as fallKeys, flip as flipKeys, legs, pathOf, round } from './drawnCuts.js';
import { storm as call } from './drawnCasts.js';
import { add, azElOf, dirOf, frame, off, on, plain, sub } from './drawnFrame.js';
import { backflip as overBack } from './drawnSabres.js';

// FORM 3 AS IT IS DRAWN: A STAFF WITH A BLADE AT EACH END (drawnKeys.js; `?anatomy=poses`, ADR-boss-anatomy). It was held like the one
// blade: chest square to it, both fists side by side on the hilt, and its other half, longer than the first, stood through his belly in
// every blow. Now he stands beside it. The right fist and the leading blade are where the fight has them; his chest is turned along the
// staff with the right shoulder first, the staff passes a hand before his ribs, and the left fist holds it a forearm further back.
//
// It stays on that side of him in every blow, so it never has to go through him between two of them: a cut from his right winds his
// chest up to the right and turns it through to the left; a backhand winds it up to the left, his back half shown, and turns it out to
// the right again. The turn of the hips swings it, the arms only hold it there.
//
// Functions as in drawnCuts.js: (the keys it ships with, what its generator was asked for, what stands round it) => keys. Azimuths are
// the world's (0 at the hero, + to his left).

const { sin, cos, min, max, abs, sign, hypot, sqrt, PI } = Math;
const TAU = PI * 2, ANK = DIM.ankle;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, k) => a + (b - a) * k;

/** m, half of him with what he wears: across, and front to back. */
const ACROSS = 0.19, THROUGH = 0.14;
/** How far behind the right fist the left one holds the staff: at most (the end of the grip), and at least. */
export const POLE = 0.33;
const NEAR = 0.1, LEFT_REACH = 0.485, LEFT_NEAR = 0.3;

/**
 * A key that holds the staff beside him.
 *
 *   c, twist   where his chest looks, and how much of that is his spine's (the rest his hips')
 *   lean, to   how far he leans, and where to
 *   a, el      where the leading blade points
 *   L, h       how far out the right arm is (m from its shoulder), its fist's height over the chest joint
 *   H          the right fist's place, where a blow has one: his body goes where that asks (else `bX`, `bZ` say where he is)
 *   by         … a place it is to be near, his body staying about where it is
 *
 * The rest are a key's own fields.
 */
export function hold({ c, twist = 0.35, lean = 0.1, to = 0, a, el = 0, L = 0.46, h = -0.1, H = null, by = null, gap = 0.07, ...k }, G) {
  const yaw = c - twist, u = [sin(a), cos(a)], n = [cos(a), -sin(a)], D = dirOf([a, el]);
  const ps = c - a - PI / 2, least = hypot(ACROSS * sin(ps), THROUGH * cos(ps)) + gap;
  const q = {
    two: 1, arm: 0, hip: 0, spX: 0.03, spZ: 0, bX: 0, bZ: 0, hdX: -0.05, ...k,
    yaw, spY: twist, pitch: lean * cos(to - yaw), roll: -lean * sin(to - yaw), hdY: clamp(-c, -1.12, 1.12),
  };
  let f, P, s = 0.2, d = least;
  for (let i = 0; i < 2; i++) {
    f = frame(plain(q, G));
    let y = H ? H[1] : by ? by[1] : f.Cp[1] + h;
    const t = clamp((y - s * Math.tan(el) - f.Hp[1]) / (f.Cp[1] - f.Hp[1]), 0, 1), S = f.S.r;
    const X = [lerp(f.Hp[0], f.Cp[0], t), lerp(f.Hp[2], f.Cp[2], t)];
    if (by && i) {
      const go = (v, m) => { for (let j = 0; j < 2; j++) { q[j ? 'bZ' : 'bX'] += v[j] * m; X[j] += v[j] * m; S[j * 2] += v[j] * m; } };
      const far = (by[0] - X[0]) * n[0] + (by[2] - X[1]) * n[1];
      d = clamp(far, least - 0.04, least + 0.12);
      go(n, clamp(far - d, -0.05, 0.05));
      const on = (by[0] - X[0]) * u[0] + (by[2] - X[1]) * u[1], e = [X[0] + n[0] * d - S[0], X[1] + n[1] * d - S[2]], eu = e[0] * u[0] + e[1] * u[1];
      const most = -eu + sqrt(max(0, eu * eu - e[0] * e[0] - e[1] * e[1] - (y - S[1]) ** 2 + L * L));
      go(u, clamp(on - most, 0, 0.06));
      f = frame(plain(q, G));
    }
    const w = [X[0] + n[0] * d - S[0], X[1] + n[1] * d - S[2]], wu = w[0] * u[0] + w[1] * u[1];
    if (!H) { // (no lower than his arm goes at that distance)
      const most = sqrt(max(0.01, L * L * 0.96 - (w[0] * n[0] + w[1] * n[1]) ** 2));
      y = clamp(y, S[1] - most, S[1] + most);
    }
    const free = sqrt(max(0, wu * wu - w[0] * w[0] - w[1] * w[1] - (y - S[1]) ** 2 + L * L));
    s = by ? clamp((by[0] - X[0]) * u[0] + (by[2] - X[1]) * u[1], -wu - free, -wu + free) : -wu + free;
    P = [X[0] + n[0] * d + u[0] * s, y, X[1] + n[1] * d + u[1] * s];
    if (H) {
      q.bX += H[0] - P[0];
      q.bZ += H[2] - P[2];
      f = frame(plain(q, G));
      P = H;
    }
  }
  // the left fist: as far back along the grip as its arm goes
  const v = sub(P, f.S.l), vD = v[0] * D[0] + v[1] * D[1] + v[2] * D[2];
  const reach = (r) => sqrt(max(0, vD * vD - v[0] * v[0] - v[1] * v[1] - v[2] * v[2] + r * r));
  let g = clamp(vD + reach(LEFT_REACH), NEAR, POLE);
  if (abs(g - vD) < reach(LEFT_NEAR)) g = max(NEAR, vD - reach(LEFT_NEAR)); // (it slides up to the other before its elbow folds shut)
  const pole = (x, y, z) => { const [px, pz] = turned(x, z, twist); return [px, y, pz]; };
  return {
    rP: pole(-0.75, -0.55, -0.35), lP: pole(0.8, -0.4, -0.45),
    ...q, rH: off(f.B, sub(P, f.S.r)), sw: azElOf(off(f.B, D)),
    ...(q.two > 0.5 ? { lH: off(f.B, sub(v, D.map((x) => x * g))), at: POLE - g } : {}),
  };
}
/** Where the fight has the staff in a key: the right fist, and where the leading blade points. (Its arm is keyed longer than it is and
 *  stops at `ARM`.) */
export function staffOf(k, G) {
  const q = plain(k, G.was ?? G), f = frame(q), [a, el] = azElOf(on(f.B, dirOf(q.sw))), H = add(f.S.r, on(f.B, q.rH.map((v) => v * min(1, ARM / hypot(...q.rH)))));
  return { H, a, el };
}
const ARM = 0.545;
/** His feet, the right one ahead, `x` to the side of the way to the hero. */
const feet = (yaw, x, front, rear, ly = 1.0) => legs(yaw, [x - 0.06, front], 0.08, [x + 0.12, rear], ly);
/** Wound up for a blow: the foot behind stands where it is pushed off from, the one ahead is still to step. */
const set = (yaw, front, ly = 1.0) => legs(yaw, [-0.12, front], 0.08, [-0.02, -0.42], ly);

/** Fields of hold that place his feet, for the key at a contact alone. */
const FEET = ['rF', 'lF', 'rFy', 'lFy', 'rK', 'lK'];
const footless = (k) => Object.fromEntries(Object.entries(k).filter(([f]) => !FEET.includes(f)));

// ---------------------------------------------------------------- through a contact
const FIELDS = ['bX', 'bY', 'bZ', 'pitch', 'yaw', 'roll', 'hip', 'hipX', 'hipZ', 'spX', 'spY', 'spZ', 'rH', 'sw', 'arm', 'ext', 'lead', 'two'];
/** Where the fight has the staff `dt` s before or after a blow's contact: its keys as its clip runs between them (duelist/poses.js `tangents`). */
function track(old, { b, G }) {
  const hit = contactOf(old)[1], g = G.was ?? G, A = before(old).filter(([, k]) => k.sw).at(-1), Z = after(old).find(([, k]) => k.sw && k.e !== 'h');
  const ta = A ? max(0.03, b.impact - b.at(A[0]) - (A[0] <= (b.def.cock ?? 0.8) + 1e-6 ? b.H : 0)) : 0, tz = Z ? max(0.03, (Z[0] - 1) * b.F) : 0, quick = hit.e === 'l' ? 1 : 2;
  const at = (a, v, z, dt) => {
    if (dt < 0) return a + (v - a) * max(0, 1 + dt / ta) ** quick;
    const dA = ta ? (v - a) / ta : 0, dZ = (z - v) / tz, m = dA * dZ > 0 ? sign(dZ) * min(abs(dA) * quick, 2.2 * abs(dZ)) : 0, x = min(1, dt / tz);
    return v + (x ** 3 - 2 * x * x + x) * m * tz + (3 * x * x - 2 * x ** 3) * (z - v);
  };
  return {
    ta,
    at(dt) {
      if (!dt || !(dt < 0 ? ta : tz)) return staffOf(hit, G);
      const q = {};
      for (const f of FIELDS) {
        const v = hit[f] ?? g[f] ?? (f === 'ext' ? 0.75 : 0), a = A?.[1][f] ?? v, z = Z?.[1][f] ?? v;
        q[f] = Array.isArray(v) ? v.map((w, i) => at(a[i], w, z[i], dt)) : at(a, v, z, dt);
      }
      return staffOf(q, G);
    },
  };
}
/** s: a blow that meets something is held a frame or two early or late (combat/contact.js), and there too his staff is where the fight's is. */
const ROUND = 0.022;
/** A blow through its contact: `from`, `at`, `to` are hold's fields (or those of another `make`: drawnGreat.js) where it is wound up,
 *  where it lands and where it goes. */
export function through(old, X, from, at, to, make = hold) {
  const { b, G } = X, F = track(old, X), T = F.at(0), out = [], hit = make({ ...at, H: T.H, a: T.a, el: T.el }, G), placed = { ...at, bX: hit.bX, bZ: hit.bZ };
  const key = (dt, k) => { const { H, a, el } = F.at(dt); return { ...make({ ...footless(k), by: H, L: 0.505, a, el }, G), e: dt < 0 ? 'i' : 'l' }; };
  if (F.ta > 2 * ROUND) out.push([1 - ROUND / b.W, key(-ROUND, mix(from, placed, (1 - ROUND / F.ta) ** 2))]);
  out.push([1, { ...hit, e: out.length ? 'l' : 'i' }]);
  if (b.F > 3 * ROUND) out.push([1 + ROUND / b.F, key(ROUND, mix(placed, to, 0.35))]);
  return out;
}

// ---------------------------------------------------------------- cuts
/** The first move out of his guard: the staff comes up beside him. */
const GATHER = { c: -0.35, twist: -0.3, a: -1.4, el: 0.4, L: 0.42, h: -0.04, lean: 0.02, bY: -0.17, bZ: -0.04, ...feet(-0.05, -0.05, 0.3, -0.3) };
export function cut(old, K, X) {
  const { G, tell } = X, { dir, fall } = pathOf(K), T = staffOf(contactOf(old)[1], G), up = max(0, fall), low = max(0, -fall);
  const pre = before(old).filter(([, k]) => k.sw), cu = pre.at(-1)[0], out = [], red = tell === 'red';
  let from, at, to;
  if (dir > 0) {
    from = red ? COIL : {
      c: -0.8, twist: -0.55, lean: 0.06, to: -0.6, a: -1.95 + 0.5 * up, el: 0.04 + 0.86 * up - 0.5 * low, L: 0.41, h: -0.1 + 0.26 * up - 0.16 * low, bX: -0.06, bZ: -0.1, bY: -0.22 - 0.05 * low + 0.03 * up,
      ...(tell === 'black' ? { lean: 0.24, to: 0, bY: -0.32, bX: 0.06, bZ: 0.02, h: 0.26, el: 0.85 } : {}), ...set(-0.25, 0.36),
    };
    at = { c: T.a + 1.1, twist: 0.35, lean: 0.13, L: 0.485, bY: -0.29 - 0.03 * fall, ...feet(0.7, -0.15, 0.6, -0.42) };
    to = { c: 1.55, twist: 0.5, lean: 0.12 + 0.08 * up, to: 0.2, a: 0.85, el: 0.02 - 0.5 * up + 0.6 * low, L: 0.44, h: -0.14 - 0.08 * up + 0.16 * low, bX: -0.15, bZ: 0.13, bY: -0.27 - 0.05 * up + 0.05 * low, ...feet(0.9, -0.15, 0.6, -0.42) };
  } else {
    from = { c: 1.95, twist: 0.6, lean: 0.05, to: 1.2, a: 1.05, el: 0.06 + 0.75 * up - 0.5 * low, L: 0.41, h: -0.08 + 0.24 * up - 0.14 * low, bX: 0.02, bZ: -0.09, bY: -0.22, ...set(1.2, 0.38, 1.3) };
    at = { c: T.a + 1.05, twist: 0.3, lean: 0.12, L: 0.485, bY: -0.3, ...feet(0.65, -0.14, 0.6, -0.42) };
    to = { c: -0.15, twist: -0.4, lean: 0.12, to: -0.4, a: -1.3, el: 0.0 - 0.5 * up + 0.55 * low, L: 0.45, h: -0.13 - 0.08 * up + 0.14 * low, bX: 0.05, bZ: 0.1, bY: -0.27, ...feet(0.2, -0.06, 0.6, -0.42) };
  }
  if (red) out.push(...coiled(pre, X));
  else {
    if (X.first) out.push([cu * 0.45, hold(dir > 0 ? { ...GATHER, el: 0.35 + 0.4 * up, ...(tell === 'black' ? { a: -1.6, el: 1.1, h: 0.2, bY: -0.12 } : {}) } : { ...GATHER, c: 0.7, twist: 0.3, a: -0.4, el: 0.3 }, G)]);
    out.push([cu, hold(from, G)]);
  }
  out.push(...through(old, X, from, at, to), [1.6, { ...hold(to, G), e: 'o' }]);
  out.push([2, { settle: true, ...hold({ ...to, a: to.a * 0.92, bY: to.bY + 0.03 }, G) }]);
  return out;
}

// ---------------------------------------------------------------- turns
/** Where his chest looks as the next blow is wound up: a whirl stops there, it does not turn back for it. */
const woundFor = (K, tell) => {
  if (!K) return 0.55;
  if (K.gen === 'cut') return pathOf(K).dir > 0 ? -0.6 : 1.3;
  if (K.gen === 'thrust') return tell === 'red' ? -0.6 : 1.1;
  return K.gen === 'spin' || K.gen === 'sweep' || K.gen === 'peril' ? -0.6 : K.gen === 'over' ? -0.3 : 0.55;
};
/** A whirl: he winds up to his right and goes round with the staff before his chest all the way. */
export function spin(old, K, X) {
  const { G } = X, hit = contactOf(old)[1], T = staffOf(hit, G), t = turnThrough(old, { coil: 1.2, into: 0.55 - woundFor(X.nextK, X.next?.def.tell) });
  if (!t) return null;
  const cu = before(t).filter(([, k]) => k.sw).at(-1)[0], y1 = contactOf(t)[1].yaw, out = [], body = { lean: 0.05, twist: 0.32 };
  // (on his way as he winds up, both feet are behind him for a moment: he leans into his run, the hips held back over them)
  const run = X.first && (X.b.def.travel?.at(-1)[1] ?? 0) > 1;
  if (X.first) out.push([cu * 0.42, hold({ ...GATHER, el: 0.25, ...(run ? { lean: 0.12, bZ: -0.06 } : {}) }, G)]);
  out.push([cu, hold({ c: -0.95, twist: -0.5, lean: run ? 0.3 : 0.06, to: -0.8, a: T.a - 1.6, el: 0.0, L: 0.41, h: -0.1, bX: -0.05, bZ: run ? -0.2 : -0.06, bY: run ? -0.2 : -0.24, ...feet(-0.45, -0.04, 0.24, -0.26) }, G)]);
  for (const [u, k] of t) {
    if (u < 1 - 1e-6) continue;
    if (k.yaw === undefined) { out.push([u, k]); continue; }
    const th = k.yaw - y1, [hx, hz] = turned(T.H[0], T.H[2], th), far = u > 1 + 1e-6;
    // (his own feet: under the hips he has now, turned as he is)
    const q = hold({ c: T.a + 1.1 + th, ...body, to: T.a + th, a: T.a + th, el: T.el, H: [hx, T.H[1] + (far && u < 1.9 ? 0.08 : 0), hz], L: 0.44, bY: k.bY ?? hit.bY, flat: k.flat ?? 0.95 }, G);
    const F = {}, y = q.yaw;
    const place = (p, x, z) => { const [fx, fz] = turned(x, z, th); return [q.bX + fx, q.bZ + fz]; };
    if (k.rF) F.rF = place(k.rF, -0.1, 0.28);
    if (k.lF) F.lF = place(k.lF, 0.14, -0.26);
    out.push([u, u > 2 + 1e-6 ? { ...k, ...F, yaw: y, rFy: y - 0.3, lFy: y + 0.6 } : { ...q, ...F, rFy: y - 0.3, lFy: y + 0.6, rK: [-0.3, 0, 1], lK: [0.45, 0, 0.9], ...(k.e ? { e: k.e } : {}) }]);
  }
  return out;
}

/** The low red one: coiled over his right leg with the staff trailing, then once round on the left foot with the other leg swept after it. */
export function sweep(old, K, X) {
  const { G } = X, hit = contactOf(old)[1], T = staffOf(hit, G), H = [T.H[0], T.H[1] + 0.045, T.H[2]], out = [];
  const legsAt = (y, r, a, up) => { const [x, z] = turned(0, r, y + a); return legs(y, up ? [x, ANK + up, z] : [x, z], y + a + 0.1, [0.02, -0.04], y + 0.35); };
  out.push(...coiled(before(old).filter(([, k]) => k.sw), X));
  const at = (th, r, a, up, o) => {
    const [x, z] = turned(H[0], H[2], th), q = hold({ c: T.a + 1.05 + th, twist: 0.3, lean: 0.62, to: T.a + 0.75 + th, spX: 0.14, hdX: -0.4, a: T.a + th, el: T.el, H: [x, H[1], z], L: 0.485, bY: -0.42, flat: 1 }, G);
    return { ...q, ...legsAt(q.yaw, r, a, up), ...o };
  };
  const { yaw, bX, bZ, rF, lF, rFy, lFy, rK, lK } = at(0, 0.6, -0.75, 0);
  out.push([1, at(0, 0.6, -0.75, 0, { e: 'i' })], ...round(X, (t, w) => [at(TAU * t, 0.6 + 0.1 * w, -0.75 - 0.2 * w, 0.16 * w), { yaw, bX, bZ, rF, lF, rFy, lFy, rK, lK }]));
  return out;
}

// ---------------------------------------------------------------- the staff raised, thrust, driven down
/** A red blow's coil: low over the rear leg, his chest wound to the right, the staff trailing behind that hip and up past the other. */
const COIL = { c: -0.75, twist: -0.5, lean: 0.34, to: -0.2, a: -2.3, el: -0.3, L: 0.42, h: -0.2, bX: -0.05, bZ: -0.1, bY: -0.35, spX: 0.1, hdX: -0.3, ...feet(-0.25, -0.04, 0.44, -0.5) };
/** … held for as long as the keys `pre` hold. */
const coiled = (pre, X) => pre.map(([u, k]) => [u, { ...hold(COIL, X.G), ...(k.e ? { e: k.e } : {}) }]);
/** Upright at his right shoulder, both hands high on it, its other end down before him: what comes down from there. */
const RAISED = { c: -0.4, twist: -0.4, lean: -0.03, a: -1.5, el: 1.2, L: 0.43, h: 0.33, bX: -0.02, bZ: -0.07, bY: -0.12, hdX: 0.02, ...feet(0, -0.04, 0.38, -0.3) };
/** The chop: he comes down beside it, the left hand pulling its end in to his ribs. */
const chop = (T) => ({ c: T.a + 0.95, twist: 0.35, lean: 0.2, L: 0.49, bY: -0.33, spX: 0.08, hdX: -0.12, ...feet(T.a + 0.6, -0.14, 0.5, -0.5) });
const DOWN = { c: 1.2, twist: 0.42, lean: 0.26, a: 0.3, el: -0.5, L: 0.46, h: -0.24, bX: -0.16, bZ: 0.08, bY: -0.36, spX: 0.1, hdX: -0.2, ...feet(0.78, -0.14, 0.5, -0.5) };
const split = (T, G) => hold({ ...chop(T), H: T.H, a: T.a, el: T.el }, G);
export function over(old, K, X) {
  const { G } = X, T = staffOf(contactOf(old)[1], G), pre = before(old).filter(([, k]) => k.sw), out = [];
  if (X.first) out.push([pre[0][0] * 0.42, hold({ ...GATHER, a: -1.5, el: 0.8, h: 0.1 }, G)]);
  for (const [u, k] of pre) out.push([u, hold({ ...RAISED, ...(k.e === 'h' ? { e: 'h', bY: -0.15, bZ: -0.1 } : {}) }, G)]);
  return [...out, ...through(old, X, RAISED, chop(T), DOWN), ...after(old).map(([u, k]) => [u, { ...(k.settle ? { settle: true } : {}), ...hold(k.settle ? { ...DOWN, bY: -0.32 } : DOWN, G), ...(k.e ? { e: k.e } : {}) }])];
}

/** A thrust: the staff lies along his chest with its point on the hero from the first moment; it is drawn back through both hands, and he
 *  goes behind it. The blue one is aimed from the cheek; the perilous one comes up out of the low coil. */
export function thrust(old, K, X) {
  const { G, tell } = X, T = staffOf(contactOf(old)[1], G), out = [], pre = before(old).filter(([, k]) => k.sw), cu = pre.at(-1)[0];
  if (tell === 'red') out.push(...coiled(pre, X));
  else {
    const aim = { c: 1.2, twist: 0.5, lean: -0.02, a: T.a - 0.04, el: T.el + 0.02, L: 0.33, h: tell === 'blue' ? 0.12 : 0.0, bX: -0.2, bZ: -0.15, bY: -0.21, hdX: 0, ...feet(0.7, -0.17, 0.32, -0.34) };
    if (X.first) out.push([cu * 0.4, hold({ ...aim, L: 0.4, bZ: -0.06, bY: -0.17, el: aim.el + 0.12 }, G)]);
    out.push([pre.length > 1 ? max(0.36, pre[0][0]) : cu, hold(aim, G)]);
    if (pre.length > 1) out.push([cu, hold({ ...aim, bZ: -0.18, bY: -0.23, e: 'h' }, G)]);
  }
  const lunge = (by) => { const q = hold({ c: T.a + 1.15, twist: 0.38, lean: 0.18, a: T.a, el: T.el, L: 0.495, bY: X.b.def.mikiri ? -0.36 : -0.33, H: [T.H[0], T.H[1], T.H[2] + by] }, G); return { ...q, ...feet(q.yaw, q.bX + 0.04, q.bZ + 0.4 - by, q.bZ - 0.64 - by) }; };
  out.push([1, { ...lunge(0), e: 'i' }]);
  for (const [u, k] of after(old)) out.push([u, { ...(k.settle ? { settle: true } : {}), ...(k.e ? { e: k.e } : {}), ...lunge(k.settle ? 0.04 : 0.07) }]);
  return out;
}

const ARMS = ['two', 'arm', 'spY', 'rH', 'rP', 'lH', 'lP', 'sw', 'at', 'hdY'];
export const armsOf = (k) => Object.fromEntries(ARMS.filter((f) => k[f] !== undefined).map((f) => [f, k[f]]));
/** Turned over in the air with the staff at his right side, clear of his legs, and down with the chop. */
export function flip(old, K, X) {
  const { G } = X, c = K.cock ?? 0.36, v = (k) => c + (1 - c) * k, T = staffOf(contactOf(old)[1], G), carry = (yaw, o = {}) => armsOf(hold({ ...RAISED, h: 0.1, c: yaw - 0.4, a: yaw - 1.25, el: 0.95, L: 0.4, lean: 0, bY: 0, ...o }, G));
  const Y = [[v(0.12), 0.04], [v(0.32), 0.04], [v(0.6), 0.08], [v(0.8), 0.24], [v(0.9), 0.42], [v(0.96), 0.58]], yawAt = (u) => Y.reduce((a, [t, y]) => (t <= u + 1e-6 ? y : a), 0.05);
  const full = (k) => ({ ...k, pitch: k.pitch + TAU });
  return flipKeys(old, K, X).map(([u, k]) => {
    if (!k.sw && !k.rH) return [u, k];
    if (u > 1.0001) {
      const q = { ...hold(DOWN, G), ...(k.e ? { e: k.e } : {}), ...(k.settle ? { settle: true } : {}) };
      return [u, (k.pitch ?? 0) > 1 ? full(q) : q];
    }
    if (u > 0.9999) return [u, { ...full(split(T, G)), e: 'l' }];
    const yaw = yawAt(u), late = u > v(0.85);
    return [u, { ...k, yaw, ...carry(yaw, u < c ? { h: u < c * 0.8 ? -0.05 : 0.2, el: u < c * 0.8 ? 0.6 : 1.1 } : late ? { h: u > v(0.93) ? 0.16 : 0.3, c: yaw + (u > v(0.93) ? 0.25 : -0.2), a: yaw - (u > v(0.93) ? 0.75 : 1.15), el: u > v(0.93) ? 0.4 : 0.95, L: 0.46 } : {}) }];
  });
}
/** The backflip, the staff carried the same way; he lands beside it and it comes across. */
export function backflip(old, K, X) {
  const { G } = X, c = K.cock ?? 0.3, v = (k) => c + (1 - c) * k, hit = contactOf(old)[1], T = staffOf(hit, G);
  const carry = (yaw, o = {}) => armsOf(hold({ ...RAISED, h: 0.05, c: yaw - 0.4, a: yaw - 1.3, el: 0.8, L: 0.4, lean: 0, bY: 0, ...o }, G));
  const land = hold({ c: T.a + 1.1, twist: 0.35, lean: 0.12, a: T.a, el: T.el, H: T.H, L: 0.485, bY: -0.27, ...feet(0.7, -0.13, 0.42, -0.4) }, G);
  return overBack(old, K, X).map(([u, k]) => {
    if (u > 1.0001 && !k.sw) return [u, { ...k, ...(k.pitch !== undefined ? { pitch: land.pitch } : {}) }];
    if (u > 1.0001) return [u, hold({ c: 1.35, twist: 0.45, lean: 0.1, a: 0.75, el: 0.02, L: 0.44, h: -0.12, bX: -0.12, bZ: 0.06, bY: -0.27, ...feet(0.85, -0.12, 0.42, -0.4), ...(k.e ? { e: k.e } : {}) }, G)];
    if (u > 0.9999) return [u, { ...land, e: 'l' }];
    if (!k.rH) return [u, k];
    const late = u > v(0.85), yaw = late ? 0.44 : u > v(0.7) ? 0.3 : k.yaw;
    return [u, { ...k, yaw, ...carry(yaw, u < c ? { h: u < c * 0.8 ? -0.12 : 0.24, el: u < c * 0.8 ? 0.5 : 1.0 } : late ? { c: yaw - 0.6, a: yaw - 1.8, el: 0.1, h: -0.05 } : {}) }];
  });
}

/** The great leap: the red coil on the floor, then the staff goes up at his right side with him and comes down with him. */
export function fall(old, K, X) {
  const { G } = X, T = staffOf(contactOf(old)[1], G), c = X.b.def.leap?.from ?? 0.36, v = (k) => c + (1 - c) * k;
  const carry = (yaw, o) => armsOf(hold({ ...RAISED, c: yaw - 0.45, a: yaw - 1.4, lean: 0, bY: 0, ...o }, G)), land = { ...DOWN, bY: -0.42, ...feet(0.78, -0.14, 0.48, -0.44) };
  return fallKeys(old, K, X).map(([u, k]) => {
    if (u > 1.0001) return [u, { ...hold(u < 1.5 ? land : { ...land, bY: -0.37 }, G), ...(k.e ? { e: k.e } : {}) }];
    if (u > 0.9999) return [u, { ...hold({ ...chop(T), H: T.H, a: T.a, el: T.el, bY: -0.29, ...feet(T.a + 0.6, -0.14, 0.48, -0.44) }, G), e: 'l' }];
    if (u > 0.94) return [u, { ...hold({ ...chop(T), H: [T.H[0], T.H[1] + 0.2, T.H[2] - 0.03], a: T.a - 0.06, el: T.el + 0.42, lean: 0.1, bY: -0.17 }, G), rF: [-0.2, ANK + 0.05, 0.48], lF: [-0.02, ANK + 0.07, -0.42], rFy: 0.08, lFy: 1, flat: 0.8, e: 'i' }];
    if (u < c - 1e-6) return [u, { ...hold({ ...COIL, bY: -0.41, ...feet(-0.25, -0.04, 0.26, -0.3) }, G) }];
    const s = (u - c) / (1 - c), yaw = s < 0.1 ? 0.1 : s < 0.6 ? 0.0 : 0.15;
    return [u, { ...k, yaw, ...carry(yaw, s < 0.1 ? { h: 0.1, el: 0.8, L: 0.42 } : { h: 0.36, el: s < 0.4 ? 1.2 : 1.0 }) }];
  });
}

/** The Rift: he turns it over as he lifts it, one end to the floor, and drives that straight down with both arms and all of his weight. */
export function plant(old, K, X) {
  const { G } = X, S = legs(0.0, [-0.13, 0.34], -0.15, [0.21, -0.32], 0.7);
  const on2 = (k, P, a, el, g) => {
    const q = { two: 1, arm: 0, ...k }, f = frame(plain(q, G)), D = dirOf([a, el]);
    return { ...q, rP: [-0.8, -0.35, 0.0], lP: [0.85, -0.3, 0.1], rH: off(f.B, sub(P, f.S.r)), lH: off(f.B, sub(sub(P, D.map((x) => x * g)), f.S.l)), at: POLE - g, sw: azElOf(off(f.B, D)) };
  };
  const drive = { pl: 1, yaw: 0.02, spY: -0.1, bY: -0.37, bZ: 0.02, pitch: 0.1, spX: 0.1, hdX: 0.2, hdY: 0.06, ...legs(0.02, [-0.14, 0.42], -0.15, [0.2, -0.4], 0.7) };
  return [
    [0.22, on2({ yaw: -0.05, spY: -0.2, bY: -0.13, bZ: -0.02, pitch: 0.02, hdX: 0.05, hdY: 0.2, ...S }, [-0.13, 1.2, 0.36], -0.9, -0.7, 0.28)],
    [0.45, on2({ yaw: -0.1, spY: -0.25, bY: -0.03, bZ: 0.02, pitch: 0.2, hdX: 0.0, hdY: 0.3, ...S }, [-0.06, 1.5, 0.33], 0, -1.48, 0.18)],
    [0.82, on2({ pl: 1, yaw: -0.1, spY: -0.27, bY: 0.01, bZ: 0.0, pitch: 0.13, spX: -0.03, hdX: 0.06, hdY: 0.32, ...S, flat: 0.8 }, [-0.05, 1.59, 0.31], 0, -1.5, 0.17)],
    [1, { ...on2(drive, [-0.05, 0.85, 0.46], 0, -1.5, 0.17), e: 'i' }],
    // (the shared body folds him over a falling blow by half a right angle: back against that, his hands as high on it as they were)
    [1.34, on2({ ...drive, bY: -0.38, pitch: 0.0, spX: 0.06 }, [-0.05, 0.93, 0.38], 0, -1.5, 0.17)],
    [2, on2({ ...drive, bY: -0.38, pitch: -0.14, spX: 0.03 }, [-0.05, 1.02, 0.29], 0, -1.5, 0.17)],
  ];
}

// ---------------------------------------------------------------- one hand on it
/** The staff in the right hand alone, along that side of him: beside the hip, its point up ahead, the other end low behind. */
const AT_SIDE = [-0.31, -0.31, 0.05];
export function aside(k, G, { at = AT_SIDE, el = 0.32, az = -0.06 } = {}) {
  const q = { ...k, two: 0, arm: 0 }, f = frame(plain(q, G)), c = Math.atan2(f.C[2], f.C[8]), [x, z] = turned(at[0], at[2], c), P = [f.Cp[0] + x, f.Cp[1] + at[1], f.Cp[2] + z];
  return { ...q, rH: off(f.B, sub(P, f.S.r)), rP: [-0.7, -0.1, -0.7], sw: azElOf(off(f.B, dirOf([c + az, el]))) };
}
/** What his left hand casts, with the staff out of its way. */
export const besides = (make) => (old, K, X) => make(old, K, X)?.map(([u, k]) => [u, k.sw || k.rH ? aside(k, X.G, X.staff) : k]) ?? null;

/** Both arms thrown up, the staff upright outside his right shoulder. */
export function storm(old, K, X) {
  const keys = call(old, K, X), i = keys.findIndex(([u]) => u > 1 - 1e-6), low = keys[i - 1][1], up = keys[i][1];
  const out = keys.map(([u, k]) => [u, u < 1 - 1e-6 ? aside(k, X.G, { at: [-0.34, u < 0.6 ? -0.3 : -0.33, 0.1], el: 0.24, az: -0.5 }) : k]);
  // (lifted before it is stood up: its other end is as long as he is tall)
  out.splice(i, 0, [0.9, { ...aside(mix(low, up, 0.4), X.G, { at: [-0.36, 0.14, 0.14], el: 0.5, az: -0.4 }), e: 'i' }]);
  return out;
}

// ---------------------------------------------------------------- and back to his guard
/** Where his chest looks in the last key (`left` below: what a move's last beat left). */
export const turnOf = (keys) => {
  const k = keys.filter(([, q]) => q.sw && q.yaw !== undefined).at(-1)?.[1], c = k ? k.yaw + (k.spY ?? 0) + (k.hip ?? 0) : 0;
  return c - TAU * Math.round(c / TAU);
};
/** He comes back beside it the way it went; `time`: what the blow has left him for it (s). */
export function recover(left, on, time, G) {
  const S = feet(0.15, -0.04, 0.24, -0.24, 0.7), near = { c: 0.4, twist: 0.22, lean: 0.03, a: -0.95, el: 0.05, L: 0.42, h: -0.1, bX: -0.03, bZ: 0.0, bY: -0.13, ...S };
  if (left < 0.5) return time < 0.25 ? null : [[on(0.5), hold({ ...near, c: min(0.1, left + 0.15), twist: 0.0, a: -1.25 }, G)]];
  if (time < 0.3) return [[on(0.5), hold({ ...near, c: 0.6, twist: 0.3, a: -0.7 }, G)]];
  const u = on(0.36);
  return [[u, hold({ c: 0.95, twist: 0.4, lean: 0.05, a: -0.2, el: -0.12, L: 0.42, h: -0.14, bX: -0.1, bZ: 0.02, bY: -0.2, ...feet(0.55, -0.08, 0.42, -0.34) }, G)], [max(u + 0.18, on(0.7)), hold(near, G)]];
}
