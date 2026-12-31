import { DIM } from '../../player/heroDims.js';
import { JOINTS } from '../duelist/joints.js';
import { GUARD } from './poses.js';

// WHERE THE JOINTS OF A POSE ARE (`?anatomy=poses`; ADR-boss-anatomy): what Anselm's drawn keys (drawnKeys.js and the files beside
// it) are worked out with. A key says how he stands; his hand has to be where the fight's is. So the body is posed first and the
// hand is put there after: these are the animator's own joints (anim.js `apply`) in plain numbers, read when a move is realised,
// never in a frame.
//
// Model metres, +x his LEFT, +y up, +z the way he faces, the floor at y 0. Angles in radians, + to his left / down in front.

const ANK = DIM.ankle, UA = DIM.upperArm, FA = DIM.foreArm;
export const ARM = UA + FA;

const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1);
const len = (a) => Math.hypot(a[0], a[1], a[2]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const step = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), F = { RH: 'rH', LH: 'lH', RP: 'rP', LP: 'lP' };

// a turn: yaw, then pitch, then roll (the joints' own order), by rows
const rot = (x, y, z) => {
  const cx = Math.cos(x), sx = Math.sin(x), cy = Math.cos(y), sy = Math.sin(y), cz = Math.cos(z), sz = Math.sin(z);
  return [cy * cz + sy * sx * sz, sy * sx * cz - cy * sz, sy * cx, cx * sz, cx * cz, -sx, cy * sx * sz - sy * cz, sy * sz + cy * sx * cz, cy * cx];
};
const mul = (a, b) => [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => a[r * 3] * b[c] + a[r * 3 + 1] * b[c + 3] + a[r * 3 + 2] * b[c + 6]));
const to = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
const back = (m, v) => [m[0] * v[0] + m[3] * v[1] + m[6] * v[2], m[1] * v[0] + m[4] * v[1] + m[7] * v[2], m[2] * v[0] + m[5] * v[1] + m[8] * v[2]];

/** The soft end of an arm's reach as the fight's animator has it: how far out a hand asked for `l` m from its shoulder comes. */
export const soft = (l) => { const d = 0.78 * ARM, s = 0.175 * ARM; return l > d ? d + s * (1 - Math.exp(-(l - d) / s)) : l; };

/** The joints of a whole pose: B the body's turn, C the chest's, sR sL the shoulders, hR hL the hips, neck. */
export function jointsOf(k) {
  const B = rot(k.pitch ?? 0, k.yaw ?? 0, k.roll ?? 0), P = mul(B, rot(k.hipX ?? 0, k.hip ?? 0, k.hipZ ?? 0)), C = mul(P, rot(k.spX ?? 0, k.spY ?? 0, k.spZ ?? 0));
  const pelvis = add([k.bX ?? 0, DIM.pivot + (k.bY ?? 0), k.bZ ?? 0], to(B, DIM.pelvis)), chest = add(add(pelvis, to(P, DIM.spine)), to(C, DIM.chest));
  const at = (M, o, v, s) => add(o, to(M, [v[0] * s, v[1], v[2]]));
  return {
    B, P, C, pelvis, chest, neck: add(chest, to(C, DIM.neck)),
    sR: at(C, chest, DIM.gripShoulder, -1), sL: at(C, chest, DIM.shoulder, 1), hR: at(P, pelvis, DIM.hip, -1), hL: at(P, pelvis, DIM.hip, 1),
  };
}

/** Where a pose has a hand (`s` 'R' | 'L') in the fight: with its soft reach. */
export function handAt(k, s) {
  const J = jointsOf(k), v = k[F[s + 'H']], l = len(v) || 1;
  return add(J['s' + s], to(J.B, v), soft(l) / l);
}
/** How far the drawn body's shoulder goes along with a hand (joints.js `_arm`: his hand goes with it), model metres. */
export function collar(J, s, v) {
  const C = JOINTS.collar, w = back(J.C, v), d = len(w) || 1, out = s === 'L' ? 1 : -1, far = d / ARM, u = w[1] / d, f = w[2] / d, x = (w[0] / d) * out;
  const up = C.up * step(0.05, 0.85, u) * step(0.35, 0.9, far), across = C.across * step(0.1, 0.7, -x) * step(0.3, 0.9, far);
  const on = C.on * step(0.35, 0.95, f) * step(0.78, 0.99, far) - C.back * step(0.25, 0.9, -f) * step(0.3, 0.8, far);
  return to(J.C, [-across * out, up, on + 0.5 * across]);
}
/** Where the drawn body has that hand: shoulder, arm, and the shoulder's own way with it. */
export function drawnAt(k, s) {
  const J = jointsOf(k), v = to(J.B, k[F[s + 'H']]);
  return add(add(J['s' + s], v), collar(J, s, v));
}
/** The pose with that hand drawn at `at`: the arm reaches as far as it is. */
export function putHand(k, s, at) {
  const J = jointsOf(k), S = J['s' + s];
  let v = sub(at, S);
  for (let i = 0; i < 4; i++) v = sub(at, add(S, collar(J, s, v)));
  const l = len(v);
  return { ...k, [F[s + 'H']]: back(J.B, l > 0.545 ? v.map((x) => (x * 0.545) / l) : v) };
}
/** The elbow of a pose. */
export function elbowAt(k, s) {
  const J = jointsOf(k), S = J['s' + s], v = to(J.B, k[F[s + 'H']]), d = clamp(len(v), 0.1, ARM * 0.998), a = unit(v), p = to(J.B, k[F[s + 'P']]), n = unit(add(p, a, -dot(p, a)));
  const on = (UA * UA + d * d - FA * FA) / (2 * d);
  return add(add(S, a, on), n, Math.sqrt(Math.max(0, UA * UA - on * on)));
}
/** The knee of a pose. */
export function kneeAt(k, s) {
  const J = jointsOf(k), H = J['h' + s], v = sub(k[s === 'R' ? 'rF' : 'lF'], H), d = clamp(len(v), 0.1, (DIM.thigh + DIM.shin) * 0.998), a = unit(v), p = to(J.B, k[s === 'R' ? 'rK' : 'lK']), n = unit(add(p, a, -dot(p, a)));
  const on = (DIM.thigh * DIM.thigh + d * d - DIM.shin * DIM.shin) / (2 * d);
  return add(add(H, a, on), n, Math.sqrt(Math.max(0, DIM.thigh * DIM.thigh - on * on)));
}
/** Where foot `s` stands for that leg to be a strut: on the floor, as far across as the pose has it, the leg `reach` of straight behind
 *  (or, `way` 1, before) its hip. Straight is what keeps the heel down: a knee that gives there leans the shin over the toes, the
 *  heel comes up (joints.js) and the knee sinks. */
export function strut(k, s, reach = 0.988, way = -1) {
  const H = jointsOf(k)['h' + s], f = k[s === 'R' ? 'rF' : 'lF'], l = reach * (DIM.thigh + DIM.shin);
  return [f[0], ANK, H[2] + way * Math.sqrt(Math.max(0.01, l * l - (H[1] - ANK) ** 2 - (f[0] - H[0]) ** 2))];
}
/** A place on top of a thigh, `t` of the way to its knee, for the hand of that side to rest on (the wrist's: over it). */
export function onThigh(k, s, t = 0.72, over = 0.1) {
  const H = jointsOf(k)['h' + s], K = kneeAt(k, s), a = unit(sub(K, H)), n = unit(add([0, 1, 0], a, -a[1]));
  return add(add(H, sub(K, H), t), n, over);
}
/** The arm laid by its ELBOW: the upper arm along `out`, the forearm from there along `way` (chest axes). */
export function elbowOut(k, s, out, way) {
  const J = jointsOf(k), u = unit(to(J.C, out)), v = add(u.map((x) => x * UA), unit(to(J.C, way)), FA), a = unit(v), n = add(u, a, -dot(u, a));
  return { ...k, [F[s + 'H']]: back(J.B, v), [F[s + 'P']]: unit(back(J.B, n)) };
}
/** A way in the room (his root's own space) as the chest has it. */
export const lineIn = (k, v) => back(jointsOf(k).C, unit(v));
/** … and the way its forearm lies, in the body's own axes. */
export const forearm = (k, s) => { const J = jointsOf(k); return unit(back(J.B, sub(add(J['s' + s], to(J.B, k[F[s + 'H']])), elbowAt(k, s)))); };

/** He stands so that arm `s` is stretched to `at` in one line, `az` off straight ahead (+ to his left): the body is carried there
 *  under it. `long`: how far from the shoulder the hand is. */
export function behind(k, s, at, az = 0, long = 0.535) {
  const J = jointsOf(k), S = J['s' + s], up = at[1] - S[1], flat = Math.sqrt(Math.max(0.01, long * long - up * up));
  const v = [flat * Math.sin(az), up, flat * Math.cos(az)], c = collar(J, s, v);
  return putHand({ ...k, bX: (k.bX ?? 0) + at[0] - v[0] - c[0] - S[0], bZ: (k.bZ ?? 0) + at[2] - v[2] - c[2] - S[2] }, s, at);
}

const azOf = (v) => Math.atan2(v[0], v[2]);
/** [az, el] of a direction for the right hand's `sw`, kept ahead of him: a hand laid back past the upright has an el past 90 deg, so
 *  that two of them never lie half a turn apart. */
export function swOf(v) {
  let az = Math.atan2(v[0], v[2]), el = Math.asin(clamp(v[1], -1, 1));
  if (Math.abs(az) > Math.PI / 2) { az -= Math.sign(az) * Math.PI; el = Math.sign(el || 1) * Math.PI - el; }
  return [az, el];
}
/** The right hand on the end of its forearm (it hangs on the sword joint: `sw`, `swF`).
 *   'fist'         the wrist straight, the thumb's side to `thumb` (body axes; up)
 *   { palm: rad }  open, the fingers bent back that far off the forearm, up; `thumb` toward his left: the heel of the hand leads */
export function handOn(k, how, thumb = null) {
  const f = forearm(k, 'R'), n0 = thumb ?? [0, 1, 0], n = unit(add(n0, f, -dot(n0, f)));
  if (how === 'fist') return { ...k, sw: swOf(n), swF: f };
  const e = how.palm, z = unit(add(f.map((x) => x * Math.cos(e)), n, Math.sin(e)));
  return { ...k, sw: swOf(z), swF: unit(cross(n, f)) };
}

/** A pose finished: what a key does not say follows from what it says. `G` the guard every field starts from.
 *   feet    [x, z] stands on the floor; knees look where their feet do
 *   head    the face on the hero: turned back by all the trunk is turned, up by all it is bent, as far as a neck goes
 *   hands   rHc lHc rPc lPc: a hand and its elbow's side as the CHEST has them; atR atL: a hand drawn at a place in the room
 *           (model metres); `hand`: how the right one lies on its forearm (handOn; false: as `sw` says)
 *   strut   'R' | 'L': that leg straight behind him, its foot where that puts it */
export function whole(G, p) {
  const o = { ...G, ...p };
  for (const f of ['rF', 'lF']) if (o[f].length === 2) o[f] = [o[f][0], ANK, o[f][1]];
  if (o.strut) o[o.strut === 'R' ? 'rF' : 'lF'] = strut(o, o.strut);
  delete o.strut;
  const T = o.yaw + o.hip + o.spY;
  if (p.hdY === undefined) o.hdY = clamp(-T * 0.96, -1.15, 1.15);
  if (p.hdX === undefined) o.hdX = 0.09 - 0.85 * (o.pitch + o.spX) * Math.cos(o.yaw + o.hip);
  for (const [f, y, s] of [['rK', 'rFy', -1], ['lK', 'lFy', 1]]) {
    if (p[f]) continue;
    const a = o[y] - o.yaw + s * 0.06;
    o[f] = [Math.sin(a), 0, Math.cos(a)];
  }
  if (p.rHc || p.lHc || p.rPc || p.lPc) {
    const J = jointsOf(o);
    for (const f of ['rH', 'lH', 'rP', 'lP']) if (p[f + 'c']) { o[f] = back(J.B, to(J.C, p[f + 'c'])); delete o[f + 'c']; }
  }
  let q = o;
  for (const s of ['R', 'L']) if (p['at' + s]) { q = putHand(q, s, p['at' + s]); delete q['at' + s]; }
  const how = p.hand ?? (p.sw ? false : 'fist');
  if (how) q = handOn(q, how, p.thumb);
  delete q.hand;
  delete q.thumb;
  return q;
}
/** A hand's offset as the chest has it, and back into the body's own axes. */
export const inChest = (k, v) => { const J = jointsOf(k); return back(J.C, to(J.B, v)); };
export const fromChest = (k, v) => { const J = jointsOf(k); return back(J.B, to(J.C, v)); };

const HIPS = ['bX', 'bY', 'bZ', 'pitch', 'yaw', 'roll', 'hip', 'hipX', 'hipZ', 'rF', 'lF', 'rK', 'lK', 'rFy', 'lFy', 'flat'], CHEST = ['spX', 'spY', 'spZ'];
/** On the way from `a` to `b`, each part of him as far as it is by then: his hips (and feet), his chest, the arm that strikes (`s`), the
 *  other one. The hands go with the chest they hang on, so an arm that waits is carried round, not left in the air. */
export function part(a, b, s, { hips = 0.6, chest = 0.35, hand = 0.2, off = 0.5, pole = hand } = {}) {
  let o = between(between({ ...a }, b, hips, HIPS), b, chest, CHEST);
  const o2 = { ...o }, side = (S, k, kp) => {
    const H = F[S + 'H'], E = F[S + 'P'], h0 = inChest(a, a[H]), h1 = inChest(b, b[H]), p0 = inChest(a, a[E]), p1 = inChest(b, b[E]);
    o2[H] = fromChest(o, h0.map((v, i) => v + (h1[i] - v) * k));
    o2[E] = fromChest(o, p0.map((v, i) => v + (p1[i] - v) * kp));
  };
  side(s, hand, pole);
  side(s === 'R' ? 'L' : 'R', off, off);
  o = o2;
  const T = o.yaw + o.hip + o.spY;
  o.hdY = clamp(-T * 0.96, -1.15, 1.15);
  o.hdX = a.hdX + (b.hdX - a.hdX) * chest;
  const w = s === 'R' ? hand : off;
  o.sw = a.sw.map((v, i) => v + (b.sw[i] - v) * w);
  o.swF = unit(a.swF.map((v, i) => v + (b.swF[i] - v) * w));
  return o;
}

/** Every key of the ones he ships with, its hands where the fight's soft reach had them (the drawn arms open further: `OPEN`). */
export function reached(k) {
  let o = k;
  for (const f of ['rH', 'lH']) {
    const v = k[f];
    if (!v) continue;
    const l = len(v), s = soft(l);
    if (l - s > 1e-4) o = { ...o, [f]: v.map((x) => (x * s) / l) };
  }
  return o;
}
export const reachedAll = (keys) => (keys ? keys.map(([u, k]) => [u, reached(k)]) : keys);
/** The drawn arms' own soft end: nearly straight before it gives. */
export const OPEN = Object.freeze([0.955, 0.997]);

/** Field by field between two whole poses. */
export function between(a, b, k, only = null) {
  const o = { ...a };
  for (const f of only ?? Object.keys(b)) {
    const x = a[f], y = b[f];
    if (y === undefined) continue;
    if (x === undefined || typeof y === 'string' || typeof y === 'boolean') o[f] = k < 0.5 && x !== undefined ? x : y;
    else o[f] = Array.isArray(y) ? y.map((v, i) => (x[i] ?? v) + (v - (x[i] ?? v)) * k) : x + (y - x) * k;
  }
  return o;
}
export { add, sub, len, unit, azOf, clamp, ANK, GUARD };
