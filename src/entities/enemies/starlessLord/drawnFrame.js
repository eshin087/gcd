import { DIM } from '../../player/heroDims.js';

// WHERE A POSE PUTS HIS HANDS (drawnKeys.js; `?anatomy=poses`, ADR-boss-anatomy): the arithmetic of a key, for whoever poses his
// body anew under a blow whose hand and blade must stay where the fight has them. A key's hand is an offset from its shoulder and its
// blade a direction in his body's axes, so hips let down, a chest turned or a trunk leant carry both along: `keep` gives the key of the
// new body the offset and the direction that put them back.
//
// Model metres, the floor at 0, +x his left, +z ahead. Joints as the rig has them (heroDims.js), each turned yaw, pitch, roll (YXZ).
// Build time only: it allocates.

const { sin, cos, max, min, PI } = Math;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, k) => a + (b - a) * k;

/** Ry(y) Rx(x) Rz(z), by rows. */
const rot = (y, x, z) => {
  const cy = cos(y), sy = sin(y), cx = cos(x), sx = sin(x), cz = cos(z), sz = sin(z);
  return [cy * cz + sy * sx * sz, -cy * sz + sy * sx * cz, sy * cx, cx * sz, cx * cz, -sx, -sy * cz + cy * sx * sz, sy * sz + cy * sx * cz, cy * cx];
};
const mul = (a, b) => [0, 1, 2].flatMap((i) => [0, 1, 2].map((j) => a[i * 3] * b[j] + a[i * 3 + 1] * b[j + 3] + a[i * 3 + 2] * b[j + 6]));
export const on = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
export const off = (m, v) => [m[0] * v[0] + m[3] * v[1] + m[6] * v[2], m[1] * v[0] + m[4] * v[1] + m[7] * v[2], m[2] * v[0] + m[5] * v[1] + m[8] * v[2]];
export const add = (a, b) => a.map((v, i) => v + b[i]);
export const sub = (a, b) => a.map((v, i) => v - b[i]);
/** A blade's [az, el] as a direction, and back. */
export const dirOf = ([az, el]) => [cos(el) * sin(az), sin(el), cos(el) * cos(az)];
export const azElOf = (v) => [Math.atan2(v[0], v[2]), Math.atan2(v[1], Math.hypot(v[0], v[2]))];

const HALF = PI / 2;
/**
 * A key as the poses make of it (poses.js bladeArm / offArm): every field there, from the guard `G` where the key has none; an arm that
 * follows its blade turned into the hand it comes to, with what it turns of his chest, hips and head.
 */
export function plain(k, G) {
  const q = { ...G, ...k }, w = min(1, q.arm ?? 0), wl = min(1, q.larm ?? 0);
  if (w > 0.001) {
    const e = clamp(q.ext ?? 0.75, 0, 1), [az, el] = q.sw, ha = az + (q.lead ?? 0), two = clamp(q.two ?? 0, 0, 1);
    const r = lerp(0.2, 0.46, e) * (0.5 + 0.5 * max(-0.6, cos(el))) * (1 - 0.2 * two), g = el <= HALF ? el : HALF + 0.35 * (el - HALF);
    let x = sin(ha) * r + 0.1 * two;
    if (x < -0.1) x = lerp(x, -0.1 + (x + 0.1) * 0.3, two);
    const hand = [x, lerp(-0.18 + g * 0.3, -0.32 + g * 0.55, e) + 0.12 * max(0, sin(ha)) * e, cos(ha) * r + 0.12 * e];
    q.rH = q.rH.map((v, i) => lerp(v, hand[i], w));
    q.rP = q.rP.map((v, i) => lerp(v, [lerp(-0.85, -0.35, e), lerp(-0.4, -0.95, e), lerp(-0.3, -0.4, e)][i], w));
    const tw = clamp(az, -2.3, 2.2);
    q.hip += 0.12 * tw * w;
    q.spY += (0.2 + 0.12 * two) * tw * w;
    q.hdY -= (0.24 + 0.12 * two) * tw * w;
    q.spX += (0.08 - 0.08 * clamp(el, 0, HALF)) * w * e;
  }
  if (wl > 0.001 && q.lsw) {
    const e = clamp(q.lext ?? 0.75, 0, 1), [az, el] = q.lsw, ha = az + (q.llead ?? 0);
    const r = lerp(0.2, 0.46, e) * (0.5 + 0.5 * max(-0.6, cos(el))), g = el <= HALF ? el : HALF + 0.35 * (el - HALF);
    const hand = [sin(ha) * r, lerp(-0.18 + g * 0.3, -0.32 + g * 0.55, e) + 0.12 * max(0, -sin(ha)) * e, cos(ha) * r + 0.12 * e];
    q.lH = q.lH.map((v, i) => lerp(v, hand[i], wl));
    q.spY += 0.1 * clamp(az, -2.2, 2.3) * wl;
  }
  q.arm = q.larm = 0;
  return q;
}

/** The frames of a plain pose: `B` his body's axes, `Bp` its place, `C` his chest's, `S` the points his hands are measured from. */
export function frame(q) {
  const B = rot(q.yaw, q.pitch, q.roll), Bp = [q.bX, DIM.pivot + q.bY, q.bZ];
  const H = mul(B, rot(q.hip, q.hipX, q.hipZ)), Hp = add(Bp, on(B, DIM.pelvis));
  const C = mul(H, rot(q.spY, q.spX, q.spZ)), Sp = add(Hp, on(H, DIM.spine)), Cp = add(Sp, on(C, DIM.chest));
  return { B, Bp, H, Hp, C, Cp, S: { r: add(Cp, on(C, [-DIM.gripShoulder[0], DIM.gripShoulder[1], DIM.gripShoulder[2]])), l: add(Cp, on(C, DIM.shoulder)) } };
}
/** Where a pose has a hand (`side` 'r' | 'l'), model space, before his arm's own limits. */
export function handOf(k, G, side = 'r') {
  const q = plain(k, G), f = frame(q);
  return add(f.S[side], on(f.B, side === 'r' ? q.rH : q.lH));
}

/**
 * The key `next` (a new body) with the sword hand and the blade where the key `old` has them. A key that follows its blade goes on
 * following it: `dH` (drawnKeys.js: added to the hand after that) takes up what the body moved. `side` 'l': the left hand and `lsw`.
 * `k` 0..1: how much of the way back. An arm comes to `REACH` at most: what is missing, his body goes nearer. `G` the guard he is
 * drawn with (`G.was`: the one the fight's keys are said round, where it is another).
 */
export function keep(old, next, G, { side = 'r', k = 1, blade = true } = {}) {
  const a = plain(old, G.was ?? G), fa = frame(a), H = side === 'r' ? 'rH' : 'lH', W = side === 'r' ? 'sw' : 'lsw', D = side === 'r' ? 'dH' : 'dL';
  const out = { ...next }, at = add(fa.S[side], on(fa.B, a[H]));
  // the blade first: an arm that follows it turns the chest by it
  if (blade && a[W]) out[W] = near(azElOf(off(rot(next.yaw ?? G.yaw, next.pitch ?? G.pitch, next.roll ?? G.roll), on(fa.B, dirOf(a[W])))), old[W] ?? a[W]);
  let b = null, want = null;
  for (let i = 0; i < 3; i++) {
    b = plain(out, G);
    const fb = frame(b), to = sub(at, fb.S[side]), l = Math.hypot(...to), most = max(REACH, Math.hypot(...a[H]) - 0.02);
    want = off(fb.B, to);
    if (l <= most + 1e-4 || k < 1) break;
    const e = (l - most) / l, up = to[1] * e * 0.3;
    out.bX = b.bX + to[0] * e;
    out.bZ = b.bZ + to[2] * e;
    out.bY = b.bY + up;
  }
  const d = sub(want, b[H]).map((v) => v * k);
  if ((out[side === 'r' ? 'arm' : 'larm'] ?? 0) > 0) out[D] = add(out[D] ?? [0, 0, 0], d);
  else out[H] = add(b[H], d);
  return out;
}
/** m: how far from its shoulder a hand goes with the elbow still bent (about 130 degrees). */
const REACH = 0.495;
/** [az, el] on the turn of `like` (a direction read back lies within half a turn of 0: a key goes on from the one before it). */
function near([az, el], like) {
  if (!like || Math.abs(like[1]) > HALF) return like ?? [az, el];
  return [az + Math.round((like[0] - az) / (2 * PI)) * 2 * PI, el];
}
