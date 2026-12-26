import { DIM } from '../../player/heroDims.js';

// WHAT DRAWN KEYS ARE MADE OF (twin.js, ADR-boss-anatomy). Each of these takes the keys a beat ships with ([[u, pose], ...],
// poses.js) and gives keys for the body he is drawn with, or null when there is nothing for it to mend. The contact (u 1) is
// always the old one: a blow lands where the fight has it.
//
//   turnThrough   a spin that turned back at its contact goes on the way it came, and is wound up against that way
//   heldSide      a held tell (tellPose.js) on the side its cut comes from; what follows the contact stays in the cut's plane
//   chamber       a knee drawn up before a kick and after it
//   room, mix     how much time a beat has for a big gather, and a pose between two
//   hipOf         where a hip joint is in a pose (model space), for whoever aims a foot
//
// Azimuths: 0 ahead (at the hero), + to his left; a blade's `sw` is [az, el] in his body's own space, so in the world it
// points along yaw + az.

/** 0..1: the time beat `b` has before its contact against what a whole draw-back takes (a string's quick blow: a small one). */
export const room = (b, least = 0.36, full = 0.62) => Math.max(0, Math.min(1, (b.W + b.H - least) / (full - least)));
/** The pose `k` of the way from `a` to `b` (fields both have; the rest from whichever has them). */
export function mix(a, b, k) {
  const o = { ...a, ...b };
  for (const f of Object.keys(b)) {
    if (a[f] === undefined || typeof b[f] === 'string' || typeof b[f] === 'boolean') continue;
    o[f] = Array.isArray(b[f]) ? (a[f].length === b[f].length ? b[f].map((v, i) => a[f][i] + (v - a[f][i]) * k) : b[f]) : a[f] + (b[f] - a[f]) * k;
  }
  return o;
}

const near = (a, b) => Math.abs(a - b) < 1e-6;
/** The keys' contact. */
export const contactOf = (keys) => keys?.find?.(([u]) => near(u, 1)) ?? null;
/** The value a field has at `u` or before it (its last key that sets it), or `d`. */
export function fieldAt(keys, u, f, d) {
  let v = d;
  for (const [t, k] of keys) if (t <= u + 1e-6 && k[f] !== undefined) v = k[f];
  return v;
}
/** [x, z] turned `a` round him (+ to his left). */
export const turned = (x, z, a) => [x * Math.cos(a) + z * Math.sin(a), -x * Math.sin(a) + z * Math.cos(a)];
const footTurned = (f, a) => {
  const flat = f.length === 2, [x, z] = turned(f[0], flat ? f[1] : f[2], a);
  return flat ? [x, z] : [x, f[1], z];
};

/**
 * A spin that turned back at its contact (the blade came round one way, touched, and the whole body went off the other way): the
 * turn after the contact runs the way the blade came, `share` of it done at each quarter, and the wind-up is turned `coil` rad
 * against it. `wound`: fields the wind-up's last key gets on top (his own coil); `into`: the turn ends this far short, wound up for
 * the next one (spins in a row do not unwind between). Null: this beat has no such turn.
 */
export function turnThrough(old, { coil = 1.35, share = [0.3, 0.6, 0.86], wound = null, gather = null, into = 0 } = {}) {
  const hit = contactOf(old);
  if (!hit || hit[1].yaw === undefined) return null;
  const y1 = hit[1].yaw;
  let turn = 0;
  for (const [u, k] of old) if (u > 1 && k.yaw !== undefined && Math.abs(k.yaw - y1) > Math.abs(turn)) turn = k.yaw - y1;
  if (Math.abs(turn) < 3) return null;
  const pre = old.filter(([u]) => u < 1 - 1e-6), last = pre[pre.length - 1]?.[1];
  const a0 = (last?.yaw ?? y1) + (last?.sw?.[0] ?? 0), a1 = y1 + (hit[1].sw?.[0] ?? 0);
  const way = Math.sign(a1 - a0) || -Math.sign(turn);
  if (way === Math.sign(turn)) return null;
  const out = [];
  for (const [u, k] of old) {
    if (u < 1 - 1e-6) {
      const w = u / (pre[pre.length - 1][0] || 1), y = y1 - way * coil * (0.45 + 0.55 * w), q = { ...k, yaw: y, hdY: Math.max(-1.1, Math.min(1.1, -y * 0.9)) };
      if (k.hip !== undefined) q.hip = -way * Math.abs(k.hip);
      // (a held tell's end is a step, from one pose to the same one: he winds up through the hold now, 20 degrees of it, not all at once)
      if (q.e === 'h') delete q.e;
      // (feet that were turned with the old coil stand where the contact has them, drawn half a step in)
      for (const f of ['rF', 'lF']) if (hit[1][f]) { const h = hit[1][f]; q[f] = h.length === 2 ? [h[0], h[1] * 0.45] : [h[0], DIM.ankle, h[2] * 0.45]; }
      if (hit[1].rFy !== undefined) { q.rFy = hit[1].rFy - way * 0.35; q.lFy = hit[1].lFy - way * 0.45; }
      Object.assign(q, k === last ? wound : gather);
      out.push([u, q]);
    } else if (u <= 1 + 1e-6) out.push([u, k]);
    else {
      const q = { ...k };
      if (k.yaw !== undefined) {
        const ph = k.yaw - y1, s = Math.abs(ph) / Math.abs(turn);
        const t = s <= 0 ? 0 : s >= 1 ? 1 : s < 0.375 ? share[0] : s < 0.625 ? share[1] : share[2];
        const to = way * (s <= 0 ? -into : (Math.abs(turn) - into) * t);
        q.yaw = y1 + to;
        for (const f of ['rF', 'lF']) if (k[f]) q[f] = footTurned(k[f], to - ph);
        for (const f of ['rFy', 'lFy']) if (k[f] !== undefined) q[f] = k[f] + to - ph;
      }
      if (k.roll) q.roll = -k.roll;
      out.push([u, q]);
    }
  }
  return out;
}

/** The held tells' poses for a cut that comes from his left (tellPose.js FAMILY, for the other side): the blade raised over his
 *  left shoulder, or trailing low behind his left hip. World azimuths; `yaw` the body's turn they are read at. */
const LEFT = {
  high: {
    yaw: 1.0, sw: [1.2, 1.0], arm: 0, rH: [0.34, 0.16, 0.24], rP: [-0.5, -0.5, 0.7],
    bY: -0.12, bZ: -0.05, pitch: -0.03, spX: -0.03, hdX: 0.02, hdY: -0.85, lH: [0.02, -0.3, 0.16], lP: [0.8, -0.2, -0.4],
  },
  coil: {
    yaw: 1.15, sw: [2.3, -0.3], arm: 0, rH: [0.3, -0.36, 0.12], rP: [-0.7, -0.3, 0.5],
    bY: -0.42, bZ: -0.1, pitch: 0.2, spX: 0.1, hip: 0.12, hdY: -0.95, lH: [-0.04, -0.4, 0.14], lP: [0.8, 0, -0.4],
    rF: [-0.16, 0.42], lF: [0.24, -0.5], rK: [-0.4, 0, 1], lK: [0.6, 0, 0.8], flat: 0.9,
  },
};

/**
 * A held tell (tellPose.js: one high pose for every blue cut, one low coil for every red one, the blade always over or behind his
 * right side) on the side its cut comes from. `old`: the keys with the tell held; `own`: the beat's own, whose wind-up says where
 * the cut is from; `side`: the poses for his left, to override. From the right the high hold is tilted out toward the cut's own
 * plane, so a level cut does not fall like a hatchet first; after the contact the blade goes on in that plane (`down`: how far
 * under the level a cut that began high ends). Null: nothing held, or a thrust.
 */
export function heldSide(old, own, tell, { side = LEFT, down = -0.4, tilt = 0.85, y0 = 0.6 } = {}) {
  if (!old || !own || old === own) return null;
  const hit = contactOf(old), cock = own.filter(([u, k]) => u < 1 - 1e-6 && k.sw).pop();
  if (!hit?.[1].sw || !cock) return null;
  const [cu, ck] = cock, from = (ck.yaw ?? fieldAt(own, cu, 'yaw', y0)) + ck.sw[0], el = ck.sw[1];
  const after = old.filter(([u, k]) => u > 1 && k.sw).pop();
  const to = after ? (after[1].yaw ?? hit[1].yaw ?? y0) + after[1].sw[0] : -from;
  if (Math.abs(from) < 0.3 || Math.abs(to - from) < 0.6) return null;
  const left = from > 0, low = tell === 'red';
  const fam = low ? side.coil : side.high;
  const out = old.map(([u, k]) => {
    if (u >= 1 - 1e-6) {
      if (u < 1 + 1e-6 || low || !k.sw || k.sw[1] < down) return [u, k];
      // (a cut that began over a shoulder ends under the other hip)
      return [u, { ...k, sw: [k.sw[0], k.sw[1] + (down - k.sw[1]) * Math.min(1, (u - 1) / 0.6) * Math.min(1, Math.max(0, 1 - el))] }];
    }
    const held = k.sw && (low ? k.sw[1] < -0.2 : k.sw[1] > 1);
    if (!held) return [u, k];
    if (left) {
      const { yaw, sw, ...rest } = fam, q = { ...k, ...rest, yaw, sw: [sw[0] - yaw, sw[1]] };
      return [u, q];
    }
    if (low) return [u, k];
    const y = k.yaw ?? y0, e = Math.max(tilt, Math.min(1.3, 0.55 + 0.6 * Math.max(0, el)));
    return e >= k.sw[1] ? [u, k] : [u, { ...k, sw: [-1.15 - y, e] }];
  });
  return out;
}

/** A hip joint in a pose, model space (`side` -1 his right, 1 his left). */
export function hipOf(k, side, d = {}) {
  const f = (n) => k[n] ?? d[n] ?? 0, a = f('yaw') + f('hip');
  const x = side * DIM.hip[0];
  return [f('bX') + x * Math.cos(a), DIM.pivot + DIM.pelvis[1] + DIM.hip[1] + f('bY'), f('bZ') - x * Math.sin(a)];
}

/**
 * The knee drawn up for a kick: the foot and the knee's pole for the pose `k` (its hips), aimed at `at`, where the foot strikes.
 *   kind 'push'    front and side kicks: the knee points at the mark a little over the way there, the shin hangs folded under it
 *        'round'   the knee points past the mark on the side the foot comes from (`from` -1 his right, 1 his left), the shin folded
 *                  back level behind it
 *   up: rad the thigh is raised over the way to the mark; fold: the knee's angle (rad)
 * Gives { foot: [x, y, z], knee: [x, y, z] }.
 */
export function chamber(k, side, at, { kind = 'push', up = 0.3, fold = 1.05, from = side, out = 0.35, d = {} } = {}) {
  const H = hipOf(k, side, d), v = [at[0] - H[0], at[1] - H[1], at[2] - H[2]], flat = Math.hypot(v[0], v[2]) || 1e-6;
  const az = Math.atan2(v[0], v[2]), el = Math.min(1.1, Math.atan2(v[1], flat) + up);
  const a = kind === 'round' ? az + from * out : az;
  const T = [Math.cos(el) * Math.sin(a), Math.sin(el), Math.cos(el) * Math.cos(a)];
  const K = [0, 1, 2].map((i) => H[i] + T[i] * DIM.thigh);
  let S;
  if (kind === 'round') {
    // (the shin lies back along the side the foot comes from, a little under the knee)
    const b = a + from * (Math.PI - fold);
    S = [Math.cos(0.3) * Math.sin(b), -Math.sin(0.3), Math.cos(0.3) * Math.cos(b)];
  } else {
    const e = el - (Math.PI - fold);
    S = [Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a)];
  }
  const foot = K.map((x, i) => x + S[i] * DIM.shin);
  foot[1] = Math.max(DIM.ankle + 0.05, foot[1]);
  // the pole: the way the knee stands off the line from the hip to the foot, in the pelvis's own axes
  const y = -((k.yaw ?? d.yaw ?? 0) + (k.hip ?? d.hip ?? 0)), [px, pz] = turned(T[0], T[2], y);
  return { foot, knee: [px, T[1], pz] };
}
