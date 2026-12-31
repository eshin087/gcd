import * as THREE from 'three';

// The drawn body's bones (body.js): each is posed by where its joint stands and how far it has turned since the sculpture was
// sculpted, both in his ROOT's frame (his yaw and place on the floor taken off: +X his left, +Y up, +Z ahead), in METRES. The
// pose it was sculpted in is "no turn": nothing of the retarget's own offsets (glbModel.js) comes along.

const _m = new THREE.Matrix4(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _qi = new THREE.Quaternion();

/** The turn that lays +Z along `fwd` and +Y as near `up` as that allows. `fwd` need not be unit; false when it says nothing. */
export function frame(out, fwd, up) {
  _z.copy(fwd);
  const l = _z.length();
  if (!(l > 1e-9)) return false;
  _z.multiplyScalar(1 / l);
  _y.copy(up).addScaledVector(_z, -up.dot(_z));
  let ly = _y.length();
  if (!(ly > 1e-6)) {
    _y.set(0, 0, 1).addScaledVector(_z, -_z.z);
    ly = _y.length();
    if (!(ly > 1e-6)) _y.set(0, 1, 0).addScaledVector(_z, -_z.y), (ly = _y.length());
  }
  _y.multiplyScalar(1 / ly);
  out.setFromRotationMatrix(_m.makeBasis(_x.crossVectors(_y, _z), _y, _z));
  return true;
}

/** One bone of the sculpture: where it was sculpted (`b` m, `q`), and its pose now (`P` m, `Q` its turn since, `W` = Q q). */
export class Part {
  constructor(bone, inverse, K) {
    const m = new THREE.Matrix4().copy(inverse).invert(), s = new THREE.Vector3();
    this.bone = bone;
    this.b = new THREE.Vector3();
    this.q = new THREE.Quaternion();
    m.decompose(this.b, this.q, s);
    this.b.multiplyScalar(K);
    this.P = new THREE.Vector3();
    this.Q = new THREE.Quaternion();
    this.W = new THREE.Quaternion();
    this.up = null; // the part it hangs from (null: the sculpture's own holder)
  }

  /** Where a point of the sculpture (m, as sculpted) that this bone holds is now. */
  carry(x, out) {
    return out.subVectors(x, this.b).applyQuaternion(this.Q).add(this.P);
  }

  /** Read what is on the bone (`rootInv`: world to his root's frame in metres; `rootQ`: the root's turn, inverted). */
  read(rootInv, rootQ) {
    this.P.setFromMatrixPosition(this.bone.matrixWorld).applyMatrix4(rootInv);
    this.bone.getWorldQuaternion(this.W).premultiply(rootQ);
    this.Q.copy(this.W).multiply(_qi.copy(this.q).invert());
  }

  /** Put the pose on the bone (its parent's first). `K`: metres in one GLB unit. */
  put(K) {
    const u = this.up;
    this.W.copy(this.Q).multiply(this.q);
    if (u) {
      _qi.copy(u.W).invert();
      this.bone.position.subVectors(this.P, u.P).applyQuaternion(_qi).divideScalar(K);
      this.bone.quaternion.copy(_qi).multiply(this.W);
    } else {
      this.bone.position.copy(this.P).divideScalar(K);
      this.bone.quaternion.copy(this.W);
    }
  }
}

const clampDt = (dt) => (dt > 0 ? Math.min(dt, 0.1) : 0);

/**
 * A point that follows another the way a weight does: it has to be set moving and has to be stopped (critically damped, exact
 * for any step). `w` rad/s: how soon it is there (nine tenths of the way in 3.9 / w s). `lead` 0..1: how much of the other's own
 * pace it has from the start (1: it never lags behind an even move).
 */
export class Soft {
  constructor() {
    this.x = new THREE.Vector3();
    this.v = new THREE.Vector3();
    this._t = new THREE.Vector3();
    this.live = false;
  }

  set(to) {
    this.x.copy(to);
    this._t.copy(to);
    this.v.set(0, 0, 0);
    this.live = true;
    return this.x;
  }

  step(to, w, lead, dt) {
    dt = clampDt(dt);
    if (!this.live) return this.set(to);
    if (!(dt > 0)) return this.x;
    const e = Math.exp(-w * dt), lag = (2 * (1 - lead)) / w, { x, v, _t: t } = this;
    for (const k of AXES) {
      const pace = (to[k] - t[k]) / dt, y = x[k] - t[k] + lag * pace, yd = v[k] - pace, j = yd + w * y;
      x[k] = to[k] - lag * pace + (y + j * dt) * e;
      v[k] = pace + (yd - w * j * dt) * e;
    }
    t.copy(to);
    if (!Number.isFinite(x.x + x.y + x.z + v.x + v.y + v.z)) this.set(to);
    return x;
  }
}
const AXES = ['x', 'y', 'z'];

/** The same for one number, toward one that stands still in the step. */
export class Soft1 {
  constructor(w) {
    this.w = w;
    this.x = this.v = 0;
    this.live = false;
  }

  step(to, dt, w = this.w) {
    dt = clampDt(dt);
    if (!this.live || !Number.isFinite(this.x + this.v)) {
      this.x = to;
      this.v = 0;
      this.live = true;
      return to;
    }
    if (!(dt > 0)) return this.x;
    const e = Math.exp(-w * dt), y = this.x - to, j = this.v + w * y;
    this.x = to + (y + j * dt) * e;
    this.v = (this.v - w * j * dt) * e;
    return this.x;
  }
}

const _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _ra = new THREE.Vector3(), _rb = new THREE.Vector3();
/** A turn as a vector: its axis, as long as its angle (the short way round). */
export function toVec(q, out) {
  const s = q.w < 0 ? -1 : 1, n = Math.hypot(q.x, q.y, q.z);
  if (!(n > 1e-9)) return out.set(0, 0, 0);
  const a = (2 * Math.atan2(n, s * q.w) * s) / n;
  return out.set(q.x * a, q.y * a, q.z * a);
}
export function fromVec(v, out) {
  const a = v.length();
  if (!(a > 1e-9)) return out.set(v.x / 2, v.y / 2, v.z / 2, 1).normalize();
  const s = Math.sin(a / 2) / a;
  return out.set(v.x * s, v.y * s, v.z * s, Math.cos(a / 2));
}

/** The same for a turn. */
export class SoftTurn {
  constructor() {
    this.q = new THREE.Quaternion();
    this.v = new THREE.Vector3();
    this._t = new THREE.Quaternion();
    this.live = false;
  }

  set(to) {
    this.q.copy(to);
    this._t.copy(to);
    this.v.set(0, 0, 0);
    this.live = true;
    return this.q;
  }

  step(to, w, lead, dt) {
    dt = clampDt(dt);
    if (!this.live) return this.set(to);
    if (!(dt > 0)) return this.q;
    const e = Math.exp(-w * dt), lag = (2 * (1 - lead)) / w, { q, v, _t: t } = this;
    const pace = toVec(_qa.copy(to).multiply(_qb.copy(t).invert()), _ra).divideScalar(dt); // the other's own turning
    const off = toVec(_qa.copy(q).multiply(_qb.copy(t).invert()), _rb); // how far this one is from where it was
    for (const k of AXES) {
      const y = off[k] + lag * pace[k], yd = v[k] - pace[k], j = yd + w * y;
      off[k] = (y + j * dt) * e - lag * pace[k];
      v[k] = pace[k] + (yd - w * j * dt) * e;
    }
    q.copy(fromVec(off, _qa)).multiply(to).normalize();
    t.copy(to);
    if (!Number.isFinite(q.x + q.y + q.z + q.w + v.x + v.y + v.z)) this.set(to);
    return q;
  }
}

const _ea = new THREE.Vector3(), _eq = new THREE.Quaternion(), _er = new THREE.Vector3();
/**
 * A part that goes where the drake has it, but as a weight does: it is set moving over some frames, never faster than `pace`
 * (m/s) or `turn` (rad/s), and what the drake does in one frame it does in a few. `hold` 1: soft; 0: hard on it (a fire leaves
 * it: it may be late by a frame or two, never more). `pure`: exactly the drake's, however fast (a blow with it).
 */
export class Ease {
  constructor(o) {
    this.o = { w: 26, hard: 62, lead: 0.8, pace: 19.5, turn: 9, back: 0.07, slow: 18, ...o };
    this.s = new Soft();
    this.r = new SoftTurn();
    this.k = 1; // how much of it is this one's own way (0: the drake's)
    this.h = 1; // ... and how soft
    this.v = this.a = 0; // how fast it went and turned (m/s, rad/s)
    this.first = false; // it has just set off: how far off the drake's is, is not how fast that goes
  }

  reset() {
    this.s.live = this.r.live = false;
  }

  /** It is at `P`, `Q`, at rest, and goes on from there. */
  from(P, Q) {
    this.s.set(P);
    this.r.set(Q);
    this.k = 1;
    this.v = this.a = 0;
    this.first = true;
  }

  /** `P`, `Q`: the drake's (changed to this one's). `slack` m/s, `spin` rad/s: what it may do over its own pace. */
  step(P, Q, dt, hold = 1, pure = false, slack = 0, spin = 0) {
    const { s, r, o } = this;
    if (!s.live || !r.live) {
      this.from(P, Q);
      this.first = false;
      this.h = hold;
      this.k = pure ? 0 : 1;
      return;
    }
    if (!(dt > 0)) {
      P.copy(s.x);
      Q.copy(r.q);
      return;
    }
    dt = Math.min(dt, 0.1);
    if (this.first) {
      s._t.copy(P);
      r._t.copy(Q);
      this.first = false;
    }
    this.h += Math.max(-dt / 0.06, Math.min(dt / 0.12, hold - this.h));
    this.k += Math.max(-dt / o.back, Math.min(dt / o.back, (pure ? 0 : 1) - this.k));
    const w = o.hard + (o.w - o.hard) * this.h, lead = 1 + (o.lead - 1) * this.h, k = this.k;
    const x0 = _ea.copy(s.x), q0 = _eq.copy(r.q);
    s.step(P, w, lead, dt);
    r.step(Q, w, lead, dt);
    if (k < 1) {
      s.x.lerp(P, 1 - k);
      r.q.slerp(Q, 1 - k);
    }
    // (a blow is as fast as it is; all else keeps to its pace, and comes down to it from a blow's)
    const slow = Math.exp(-o.slow * dt), top = Math.max(o.pace + slack, this.v * slow), l = s.x.distanceTo(x0);
    if (l > top * dt && !pure) {
      s.x.sub(x0).multiplyScalar((top * dt) / l).add(x0);
      s.v.setLength(Math.min(s.v.length(), top));
    }
    const round = Math.max(o.turn + spin, this.a * slow), a = r.q.angleTo(q0);
    if (a > round * dt && !pure) {
      r.q.copy(q0.slerp(r.q, (round * dt) / a));
      const v = r.v.length();
      if (v > round) r.v.multiplyScalar(round / v);
    }
    this.v = Math.min(l / dt, pure ? Infinity : top);
    this.a = Math.min(a / dt, pure ? Infinity : round);
    if (!(k > 0)) {
      s.v.copy(_er.subVectors(s.x, x0).divideScalar(dt));
      r.v.set(0, 0, 0);
    }
    P.copy(s.x);
    Q.copy(r.q);
  }
}
