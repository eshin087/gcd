import * as THREE from 'three';
import { DIM } from '../../player/heroDims.js';

// HIS HANDS, on the body he is drawn with (`?anatomy=poses`; drawnKeys.js says what each does when). The animator turns the right
// fist by the direction a blade would have in it and the left one not at all, so his knuckles looked back at him in every punch
// and a palm strike was a fist or a mitten. Here each hand is told what it is doing, off its own forearm:
//
//   open   1 a flat hand, 0 a fist
//   n      the way the palm looks, his own space: +x in to his middle, +y up, +z at the hero
//   f      the way the fingers point (none: on down the forearm)
//   bend   rad at the wrist: + the back of the hand toward the forearm, - the palm
// or, `turn` in place of the ways: rad about the forearm, 0 the thumb up on an arm held out, + the palm down.
//
// A forearm turns with its hand over half its length, and a hand turns about its wrist: the joints it hangs on are at the middle
// of the fist, so bent there it came away from the arm.

const WRIST = 0.085; // m: from the wrist to the middle of the fist (the model's)
const LIMIT = { bend: 1.22, turn: 1.55, rate: 34, fore: 0.5 }; // rad, rad, rad/s; the share of a turn that is the forearm's
const Y = new THREE.Vector3(0, 1, 0);
const _q = new THREE.Quaternion(), _t = new THREE.Quaternion(), _s = new THREE.Quaternion(), _h = new THREE.Quaternion(), _a = new THREE.Quaternion(), _b = new THREE.Quaternion();
const _e = new THREE.Euler(0, 0, 0, 'YZX'), _m = new THREE.Matrix4(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _v = new THREE.Vector3(), _w = new THREE.Vector3();
const ease = (x) => x * x * (3 - 2 * x);

const hand = (o) => Object.freeze({ bend: 0, ...o });
/** What a hand can be doing. */
export const HANDS = Object.freeze({
  fist: hand({ open: 0, n: [1, -0.35, -0.1] }), // held up, the palms at each other
  flat: hand({ open: 0, n: [0, -1, 0] }), // a fist that lands, the knuckles level
  turned: hand({ open: 0, n: [0, -1, -0.45] }), // … that comes round
  cup: hand({ open: 0, n: [0.35, 1, 0] }), // … down at the hip, the palm up
  up: hand({ open: 0, n: [0.15, 0, -1] }), // … that has come up from there
  back: hand({ open: 0, n: [1, 0, -0.3], bend: -0.12 }), // … swung out back-handed
  down: hand({ open: 0, n: [1, 0, 0] }), // … brought down on its own edge
  loose: hand({ open: 0, turn: 0.5, bend: -0.1 }),
  easy: hand({ open: 1, turn: 0.35, bend: 0.12 }), // hanging open
  palm: hand({ open: 1, f: [0, 1, 0.12], n: [0, 0, 1] }), // at the hero, the fingers up
  load: hand({ open: 1, f: [0.1, 0.7, 0.7], n: [0.25, -0.35, 1] }), // drawn back beside the ribs, already open
  grab: hand({ open: 1, f: [0.55, -0.2, 0.8], n: [0.8, -0.2, -0.6] }), // hooked behind a neck
  sign: hand({ open: 1, f: [0.12, 1, 0], n: [1, 0, 0.12] }), // the flat of the hand on edge before the brow
  point: hand({ open: 1, n: [0, -1, 0] }), // the fingers down the line
  high: hand({ open: 1, f: [0.05, 1, 0.1], n: [0, 0.15, 1] }), // up over his head, the palm at the hero
  lift: hand({ open: 1, f: [0.2, 0.25, 1], n: [0, 1, -0.15] }), // the palm up, something on it
  press: hand({ open: 1, f: [0.35, 0.1, 1], n: [0, -1, 0.1] }), // the palm down on something
  wide: hand({ open: 1, f: [-0.6, 0.8, 0.2], n: [-0.7, 0.1, 0.7] }), // flung out to his side
  sky: hand({ open: 1, f: [-0.5, 0.15, -0.5], n: [0.1, 1, 0.15] }), // over his head, something great on it
  low: hand({ open: 1, f: [-0.15, -1, 0.25], n: [0, 0.2, 1] }), // down by his side, the palm at the hero
  around: hand({ open: 1, f: [0.25, 0.5, 0.9], n: [0.9, 0, 0.35] }), // round something wide
  shut: hand({ open: 1, f: [0.05, 0.6, 0.8], n: [1, 0, 0] }), // … and shut on it
  cupR: hand({ open: 1, f: [0.35, -0.1, 1], n: [0.6, 0.8, 0.1] }), // under the light at his hip
  cupL: hand({ open: 1, f: [0.5, -0.1, 0.9], n: [0.25, -0.95, 0] }), // … and over it
  bloom: hand({ open: 1, f: [-0.55, 0.85, 0.1], n: [0.1, 0, 1] }), // wrists together, the fingers opened
  fold: hand({ open: 1, f: [1, 0.12, 0.05], n: [0, -0.1, -1] }), // laid along the other arm, his own folded
});

/** What they do in each of his three stands when nothing else is asked: two fists; one loose, the lead hand open at the hero; both open. */
export const REST = Object.freeze([{ R: HANDS.fist, L: HANDS.fist }, { R: HANDS.loose, L: HANDS.palm }, { R: HANDS.easy, L: HANDS.easy }]);

/** Kept with a clip by the drawn sets (drawnKeys.js): what the hands do at which moment of it. */
export function handTracks(keys) {
  const T = { R: [], L: [] };
  for (const k of keys) {
    if (k.hr) T.R.push({ t: k.t, s: k.hr });
    if (k.hl) T.L.push({ t: k.t, s: k.hl });
  }
  if (!T.R.length && !T.L.length) return null;
  const by = (a, b) => a.t - b.t;
  T.R.sort(by);
  T.L.sort(by);
  return T;
}

export class Hands {
  constructor(rig, fist) {
    this.rig = rig;
    this.fist = new THREE.Quaternion(...fist.q);
    this.at = [new THREE.Quaternion(), new THREE.Quaternion()]; // R, L: off the forearm, as drawn
    this.open = [0, 1];
    this.ok = false;
    this.on = false;
    this.arm = new THREE.Quaternion(); // the forearm, his own space
  }

  /** What `s` asks of the hand on the forearm `arm` (side -1 his right) → q, off that forearm. */
  _ask(s, side, q) {
    if (s.n) {
      if (s.f) _y.set(-side * s.f[0], s.f[1], s.f[2]).normalize();
      else _y.set(0, -1, 0).applyQuaternion(this.arm);
      _x.set(-side * s.n[0], s.n[1], s.n[2]);
      _x.addScaledVector(_y, -_x.dot(_y));
      if (_x.lengthSq() < 0.02) return q.setFromEuler(_e.set(0, 0, side * s.bend, 'YZX')); // (the palm down its own fingers: as it hangs)
      _x.normalize().multiplyScalar(-side);
      _y.negate();
      _z.crossVectors(_x, _y);
      _m.makeBasis(_x, _y, _z);
      q.setFromRotationMatrix(_m).premultiply(_t.copy(this.arm).invert());
      if (s.bend) q.multiply(_s.setFromEuler(_e.set(0, 0, side * s.bend, 'YZX')));
    } else q.setFromEuler(_e.set(0, -side * (s.turn ?? 0), side * s.bend, 'YZX'));
    // (as far as a wrist and a forearm go)
    const l = Math.hypot(q.y, q.w);
    if (!(l > 1e-4)) return q.identity();
    let tw = 2 * Math.atan2(q.y, q.w);
    tw = Math.atan2(Math.sin(tw), Math.cos(tw));
    _t.setFromAxisAngle(Y, tw);
    _s.copy(_t).invert().multiply(q);
    if (_s.w < 0) _s.set(-_s.x, -_s.y, -_s.z, -_s.w);
    const a = 2 * Math.acos(Math.min(1, _s.w));
    if (a > LIMIT.bend) _s.slerp(_h.identity(), 1 - LIMIT.bend / a);
    return q.setFromAxisAngle(Y, Math.max(-LIMIT.turn, Math.min(LIMIT.turn, tw))).multiply(_s);
  }

  /** The hands at `t` of a clip whose tracks are `T` (null: as `rest`), `k` of the way from what the rig has (a model's own clip; `kl`
   *  the left one). */
  pose(T, t, rest, dt, k = 1, kl = k) {
    const r = this.rig;
    _a.copy(r.body.quaternion).multiply(r.pelvis.quaternion).multiply(r.spine.quaternion).multiply(r.chest.quaternion);
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1, A = i ? r.arms.L : r.arms.R, L = T ? (i ? T.L : T.R) : null, own = i ? rest.L : rest.R;
      this.arm.copy(_a).multiply(A.upper.quaternion).multiply(A.fore.quaternion);
      let open = own.open;
      if (L?.length) {
        let n = 0;
        while (n < L.length && L[n].t <= t) n++;
        const a = n ? L[n - 1] : null, b = L[n] ?? null, from = a ? a.s : own, to = b ? b.s : a.s, t0 = a ? a.t : Math.max(0, b.t - 0.12);
        const u = b ? Math.max(0, Math.min(1, (t - t0) / Math.max(1e-3, b.t - t0))) : 0;
        this._ask(from, side, _q);
        if (u > 0 && from !== to) _q.slerp(this._ask(to, side, _b), ease(u));
        open = u > 0.45 ? to.open : from.open;
      } else this._ask(own, side, _q);
      // (from one clip to the next, and never faster than a hand turns)
      const at = this.at[i];
      if (!this.ok || !(dt > 0) || dt > 0.1) at.copy(_q);
      else at.rotateTowards(_q, LIMIT.rate * dt);
      this.open[i] = open;
      this._set(A, i, i ? kl : k);
    }
    this.ok = true;
  }

  _set(A, i, k) {
    const r = this.rig, at = this.at[i];
    // the forearm takes its share of the turn
    const tw = 2 * Math.atan2(at.y, at.w), by = Math.atan2(Math.sin(tw), Math.cos(tw)) * LIMIT.fore * k;
    _t.setFromAxisAngle(Y, by);
    A.fore.quaternion.multiply(_t);
    _q.copy(_t).invert().multiply(at); // the hand off the turned forearm
    this.arm.multiply(_t);
    if (i) {
      const W = A.wrist;
      if (k < 1) _q.slerpQuaternions(_h.copy(W.quaternion), _q, k);
      W.quaternion.copy(_q);
      const off = WRIST - 0.03; // (the joint is this far beyond the wrist)
      _v.set(0, -off, 0).applyQuaternion(_q);
      W.position.set(_v.x * k, -(DIM.foreArm - WRIST) - off + (_v.y + off) * k, _v.z * k);
      return;
    }
    // (the right one is posed in his body's space: its middle and its own frame)
    _h.copy(r.body.quaternion).invert();
    _s.copy(_h).multiply(this.arm); // the forearm in it
    _v.set(0, -WRIST, 0).applyQuaternion(_q).applyQuaternion(_s);
    _w.set(0, -WRIST, 0).applyQuaternion(_s);
    r.sword.position.addScaledVector(_v.sub(_w), k);
    _s.multiply(_q).multiply(this.fist);
    if (k < 1) r.sword.quaternion.slerp(_s, k);
    else r.sword.quaternion.copy(_s);
  }
}
