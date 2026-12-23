import { DIM } from '../../player/heroDims.js';

// TIME TO DRAW BACK (`?limbs=a`, limbMemory.js; ADR-limb-memory). A blow's keys after its contact run over the beat's
// follow (realise.js: b.F, 0.08 to 0.24 s) whatever they ask of him. Where a string is fast, or a kick is held out
// straight through its contact (wokenOne/limbs.js holdKick), too little was left: the whole body hung still for three
// frames in the air and then turned 86 degrees, the foot 1.33 m, in ONE. Here every key between a contact and the next
// pose that is due (the next blow's own first key, or the recovery's) is given the time its longest way needs:
//
//   way    the longest path of his hands, feet and head from one key to the next (his own frame, the turn of the body
//          in it), read off the poses once, as the move starts
//   need   that path with its fastest moment at `top` m/s; where they do not all fit before the next pose, all at the
//          one speed that does fit
//
// Only a beat that YANKS is touched (a way past `yank` m/s; a turn keyed at one speed, `l`, is a spin, not a yank): every
// other blow draws back exactly as before. A key is only ever pushed later, or drawn in by the next one's need; a hold
// gives way first, down to `hold` s. The contact, the next blow's keys, the clocks the rules run on and the poses
// themselves stay as they are.
export const FOLLOW_TIME = Object.freeze({
  yank: 20, // m/s: a hand or foot faster than this on its way back is a snap (33 cm in a frame at 60)
  top: 13, // m/s: what it is given time for (22 cm in its fastest frame)
  hold: 0.034, // s: the least a pose held at its contact keeps
  home: 0.1, // s: the least the last pose of a move leaves him to come back to his stand
});
/** When the last pose of a move is due at the latest (nothing keyed after it; the move is over at `end`). Any later and a
 *  hand was still on its way home as the move ended: the join carries what speed it has, and it swung on behind him. */
export const homeBy = (list, next, end, K = FOLLOW_TIME) => Math.max(Math.min(next, end - K.home), list[list.length - 1]?.t ?? next);
/** A way's fastest moment against its average: one speed all along, or out of rest and into it. */
const PEAK = (e) => (e === 'l' ? 1 : 1.5);

const LIMBS = [['rF', 0], ['lF', 0], ['rH', -1], ['lH', 1], ['head', 0]];
const HEAD_Y = DIM.spine[1] + DIM.chest[1] + DIM.neck[1] + DIM.skull[1];
const SHOULDER_Y = DIM.spine[1] + DIM.chest[1] + DIM.shoulder[1];
const num = (v) => (Number.isFinite(v) ? v : 0);

/** A point fixed in his chest (offset x, y, z from the waist pivot, turned by his roll, pitch and `ya`). */
function chestPoint(p, x, y, z, ya, out) {
  const ro = num(p.roll), pi = num(p.pitch);
  const x1 = x * Math.cos(ro) - y * Math.sin(ro), y1 = x * Math.sin(ro) + y * Math.cos(ro);
  const y2 = y1 * Math.cos(pi) - z * Math.sin(pi), z2 = y1 * Math.sin(pi) + z * Math.cos(pi);
  out[0] = x1 * Math.cos(ya) + z2 * Math.sin(ya) + num(p.bX);
  out[1] = y2 + DIM.pivot + num(p.bY);
  out[2] = -x1 * Math.sin(ya) + z2 * Math.cos(ya) + num(p.bZ);
  return out;
}
/** Where limb `l` ([field, side]) is in pose p, his own frame; false when the pose does not say. */
function limbAt(p, l, out) {
  const [f, s] = l;
  if (f === 'head') return chestPoint(p, 0, HEAD_Y, 0, num(p.yaw), out), true;
  const v = p[f];
  if (!Array.isArray(v)) return false;
  if (f === 'rF' || f === 'lF') {
    out[0] = v[0];
    out[1] = v.length === 3 ? v[1] : DIM.ankle;
    out[2] = v.length === 3 ? v[2] : v[1];
    return true;
  }
  return chestPoint(p, s * DIM.shoulder[0] + v[0], SHOULDER_Y + v[1], v[2], num(p.yaw) + num(p.spY), out), true;
}
const mix = (a, b, k) => {
  const o = {};
  for (const f of ['roll', 'pitch', 'yaw', 'spY', 'bX', 'bY', 'bZ']) o[f] = num(a[f]) + (num(b[f]) - num(a[f])) * k;
  for (const f of ['rF', 'lF', 'rH', 'lH']) {
    const x = a[f], y = b[f];
    if (!Array.isArray(x) || !Array.isArray(y)) continue;
    o[f] = x.length === y.length ? x.map((v, i) => v + (y[i] - v) * k) : y;
  }
  return o;
};
const A = [0, 0, 0], B = [0, 0, 0];
/** The longest way any hand, foot or his head goes from pose a to pose b (m), in four steps along it. */
export function poseWay(a, b, steps = 4) {
  let most = 0;
  for (const l of LIMBS) {
    let way = 0, ok = limbAt(a, l, A);
    for (let i = 1; ok && i <= steps; i++) {
      ok = limbAt(i === steps ? b : mix(a, b, i / steps), l, B);
      if (!ok) break;
      way += Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]);
      A[0] = B[0];
      A[1] = B[1];
      A[2] = B[2];
    }
    if (ok && way > most) most = way;
  }
  return most;
}

/**
 * Give the keys of one beat after its contact their time. `list`: the beat's keys ({ t, e, ...pose }, sorted, changed
 * in place), `impact`: its contact (s), `next`: when the next pose is due and `pose` that pose (null: unknown, no way
 * counted). Keys at one moment (a full turn unwound: 'h') stay together.
 */
export function followTime(list, impact, next, pose = null, K = FOLLOW_TIME) {
  let i0 = -1;
  for (let i = 0; i < list.length; i++) if (list[i].t <= impact + 1e-6) i0 = i;
  const n = list.length - 1 - i0;
  if (i0 < 0 || n < 1 || !(next > list[list.length - 1].t - 1e-6)) return list;
  // the poses made whole on the way (a key names only what it changes)
  let cur = {};
  for (let i = 0; i <= i0; i++) cur = { ...cur, ...list[i] };
  const need = [], still = [];
  let yank = 0;
  for (let i = i0 + 1; i <= list.length; i++) {
    const k = i < list.length ? list[i] : pose;
    const nx = k ? { ...cur, ...k } : cur;
    const glued = i < list.length && (k.e === 'h' || k.t - list[i - 1].t < 1e-4);
    const way = glued ? 0 : poseWay(cur, nx);
    const e = k?.e ?? 's';
    if (!glued && e !== 'l') yank = Math.max(yank, (way * PEAK(e)) / Math.max(1e-3, (i < list.length ? k.t : next) - list[i - 1].t));
    still.push(!glued && way < 0.03);
    need.push(glued ? 0 : (way * PEAK(e)) / K.top);
    cur = nx;
  }
  if (!(yank > K.yank)) return list;
  // a pose held at the contact keeps `hold` s if there is any to keep
  const span = next - impact;
  const held = still[0] ? Math.min(K.hold, list[i0 + 1].t - impact) : 0;
  const sum = need.reduce((a, b) => a + b, 0);
  if (!(sum > 1e-6) || !(span > held)) return list;
  const f = Math.min(1, (span - held) / sum);
  const T = [impact], own = list.slice(i0 + 1).map((k) => k.t);
  for (let i = 0; i < n; i++) T.push(Math.max(own[i], T[i] + (i === 0 && still[0] ? held : need[i] * f)));
  // (from the next pose back: what is still to come needs its time too)
  let late = next;
  for (let i = n - 1; i >= 0; i--) {
    late -= need[i + 1] * f;
    T[i + 1] = Math.min(T[i + 1], late);
    late = T[i + 1];
  }
  for (let i = 0; i < n; i++) {
    const k = list[i0 + 1 + i];
    k.t = T[i + 1];
    // (out of a pose held still he starts from rest: an ease that begins at full speed is a yank)
    if (k.e === 'o' && i > 0 && still[i - 1]) k.e = 's';
  }
  return list;
}
