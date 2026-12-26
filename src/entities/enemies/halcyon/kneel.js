import * as THREE from 'three';
import { DIM } from '../../player/heroDims.js';
import { P } from '../../player/anim.js';
import { clamp, lerp, smoothstep } from '../../../core/math.js';
import { rollSole } from '../duelist/soles.js';
import { reachAnkle } from '../duelist/clipGait.js';

// A KNEE ON THE STREET (`?anatomy=poses`; the body that is drawn). The rig keeps a knee's centre and a fist's 0.07 and 0.1 m over his
// root's floor (anim.js), and all of him is drawn 0.053 higher than that, for his boots (duelist/soles.js): a knee he knelt on hung a
// hand's breadth over the street, and a fist he leaned on with it. Here, after the animator, he sinks the rest of the way: the nearer
// a knee is to the street the more of it, until its own skin is down. His feet stay where they are, the one behind him on its toes,
// and a fist he leans on is on its knuckles there.

const TOUCH = [0.045, 0.027]; // m from the street to the knee's centre when its skin is down (right, left; the model's, the heel up behind it)
const NEAR = [0.17, 0.36]; // m: a knee this low is all the way down .. one that does not kneel
const TOES = 1.12; // rad his heel is up behind a knee that is down
const FIST = [[0.04, -0.036, 0.042, -0.046, 0.06], [0.035, -0.105, 0, -0.044, 0.054]]; // his fists in the frames of their joints (right, left; m: half as wide, low, high, back, front)
const LEAN = [0.17, 0.27]; // m: a wrist this low leans on the street .. one that does not
const UP = 0.4; // m/s: he comes back up out of what this sank him by no faster (let go with his pose on its way up, he shot up twice as fast)
const STEP = [0.5, 1.9, 0.045]; // rad/s his body goes round over the knee .. from there his feet are off the street for it, so many m
const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _f = new THREE.Vector3(), _roll = { on: 0, up: 0 }, _qr = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _qx = new THREE.Quaternion();
const _inv = new THREE.Matrix4(), _t = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Vector3(), _w = new THREE.Vector3(), _u = new THREE.Vector3(), _v = new THREE.Vector3(), _n = new THREE.Vector3(), _qu = new THREE.Quaternion(), _qf = new THREE.Quaternion(), _qk = new THREE.Quaternion();
const _q = [new THREE.Quaternion(), new THREE.Quaternion()], _a = [new THREE.Vector3(), new THREE.Vector3()], X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);

export class Kneel {
  /** `D`: his DrawnBody. */
  constructor(D) {
    const r = D.d.rig, L = r.legs, A = r.arms;
    this.D = D;
    this.legs = [L.R, L.L];
    this.arms = [A.R, A.L];
    this.hands = [r.sword, A.L.wrist ?? A.L.fore];
    this.on = [0, 0]; // how much each fist is leaned on
    this.spot = [new THREE.Vector3(), new THREE.Vector3()]; // where on the street it came down (world), once it has
    this.held = [false, false];
    this.off = [new THREE.Vector3(), new THREE.Vector3()]; // what that takes his wrist off its pose by
    this.w = [0, 0]; // how much each knee is down
    this.to = [0, 0]; // m over the street it is then
    this.some = 0;
    this.sunk = 0; // m he is lower for it
    this.was = 0; // where his pose had his hips a frame ago
  }

  /** How high a knee is over his root (model m; `_m` set). */
  _knee(i) {
    return _p.setFromMatrixPosition(this.legs[i].shin.matrixWorld).applyMatrix4(_m).y;
  }

  /** After the animator's finish. `h`: his root over the street (model m); `v`: how fast he goes round (facing.js). */
  seat(h, v, dt) {
    // (on his way up his pose takes him no deeper than he is: the higher it had the knee, the further it had him sink for it, and he hung
    // there a moment before he shot up)
    const y = this.D.B.cur[P.bodyY], up = y > this.was + 1e-4;
    this.was = y;
    let s = this._seat(h, v, up ? this.sunk : Infinity);
    const r = this.D.B.rig, least = this.D.B.reacts?.owns ? 0 : this.sunk - UP * dt;
    if (least > s + 1e-4) {
      // (still coming up out of it: his feet stay where they are)
      r.root.updateMatrixWorld(true);
      _m.copy(r.root.matrixWorld).invert();
      const more = Math.min(least - s, Math.max(0, this._knee(0) + h - TOUCH[0]), Math.max(0, this._knee(1) + h - TOUCH[1]));
      for (let i = 0; i < 2; i++) {
        this.legs[i].foot.getWorldQuaternion(_q[i]);
        _a[i].setFromMatrixPosition(this.legs[i].foot.matrixWorld);
      }
      r.body.position.y -= more;
      r.body.updateMatrixWorld(true);
      for (let i = 0; i < 2; i++) reachAnkle(this.legs[i], _a[i], _q[i]);
      s += more;
    }
    this.sunk = s;
  }

  /** How far he sinks for the knee that is nearest the street, `most` m. */
  _seat(h, v, most) {
    const B = this.D.B, r = B.rig, S = B.sole, W = this.w, to = this.to, low = (1 - smoothstep(0.02, 0.14, h)) * smoothstep(-0.14, -0.24, B.cur[P.bodyY]); // (only in a crouch)
    W[0] = W[1] = this.some = 0;
    // (in a reaction with lines of its own he is put on the street there: duelist/drawnReact.js)
    if (!(low > 0) || B.reacts?.owns) return 0;
    r.root.updateMatrixWorld(true);
    _m.copy(r.root.matrixWorld).invert();
    r.root.getWorldQuaternion(_qr);
    const step = STEP[2] * smoothstep(STEP[0], STEP[1], Math.abs(v));
    for (let i = 0; i < 2; i++) {
      const y = this._knee(i) + h;
      W[i] = low * (1 - smoothstep(NEAR[0], NEAR[1], y));
      to[i] = lerp(y, TOUCH[i], W[i]);
    }
    const down = Math.max(W[0], W[1]), some = smoothstep(0.01, 0.25, down);
    if (!(some > 0)) return 0;
    let sunk = 0;
    for (let i = 0; i < 2; i++) this.on[i] = some * (1 - smoothstep(LEAN[0], LEAN[1], this._wrist(i).y + h));
    // where his feet are: a sole on the street as it is turned, or its toes
    for (let i = 0; i < 2; i++) {
      const foot = this.legs[i].foot;
      foot.getWorldQuaternion(_q[i]);
      _a[i].setFromMatrixPosition(foot.matrixWorld).applyMatrix4(_m);
      _f.set(0, 0, 1).applyQuaternion(_q2.copy(_qr).invert().multiply(_q[i]));
      const was = Math.asin(clamp(-_f.y, -1, 1)), a = lerp(was, TOES, W[i]);
      if (W[i] > 0 && Math.hypot(_f.x, _f.z) > 0.05) _q[i].slerp(_q2.setFromAxisAngle(Y, Math.atan2(_f.x, _f.z)).multiply(_qx.setFromAxisAngle(X, a)).premultiply(_qr), smoothstep(0, 0.3, W[i]));
      const off = _a[i].y + h - rollSole(S, clamp(a, -0.6, 1.5), _roll).up - S.low;
      _a[i].y += step * down - off * low * Math.max(W[i], some * (1 - smoothstep(0.08, 0.2, Math.abs(off))));
    }
    for (let n = 0; n < 3; n++) {
      let s = 0;
      for (let i = 0; i < 2; i++) if (W[i] > 0) s = Math.max(s, this._knee(i) + h - to[i]);
      s = clamp(s, 0, Math.min(0.12, most - sunk));
      if (n && !(s > 0.0015)) break;
      sunk += s;
      r.body.position.y -= s;
      r.body.updateMatrixWorld(true);
      for (let i = 0; i < 2; i++) reachAnkle(this.legs[i], _p.copy(_a[i]).applyMatrix4(r.root.matrixWorld), _q[i]);
    }
    this.some = some;
    return sunk;
  }

  /** After his head and his chest have turned to what he looks at (facing.js): his fists. */
  lean(h, dt) {
    const some = this.some;
    if (!(some > 0) && !(this.off[0].lengthSq() + this.off[1].lengthSq() > 1e-5)) {
      this.held[0] = this.held[1] = false;
      return;
    }
    const r = this.D.B.rig;
    r.root.updateMatrixWorld(true);
    _m.copy(r.root.matrixWorld).invert();
    for (let i = 0; i < 2; i++) {
      const on = some > 0 ? this.on[i] : 0, low = this._knuckles(i) + h, by = low < 0 ? -low * some : -low * on, S = this.spot[i], O = this.off[i], w = _w.set(0, -DIM.foreArm, 0).applyMatrix4(this.arms[i].fore.matrixWorld);
      // (and there it stays: his chest settles over it, and it does not go along the street with him. Off it again it has a tenth of
      // a second to be where the pose has it)
      if (on > 0.6) {
        if (!this.held[i]) S.copy(w).add(O);
        O.subVectors(S, w).setY(0);
        O.multiplyScalar(1 - smoothstep(0.2, 0.32, O.length()));
      } else O.multiplyScalar(Math.exp(-14 * dt));
      this.held[i] = on > 0.6;
      if (Math.abs(by) > 0.0015 || O.lengthSq() > 2e-6) armTo(r, i, _p.set(w.x + O.x, w.y + by * r.root.scale.y, w.z + O.z));
    }
  }

  /** Where a wrist is in his root's space (`_m` set). */
  _wrist(i) {
    const a = this.arms[i];
    return _p.set(0, -DIM.foreArm, 0).applyMatrix4(a.fore.matrixWorld).applyMatrix4(_m);
  }

  /** The lowest point of a fist there. */
  _knuckles(i) {
    const [x, y0, y1, z0, z1] = FIST[i], e = this.hands[i].matrixWorld;
    let low = Infinity;
    for (let k = 0; k < 8; k++) low = Math.min(low, _p.set(k & 1 ? x : -x, k & 2 ? y1 : y0, k & 4 ? z1 : z0).applyMatrix4(e).applyMatrix4(_m).y);
    return low;
  }
}

/** How joint `o` is turned in the space of root `R` (in the world he is drawn leaned from the camera, model.js: no rotation). */
function turned(o, R, out) {
  out.copy(o.quaternion);
  for (let p = o.parent; p && p !== R; p = p.parent) out.premultiply(p.quaternion);
  return out;
}

/** Arm `i` (0 right, 1 left) of rig `r` to where its wrist is at `at` (world), or as near as it reaches: the elbow in the plane it is in.
 *  (His right fist is a joint of its own, on his body.) */
export function armTo(r, i, at) {
  const a = i ? r.arms.L : r.arms.R, R = r.root, N = _inv.copy(R.matrixWorld).invert(), T = _t.copy(at).applyMatrix4(N);
  const S = _s.setFromMatrixPosition(a.upper.matrixWorld).applyMatrix4(N), E = _e.setFromMatrixPosition(a.fore.matrixWorld).applyMatrix4(N), W = _w.set(0, -DIM.foreArm, 0).applyMatrix4(a.fore.matrixWorld).applyMatrix4(N);
  const A = S.distanceTo(E), F = E.distanceTo(W), d = clamp(S.distanceTo(T), Math.abs(A - F) + 0.02, (A + F) * 0.9925);
  const u = _u.subVectors(S, E).normalize(), v = _v.subVectors(W, E).normalize();
  _n.crossVectors(u, v);
  if (_n.lengthSq() < 1e-6) return;
  _n.normalize();
  const now = Math.acos(clamp(u.dot(v), -1, 1)), to = Math.acos(clamp((A * A + F * F - d * d) / (2 * A * F), -1, 1));
  _qk.setFromAxisAngle(_n, to - now);
  turned(a.upper, R, _qu);
  _qf.copy(_qu).multiply(a.fore.quaternion).premultiply(_qk);
  v.multiplyScalar(F).applyQuaternion(_qk).add(E).sub(S).normalize();
  _q2.setFromUnitVectors(v, u.subVectors(T, S).normalize());
  _qu.premultiply(_q2);
  _qf.premultiply(_q2);
  turned(a.upper.parent, R, _q2).invert();
  a.upper.quaternion.copy(_q2).multiply(_qu);
  a.fore.quaternion.copy(_qu).invert().multiply(_qf);
  a.upper.updateMatrixWorld(true);
  if (i) return;
  _v.set(0, -DIM.foreArm, 0).applyMatrix4(a.fore.matrixWorld).sub(W.applyMatrix4(R.matrixWorld)).add(_u.setFromMatrixPosition(r.sword.matrixWorld));
  r.sword.position.copy(r.sword.parent.worldToLocal(_v));
  r.sword.updateMatrixWorld(true);
}
