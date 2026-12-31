import * as THREE from 'three';
import { frame } from './pose.js';

// HIS LEGS (`?anatomy=wyrm`): each is laid from the joint the trunk carries to the paw that stands, steps or strikes (feet.js), with
// the lengths it was sculpted with. A foreleg is two links and a paw. A hind leg is three and a paw, and bends the way an animal's
// does that stands on its toes: thigh and metatarsus keep to the angle they have to each other, so knee and hock open and close
// together (two links again: thigh and metatarsus as one, the shin the other).

const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const DEG = Math.PI / 180;
const HOCK = 0.42; // m: (he lies) his hock is this far over the floor
const EASE = 0.7; // m: ... and over how much his elbows and knees come to rest on it
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const LEGS = {
  straight: 0.985, // of its whole length: as far as a leg ever goes
  shut: [62, 46], // degrees: a foreleg's elbow, a hind leg's knee never closes further than this under his weight (the paw stays out) ...
  tight: [48, 40], // ... and with the paw off the floor in a step
  swing: 900, // degrees/s: how fast the plane a leg bends in may turn
};

export class Leg {
  constructor(part, hind, side) {
    const s = side > 0 ? 'Left' : 'Right', n = (i) => part(`${hind ? 1 : 0}_${s}_Limb_${i}`);
    this.hind = hind;
    this.side = side;
    this.hang = n(0); // the shoulder blade, the strip over the hip
    this.a = n(1);
    this.b = n(2);
    this.c = n(3); // the forepaw; the metatarsus
    this.d = hind ? n(4) : null; // the hind paw
    this.a.up = this.hang;
    this.b.up = this.a;
    this.c.up = this.b;
    if (hind) this.d.up = this.c;
    this.paw = hind ? this.d : this.c;
    // as sculpted: the two links and the hinge they turn about
    this.u = V().subVectors(this.b.b, this.a.b);
    if (hind) this.u.add(this.d.b).sub(this.c.b);
    this.w = V().subVectors(this.c.b, this.b.b);
    this.lu = this.u.length();
    this.lw = this.w.length();
    const h = V().crossVectors(this.u, this.w).normalize();
    this.fu = Q();
    this.fw = Q();
    frame(this.fu, this.u, h);
    frame(this.fw, this.w, h);
    this.fu.invert();
    this.fw.invert();
    this.most = (this.lu + this.lw) * LEGS.straight;
    const reach = (deg) => Math.sqrt(this.lu ** 2 + this.lw ** 2 - 2 * this.lu * this.lw * Math.cos(deg * DEG));
    this.least = reach(LEGS.shut[hind ? 1 : 0]);
    this.tight = reach(LEGS.tight[hind ? 1 : 0]);
    this.low = this.least; // (the least now: feet.js)
    this.first = hind ? V().subVectors(this.b.b, this.a.b).dot(this.u) / this.lu ** 2 : 1; // how much of the first link lies before the elbow, the knee
    this.floor = -Infinity; // m: (he lies) that joint stays over this
    this.round = 0; // ... and the side of the leg on which it does
    this.h = V(); // the hinge now
    this.live = false;
    this.bend = 0; // degrees between the two links
    this.miss = 0; // m the paw's joint is short of where it was asked to be
    this._d = V();
    this._h = V();
    this._u = V();
    this._w = V();
    this._q = Q();
    this._r = Q();
    this._f = V();
  }

  /** The leg from its joint `a.P` to `at` (the paw's joint), its elbow or knee toward `pole`; the paw turned `turn`. */
  lay(at, turn, pole, dt, stretch = 1) {
    const { a, b, c, d, _d: D, _h: h, _u: U, _w: W } = this;
    D.subVectors(at, a.P);
    let l = D.length();
    if (!(l > 1e-4)) D.set(0, -(l = 1), 0);
    D.multiplyScalar(1 / l);
    const most = this.most * stretch, x = Math.min(most, Math.max(this.low, l)), k = x > this.most ? x / this.most : 1;
    this.miss = Math.abs(l - x);
    // the hinge: from the pole; it comes round over frames, and not at all while the leg points along the pole
    h.crossVectors(pole, D);
    const clear = h.length() / (pole.length() || 1);
    if (clear > 1e-4) h.divideScalar(h.length());
    if (!this.live) this.h.copy(clear > 1e-4 ? h : this._w.set(this.side, 0, 0));
    else if (clear > 0.08 && dt > 0) {
      this.h.addScaledVector(D, -this.h.dot(D)).normalize();
      const t = this.h.angleTo(h), max = LEGS.swing * DEG * Math.min(dt, 0.1) * Math.min(1, clear / 0.4);
      if (t > 1e-5) this.h.applyQuaternion(this._q.setFromAxisAngle(this._w.crossVectors(this.h, h).lengthSq() > 1e-10 ? this._w.normalize() : this._w.copy(D), Math.min(t, max)));
    }
    this.h.addScaledVector(D, -this.h.dot(D)).normalize();
    this.live = true;
    const lu = this.lu * k, lw = this.lw * k, cu = (x * x + lu * lu - lw * lw) / (2 * x), su = Math.sqrt(Math.max(0, lu * lu - cu * cu));
    this.bend = Math.acos(Math.max(-1, Math.min(1, (lu * lu + lw * lw - x * x) / (2 * lu * lw)))) / DEG;
    const p = this._w.crossVectors(D, this.h); // (across the leg, on the pole's side)
    let H = this.h;
    // (its elbow or knee over the floor, and its hock: round the leg to the nearest side on which they are, or as near as it gets)
    // (it eases onto it: from right under the leg out to a side is a long way for a little height)
    const is = a.P.y + this.first * (cu * D.y + su * p.y), e = this.floor + EASE, up = is < e ? this.floor + EASE * Math.exp((is - e) / EASE) : is;
    const least = (up - a.P.y) / this.first - cu * D.y, high = d && this.floor > 0 ? (at.y - HOCK) / (1 - this.first) - cu * D.y : Infinity, y = Math.max(least, Math.min(high, su * p.y));
    if (this.floor < 0) this.round = 0;
    if (Math.abs(su * p.y - y) > 1e-4) {
      const A = su * Math.hypot(p.y, H.y), top = Math.atan2(-H.y, p.y), off = Math.acos(clamp(y / (A || 1), -1, 1));
      // (once it lies on one side of him it stays there)
      if (!this.round) this.round = Math.abs(top - off) < Math.abs(top + off) ? -1 : 1;
      H = this._f.copy(H).applyQuaternion(this._q.setFromAxisAngle(D, top + off * this.round));
      p.crossVectors(D, H);
    }
    U.copy(D).multiplyScalar(cu).addScaledVector(p, su);
    W.copy(D).multiplyScalar(x).sub(U);
    frame(a.Q, U, H);
    a.Q.multiply(this.fu);
    frame(b.Q, W, H);
    b.Q.multiply(this.fw);
    b.P.subVectors(b.b, a.b).multiplyScalar(k).applyQuaternion(a.Q).add(a.P);
    c.P.subVectors(c.b, b.b).multiplyScalar(k).applyQuaternion(b.Q).add(b.P);
    if (d) {
      c.Q.copy(a.Q);
      d.P.subVectors(d.b, c.b).multiplyScalar(k).applyQuaternion(c.Q).add(c.P);
      d.Q.copy(turn);
    } else c.Q.copy(turn);
  }

  put(K) {
    this.hang.put(K);
    this.a.put(K);
    this.b.put(K);
    this.c.put(K);
    if (this.d) this.d.put(K);
  }
}
