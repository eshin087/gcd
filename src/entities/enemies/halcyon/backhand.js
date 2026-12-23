import * as THREE from 'three';
import { DIM } from '../../player/model.js';
import { lookOf } from '../duelist/lookSwitch.js';
import { X as ASC } from '../ascendant/moves.js';

// THE BACKHAND, KEYED ANEW (ADR-hal-backhand; `?halBackhand=0|a|b`, live; 'b' the owner's pick, 2026-12-22; '0' the
// builder's back-fist as before). The owner's note, 2026-11-30: "stiff, hard to read, broken anatomy". What the
// film and the frames showed: the hips and the chest turned as one block (the same heading to 0.01 rad in every frame),
// stood frozen 0.45 s, and turned only once the hand had peaked; the wound-up arm lay folded on his chest, against him or
// behind his cape from every side, so nothing but the cue's flash told the blow; and from the contact the fist went
// straight home to his chin while the body stood (no follow-through).
//
// Under the switch the beat plays the keys below through the realiser's `keysOf` (moves.js). Only this one beat: its
// builder is shared (Meet and Greet, the Flick keep theirs). Nothing of its gameplay moves: the windup, the hold, the
// cue, the hit's time, the damage, the zone and the root's way are the beat's own, and the fist meets the hero where it did.
//   1. AN ARM THAT IS AN ARM. The blow is authored as the angles of the upper arm and the forearm (a heading and a
//      height each, in his own frame), not as a hand's place: wound up, the arm lies across him with the fist out past
//      his left shoulder; then the elbow leads and the forearm whips out round it. The hand's offset and the elbow's
//      pole the clip needs are solved from them here, once. The fist is out to the SIDE on purpose, not only ahead of
//      his face: the camera looks at his front whenever the hero stands below him, and ahead of him is inside his outline.
//   2. HIPS, CHEST, ARM. Each has its own track and leaves after the one before it.
//   3. A HOLD THAT LIVES. He goes on winding through the bait hold (the last tenth of the coil).
//   4. A FOLLOW-THROUGH. The arm carries on out to his right with the chest behind it, then he gathers himself.
// 'a' the arm drawn straight across at the shoulder's height, whipped level; 'b' the arm raised across, the fist over his
// head on the far side and the whole body drawn back, thrown down across the hero.

const { F } = ASC;
export const HAL_BACKHAND = Object.freeze(['0', 'a', 'b']);
/** The option on now ('0', 'a' or 'b'; read live). */
export const halBackhand = () => {
  const v = lookOf('halBackhand', '0');
  return v === 'a' || v === 'b' ? v : '0';
};

const ANK = DIM.ankle, UP = DIM.upperArm, FO = DIM.foreArm;

// ---------------------------------------------------------------- the tracks
// Each row: [u, value(s)], u the beat's clock (0 .. 1 the windup, 1 the impact, 1 .. 2 the follow-through; from the cock
// at 0.7 a hundredth is 6 ms, past the impact 2.4 ms). Headings: rad from the way he faces, + to his left. Heights: rad up.
// `hips`, `chest`: where each faces. `lean`: [pitch, spX, roll]. `at`: his body's place [bX, bY, bZ] (m). `head`: [hdX, hdZ].
// `ua`, `fa`: the right upper arm and forearm [heading, height]; `ul`, `fl`: the left's. `rF`, `lF`: the feet (m, his own
// frame, before they turn with the hips); `rK`, `lK`: the knees' poles.
const REST = 0.62; // (the last whole pose before the cock: from here to 0.71 he winds the last tenth, the hold in between)
const TRACKS = {
  a: {
    hips: [[0.14, 0.1], [0.32, 0.34], [REST, 0.4], [0.71, 0.44], [0.78, 0.35], [0.85, 0.09], [0.91, -0.08], [1, -0.16], [1.3, -0.24], [1.7, -0.36], [2, -0.4]],
    chest: [[0.14, 0.14], [0.4, 0.78], [REST, 0.88], [0.71, 0.96], [0.78, 0.93], [0.85, 0.72], [0.91, 0.42], [1, 0.1], [1.3, -0.1], [1.7, -0.36], [2, -0.5]],
    lean: [[0.14, -0.03, -0.02, 0.02], [0.42, -0.1, -0.06, 0.05], [0.71, -0.12, -0.07, 0.06], [0.85, 0.04, 0, 0.02], [1, 0.18, 0.06, -0.04], [1.5, 0.22, 0.08, -0.08], [2, 0.18, 0.06, -0.06]],
    at: [[0.14, 0, -0.03, -0.02], [0.4, 0.02, -0.05, -0.1], [0.71, 0.03, -0.06, -0.14], [0.85, 0.01, -0.13, -0.01], [1, 0, -0.21, 0.16], [1.35, -0.02, -0.2, 0.2], [1.8, -0.02, -0.26, 0.17], [2, -0.02, -0.25, 0.15]],
    head: [[0.14, 0, 0], [0.5, 0.06, 0.04], [0.71, 0.06, 0.05], [1, 0.02, -0.03], [2, 0, -0.04]],
    ua: [[0.16, 0.25, -0.6], [0.3, 0.8, -0.1], [0.48, 1.1, 0.1], [REST, 1.16, 0.12], [0.71, 1.22, 0.14], [0.85, 0.62, 0.1], [0.92, 0.32, 0], [1, -0.02, -0.24], [1.3, -0.46, -0.26], [1.7, -0.98, -0.34], [2, -1.15, -0.44]],
    fa: [[0.16, 1.3, 0.2], [0.32, 1.5, 0.3], [0.52, 1.62, 0.3], [REST, 1.66, 0.28], [0.71, 1.72, 0.26], [0.85, 2.1, 0.3], [0.91, 1.9, 0.25], [0.96, 1.1, 0], [1, 0.22, -0.34], [1.3, -0.6, -0.36], [1.7, -1.16, -0.3], [2, -1.3, -0.28]],
    ul: [[0.16, 0.9, -1.0], [0.4, 0.9, -0.95], [0.71, 0.95, -0.92], [0.86, 1.7, -0.95], [1, 2.65, -0.8], [1.5, 2.6, -0.85], [2, 2.3, -1.0]],
    fl: [[0.16, -0.5, -0.05], [0.4, -0.3, 0], [0.71, -0.2, 0.05], [0.86, -0.05, 0.05], [1, 0.12, 0.05], [1.5, 0.05, 0.0], [2, 0.05, -0.1]],
    rF: [[0.2, -0.1, ANK + 0.36, 0.12], [0.71, -0.1, ANK + 0.4, 0.12], [0.86, -0.1, ANK + 0.3, 0.24], [1, -0.1, ANK + 0.14, 0.38], [1.4, -0.11, ANK + 0.06, 0.36], [1.75, -0.12, ANK, 0.28], [2, -0.12, ANK, 0.26]],
    lF: [[0.2, 0.12, ANK + 0.06, -0.08], [0.71, 0.12, ANK + 0.08, -0.14], [0.86, 0.12, ANK + 0.1, -0.28], [1, 0.12, ANK + 0.12, -0.44], [1.5, 0.12, ANK + 0.1, -0.3], [2, 0.12, ANK + 0.02, -0.16]],
    rK: [[0.2, -0.1, 0.4, 1], [1, -0.1, 0.3, 1], [2, -0.1, 0.1, 1]],
    lK: [[0.2, 0.1, 0.1, 1], [1, 0.1, -0.2, 1], [2, 0.1, 0, 1]],
  },
};
TRACKS.b = {
  ...TRACKS.a,
  hips: [[0.14, 0.08], [0.32, 0.3], [REST, 0.4], [0.71, 0.46], [0.78, 0.37], [0.85, 0.1], [0.91, -0.08], [1, -0.18], [1.3, -0.28], [1.7, -0.42], [2, -0.46]],
  chest: [[0.14, 0.12], [0.4, 0.66], [REST, 0.78], [0.71, 0.88], [0.78, 0.85], [0.85, 0.66], [0.91, 0.38], [1, 0.08], [1.3, -0.08], [1.7, -0.34], [2, -0.52]],
  lean: [[0.14, -0.05, -0.04, 0.02], [0.42, -0.2, -0.12, 0.08], [0.71, -0.25, -0.15, 0.1], [0.85, -0.02, -0.02, 0.03], [1, 0.22, 0.1, -0.05], [1.5, 0.32, 0.14, -0.1], [2, 0.24, 0.09, -0.07]],
  at: [[0.14, 0, 0, -0.05], [0.4, 0.03, 0.02, -0.2], [0.71, 0.05, 0.03, -0.26], [0.85, 0.02, -0.1, -0.06], [1, 0, -0.21, 0.16], [1.35, -0.03, -0.22, 0.22], [1.8, -0.03, -0.3, 0.2], [2, -0.03, -0.29, 0.18]],
  ua: [[0.16, 0.3, -0.4], [0.3, 0.8, 0.25], [0.48, 1.08, 0.55], [REST, 1.14, 0.62], [0.71, 1.2, 0.68], [0.84, 0.7, 0.66], [0.91, 0.36, 0.34], [1, -0.02, -0.24], [1.3, -0.38, -0.54], [1.7, -0.82, -0.82], [2, -0.98, -0.95]],
  fa: [[0.16, 1.3, 0.5], [0.32, 1.5, 0.8], [0.52, 1.6, 0.9], [REST, 1.64, 0.9], [0.71, 1.7, 0.9], [0.84, 2.1, 0.8], [0.91, 1.95, 0.6], [0.96, 1.0, 0.3], [1, 0.2, -0.34], [1.3, -0.42, -0.72], [1.7, -0.9, -0.84], [2, -1.05, -0.8]],
};

// ---------------------------------------------------------------- the solver (once, at the first use)
const _e = new THREE.Euler(0, 0, 0, 'YXZ');
const joint = (p, r) => new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(_e.set(...r, 'YXZ')), new THREE.Vector3(1, 1, 1));
const dir = (az, el) => new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));

/** A track at u: a cubic through its rows that never overshoots them (its slope at a row the harmonic mean of the two
 *  segments', 0 where the track turns back). */
export function trackAt(rows, u) {
  const n = rows.length, c = rows[0].length - 1;
  if (u <= rows[0][0]) return rows[0].slice(1);
  if (u >= rows[n - 1][0]) return rows[n - 1].slice(1);
  let k = 0;
  while (rows[k + 1][0] < u) k++;
  const [a, b] = [rows[k], rows[k + 1]], h = b[0] - a[0], t = (u - a[0]) / h, out = [];
  for (let i = 1; i <= c; i++) {
    const s = (j) => (rows[j + 1][i] - rows[j][i]) / (rows[j + 1][0] - rows[j][0]);
    const m = (j) => { // (the slope at row j)
      if (j === 0 || j === n - 1) return 0;
      const x = s(j - 1), y = s(j);
      return x * y > 0 ? (2 * x * y) / (x + y) : 0;
    };
    const t2 = t * t, t3 = t2 * t;
    out.push((2 * t3 - 3 * t2 + 1) * a[i] + (t3 - 2 * t2 + t) * h * m(k) + (3 * t2 - 2 * t3) * b[i] + (t3 - t2) * h * m(k + 1));
  }
  return out;
}

/** The whole pose of option `o` at u, as a clip key's fields. */
export function backhandPose(o, u) {
  const T = TRACKS[o], at = (k) => trackAt(T[k], u);
  const [hips] = at('hips'), [chest] = at('chest'), [pitch, spX, roll] = at('lean'), [bX, bY, bZ] = at('at'), [hdX, hdZ] = at('head');
  const yaw = hips * 0.75, hip = hips * 0.25, spY = chest - hips;
  // his trunk, down the rig's chain: body → pelvis → spine → chest (limbs.js shoulderOf)
  const B = joint([bX, DIM.pivot + bY, bZ], [pitch, yaw, roll]);
  const C = B.clone().multiply(joint(DIM.pelvis, [0, hip, 0])).multiply(joint(DIM.spine, [spX, spY, 0])).multiply(joint(DIM.chest, [0, 0, 0]));
  const Bi = new THREE.Quaternion().setFromRotationMatrix(B).invert();
  const p = { yaw, hip, spY, pitch, spX, roll, bX, bY, bZ, hdX, hdZ, hdY: -(yaw + hip + spY) * 0.92 };
  // the arms: the hand from the two bones' directions, the elbow's side as the pole, both in his body's axes
  for (const [h, pole, side, grip, a, b] of [['rH', 'rP', -1, DIM.gripShoulder, 'ua', 'fa'], ['lH', 'lP', 1, DIM.shoulder, 'ul', 'fl']]) {
    const S = new THREE.Vector3(side * DIM.shoulder[0], DIM.shoulder[1], DIM.shoulder[2]).applyMatrix4(C);
    const A = new THREE.Vector3(side * grip[0], grip[1], grip[2]).applyMatrix4(C); // (the point the target is an offset from)
    const f = dir(...at(b)), E = dir(...at(a)).multiplyScalar(UP).add(S), H = f.clone().multiplyScalar(FO).add(E);
    const line = H.clone().sub(S).normalize(), out = E.clone().sub(S);
    out.addScaledVector(line, -out.dot(line)).normalize();
    p[h] = H.sub(A).applyQuaternion(Bi).toArray();
    p[pole] = out.applyQuaternion(Bi).toArray();
    if (side < 0) {
      // the fist: upright on the end of its forearm (the thumb's side up, square to it), the back of the hand outward
      const up = new THREE.Vector3(0, 1, 0).addScaledVector(f, -f.y).normalize().applyQuaternion(Bi);
      p.sw = [Math.atan2(up.x, up.z), Math.asin(Math.max(-1, Math.min(1, up.y)))];
      p.swF = f.applyQuaternion(Bi).toArray();
    }
  }
  // the legs hang from the hips: they turn with them
  const c = Math.cos(hips * 0.7), s = Math.sin(hips * 0.7);
  for (const k of ['rF', 'lF', 'rK', 'lK']) {
    const [x, y, z] = at(k);
    p[k] = [x * c + z * s, y, z * c - x * s];
  }
  p.flat = 0.15;
  p.rFy = hips * 0.7 - 0.12;
  p.lFy = hips * 0.7 + 0.1;
  return F(p);
}

// the keys' times: the draw, the last tenth across the hold (the key AT the cock says nothing but `flat`, so the
// realiser's bait hold repeats that alone and every other field runs on through it), the strike a key a frame, the
// follow-through
const AT = [0.16, 0.3, 0.44, REST, 0.71, 0.745, 0.78, 0.81, 0.84, 0.865, 0.89, 0.915, 0.94, 0.96, 0.98, 1, 1.06, 1.12, 1.2, 1.3, 1.42, 1.58, 1.78, 2];
// (where his arms start from: folded on his chest, poses.js FOLDED; without it they would drop to his sides for a frame first)
const FROM = { rH: [0.2, -0.12, 0.17], rP: [-0.9, -0.3, -0.4], lH: [-0.2, -0.08, 0.19], lP: [0.9, -0.3, -0.4] };
const cache = {};
/** The beat's keys under the switch (null: off). */
export function backhandKeys() {
  const o = halBackhand();
  if (o === '0') return null;
  return (cache[o] ??= [[0, FROM], ...AT.map((u) => [u, backhandPose(o, u)]), [0.7, { flat: 0.15 }]].sort((x, y) => x[0] - y[0]));
}
