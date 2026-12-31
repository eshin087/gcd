import * as THREE from 'three';
import { Soft1, frame } from './pose.js';
import { NECK_N } from './skin.js';

// HIS NECK (`?anatomy=wyrm`): one curve from the chest to the skull. It leaves the chest the way the sculpted neck does, comes
// into the skull the way the skull is set on, and keeps its length: with the head far out it is nearly straight, with the head
// close it folds into its S instead of getting shorter. (The shipped one is a bar with the head hinged on its end, stretched
// from .45 to 1.1 of its length and bent up to 146 degrees at that hinge. The hidden drake's own chain has no use here: it is a
// thin line that folds sideways where its head is pulled in, and nobody ever saw it.)

const FINE = 24; // how fine the curve is cut before the joints are laid on it
const NECK = {
  long: 6, // m, his neck's length standing
  short: [0.91, 1.1], // with the head near it draws in to this share of that, and folds no more than it must: this much over the way
  least: 0.3, // how far its two ends run on as they point, of the way between them, at least (a third: the plain curve)
  most: 0.5, // ... and at most, of `long`: further they would run past each other and fold it flat
  base: [0.34, 26], // how much of the way to the straight line the neck's root turns in the chest, at most (degrees)
  nod: [0.5, 34], // ... and the skull on the neck's end
  arch: [104, 96, 0.56], // what is still too long for the way goes over the top in an arch: degrees its root leans back for it, and it
  // comes down onto the skull, at most (from where the two above left them); the root's share
  slack: [12, 21, 0.3], // degrees: further than this neither is behind that; how fast it is caught up: rad/s at most, rad for each m the head comes
  soft: [18, 0.6, 32, 60], // how soon they follow (pose.js Soft1): at rest, more for each m/s of the head, at most, in a bite
};
const DEG = Math.PI / 180, BACK = 1.6;
const V = () => new THREE.Vector3();
const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

export class Neck {
  /** `line`: the neck's middle as sculpted (skin.js neckLine), `K` metres in a GLB unit. */
  constructor(line, K) {
    this.F = Array.from({ length: FINE + 1 }, V); // the curve, cut fine
    this.L = new Float64Array(FINE + 1);
    this.J = Array.from({ length: NECK_N + 1 }, V); // the joints (the last: the skull's seat)
    this.T = Array.from({ length: NECK_N + 1 }, V);
    this.U = Array.from({ length: NECK_N + 1 }, V);
    // as sculpted: each joint's place, and the frame the neck has there (+Z along it, +Y its back)
    this.fi = [];
    this.dir0 = line.dir(0, V());
    this.dir1 = line.dir(1, V());
    this.up0 = V().set(0, this.dir0.z, -this.dir0.y);
    this.up1 = V().set(0, this.dir1.z, -this.dir1.y);
    this.seat = line.at(1, V()).multiplyScalar(K);
    for (let i = 0; i <= NECK_N; i++) {
      const u = i / NECK_N, d = V();
      if (i === 0) d.copy(this.dir0);
      else if (i === NECK_N) d.copy(this.dir1);
      else d.subVectors(line.at(u + 0.5 / NECK_N, V()), line.at(u - 0.5 / NECK_N, V())).normalize();
      const f = new THREE.Quaternion();
      frame(f, d, V().set(0, d.z, -d.y));
      this.fi.push(f.invert());
    }
    this.length = 0;
    this.d0 = V();
    this.d1 = V();
    this._c = V();
    this._a = V();
    this._b = V();
    this._q = new THREE.Quaternion();
    this._e0 = V();
    this._e1 = V();
    this._u = V();
    this.lean = new Soft1(24); // rad: how far the root leans back for the arch now
    this.drop = new Soft1(24); // ... and how far down it comes onto the skull
    this.at = V(); // where the skull sat in the last frame, as the chest sees it
    this.pace = 0; // m/s: how fast it goes there
  }

  reset() {
    this.lean.live = this.drop.live = false;
    this.pace = -1;
  }

  /** Its two ends in an arch: the root back by `a`, the skull's end down by `b` (rad), about the axis `x`. */
  _bend(a, b, x) {
    this.d0.copy(this._e0).applyAxisAngle(x, a);
    this.d1.copy(this._e1).applyAxisAngle(x, -b);
  }

  /** Half the turn of an arc whose chord is `r` of its length (rad). */
  _arc(r) {
    if (r >= 0.9999) return 0;
    let t = Math.min(2.6, Math.sqrt(6 * (1 - r)) * (1 + 0.16 * (1 - r)));
    for (let i = 0; i < 3; i++) t -= (Math.sin(t) - r * t) / (Math.cos(t) - r);
    return t;
  }

  /** `d` turned toward `to` (both unit) by `share` of the angle between them, at most `max` degrees; none where they oppose. */
  _toward(d, to, share, max) {
    const a = d.angleTo(to);
    if (!(a > 1e-4)) return;
    const x = this._a.crossVectors(d, to);
    if (!(x.lengthSq() > 1e-8)) return;
    d.applyAxisAngle(x.normalize(), Math.min(share * a, max * DEG) * (1 - smooth((a / DEG - 140) / 35)));
  }

  /** The curve with its ends run out by `m` metres; its length. */
  _cut(p0, p3, m) {
    const { F, L, d0, d1 } = this;
    L[0] = 0;
    for (let i = 0; i <= FINE; i++) {
      const t = i / FINE, s = 1 - t, a = s * s * s, b = 3 * s * s * t, c = 3 * s * t * t, d = t * t * t;
      F[i].set(
        (a + b) * p0.x + b * m * d0.x + (c + d) * p3.x - c * m * d1.x,
        (a + b) * p0.y + b * m * d0.y + (c + d) * p3.y - c * m * d1.y,
        (a + b) * p0.z + b * m * d0.z + (c + d) * p3.z - c * m * d1.z,
      );
      if (i) L[i] = L[i - 1] + F[i].distanceTo(F[i - 1]);
    }
    return L[FINE];
  }

  /**
   * Lay it from `base` (the chest's part of it: P, Q) to the skull (`skullQ` its turn, `seat` where the neck meets it). The
   * joints' places and turns go to `out` (Parts, the base first). `quick`: he bites.
   */
  lay(base, skullQ, seat, out, dt, quick) {
    const { _c: c, _a: a, _b: b, _q: q, d0, d1, F, L, J, T, U } = this;
    const way = c.subVectors(seat, base.P).length();
    if (!(way > 1e-3)) return false;
    a.copy(c).applyQuaternion(q.copy(base.Q).invert());
    if (dt > 0) this.pace = this.pace < 0 ? 0 : a.distanceTo(this.at) / dt;
    this.at.copy(a);
    c.multiplyScalar(1 / way);
    d0.copy(this.dir0).applyQuaternion(base.Q);
    d1.copy(this.dir1).applyQuaternion(skullQ);
    this._toward(d0, c, NECK.base[0], NECK.base[1]);
    this._toward(d1, c, NECK.nod[0], NECK.nod[1]);
    // as far out at both ends as gives it its length
    const long = NECK.long * Math.max(NECK.short[0], Math.min(1, (way * NECK.short[1]) / NECK.long)), P = base.P;
    let lo = way * NECK.least, hi = Math.max(lo, long * NECK.most), len = this._cut(P, seat, hi);
    // (across him: about it the neck bends up, and over the top)
    const x = b.set(-1, 0, 0).applyQuaternion(base.Q), side = x.dot(c);
    if (1 - side * side > 0.01) {
      // (with both ends along the way there is nothing to run out into: it would fold flat. Up from the chest and over it goes, as
      // round as an arc of its length is)
      x.addScaledVector(c, -side).normalize();
      const u = this._u.crossVectors(x, c);
      this._e0.copy(d0);
      this._e1.copy(d1);
      let a0 = 0, a1 = 0;
      if (len < long) {
        const t0 = Math.atan2(d0.dot(u), d0.dot(c)), t1 = Math.atan2(d1.dot(u), d1.dot(c));
        // (a skull tipped back past upright needs less and less of it, down to none: there is no leap from the one into the other)
        const more = Math.max(0, 2 * this._arc(way / long) - t0 + (t1 > BACK ? BACK - ((t1 - BACK) * (BACK + Math.PI)) / (Math.PI - BACK) : t1)), [m0, m1, k] = NECK.arch;
        a1 = Math.min(m1 * DEG, more * (1 - k));
        a0 = Math.min(m0 * DEG, more - a1);
        let v = 0, w = 1;
        for (let i = 0; i < 6; i++) {
          const m = (v + w) / 2;
          this._bend(m * a0, m * a1, x);
          if (this._cut(P, seat, hi) < long) v = m;
          else w = m;
        }
        a0 *= w;
        a1 *= w;
      }
      // (it follows softly, but never far behind what it needs: a neck still straight as the head is drawn in is folded flat)
      const [w0, wv, w1, wq] = NECK.soft, w = quick ? wq : Math.min(w1, w0 + wv * this.pace), slack = NECK.slack[0] * DEG;
      const most = Math.min(NECK.slack[1], NECK.slack[2] * this.pace) * dt, lean = this.lean, drop = this.drop;
      lean.step(a0, dt, w);
      drop.step(a1, dt, w);
      if (lean.x < a0 - slack) lean.x = Math.min(a0 - slack, lean.x + most);
      if (drop.x < a1 - slack) drop.x = Math.min(a1 - slack, drop.x + most);
      this._bend(lean.x, drop.x, x);
      len = this._cut(P, seat, hi);
    }
    if (len > long && hi > lo) {
      for (let i = 0; i < 8; i++) {
        const m = (lo + hi) / 2;
        if (this._cut(P, seat, m) < long) lo = m;
        else hi = m;
      }
      len = this._cut(P, seat, (lo + hi) / 2);
    }
    if (!(len > 1e-3)) return false;
    this.length = len;
    // the joints at even steps along it
    for (let i = 0, k = 0; i <= NECK_N; i++) {
      const s = (i / NECK_N) * len;
      while (k < FINE - 1 && L[k + 1] < s) k++;
      J[i].lerpVectors(F[k], F[k + 1], L[k + 1] > L[k] ? Math.min(1, (s - L[k]) / (L[k + 1] - L[k])) : 0);
    }
    // each joint's turn: along the curve there, its back carried up from the chest's and turned on the way to meet the skull's
    for (let i = 0; i <= NECK_N; i++) T[i].subVectors(J[Math.min(NECK_N, i + 1)], J[Math.max(0, i - 1)]).normalize();
    for (let i = 0; i <= NECK_N; i++) {
      if (i) U[i].copy(U[i - 1]).applyQuaternion(q.setFromUnitVectors(T[i - 1], T[i]));
      else U[0].copy(this.up0).applyQuaternion(base.Q);
      U[i].addScaledVector(T[i], -U[i].dot(T[i])).normalize();
    }
    const up = b.copy(this.up1).applyQuaternion(skullQ);
    up.addScaledVector(T[NECK_N], -up.dot(T[NECK_N])).normalize();
    const tw = Math.atan2(a.crossVectors(U[NECK_N], up).dot(T[NECK_N]), U[NECK_N].dot(up));
    this.twist = tw;
    for (let i = 0; i < NECK_N; i++) {
      if (Number.isFinite(tw)) U[i].applyAxisAngle(T[i], tw * smooth(i / NECK_N));
      const p = out[i];
      p.P.copy(J[i]);
      if (frame(p.Q, T[i], U[i])) p.Q.multiply(this.fi[i]);
    }
    return true;
  }
}
