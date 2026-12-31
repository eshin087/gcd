import * as THREE from 'three';
import { Soft, frame } from './pose.js';

// HIS TAIL (`?anatomy=wyrm`): it grows out of the drawn pelvis and goes the way the shipped one goes (glbModel.js: the drake's tail
// with its springs, its wag, straight in a strike), joint by joint from the root, each joint turning at most so far against the
// one before it. What the root cannot do at once the next joints do, so a turn of his runs down it. It comes down to the floor in an
// arc and lies on it, as thick as it is there, its spines up. (The shipped one lay up to 1.7 m in the floor, folded 90 degrees at
// its root, crossed from one flank to the other in ten frames and rolled over on the way, its spines in the ground.)

const DEG = Math.PI / 180, N = 13;
const TAIL = {
  /** m: how far its underside is below its joints, root to tip (as sculpted). */
  thick: [0.8, 0.8, 0.88, 0.9, 0.94, 0.94, 0.9, 0.79, 0.62, 0.54, 0.5, 0.58, 0.67],
  end: [1.2, 0.42], // m: the tip goes on so far past its last joint, and stays that much over the floor
  /** degrees a joint turns at most against the one before (the first two are the pelvis's own). */
  bend: [0, 0, 13, 15, 17, 19, 20, 21, 22, 23, 24, 25, 25],
  lift: 14, // ... the second, over a leg that passes beneath it
  long: 1.09, // its joints are this much further apart than the shipped one's (it starts further into the body)
  root: [1, 1.2], // ... and the first two as sculpted, nearly
  land: 5.2, // m: the arc it comes down to the floor in
  roll: [5, 16], // degrees a joint: how fast its spines come up along it, in the air and on the floor
  w: [24, 15], // rad/s: how soon a joint follows, root and tip
  pace: [11, 20], // rad/s: ... and how fast at most
  tip: [18.5, 38, 84], // m/s: ... and any of it over his body: as he moves, as it is cocked for a blow, and in the blow
  quick: [1, 1.35, 2.3], // ... how much sooner a joint follows then
  lead: [0.45, 0.6, 0.9], // ... and how much of the shipped one's own pace it has from the start
  slack: 0.55, // stunned, or asleep, he holds it up no more: each joint falls this much for each m it goes on
  back: 14, // 1/s: how fast it comes back from where a leg has pushed it
  legs: [6, 1.0, 0.55, 0.45], // it lies clear of his hind legs: as far as this joint, how thick it is there, a shin, a metatarsus (m)
};
const V = () => new THREE.Vector3(), smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

export class Tail {
  constructor(part, pelvis, K) {
    this.parts = Array.from({ length: N }, (_, i) => part(`wyrmTail_${i}`));
    this.ok = this.parts.every(Boolean);
    if (!this.ok) return;
    this.parts.forEach((p, i) => (p.up = i ? this.parts[i - 1] : pelvis));
    this.pelvis = pelvis;
    this.L = this.parts.map((p, i) => (i < N - 1 ? this.parts[i + 1].bone.position.length() * K * TAIL.long : 1));
    for (let i = 0; i < 2; i++) this.L[i] = this.parts[i].b.distanceTo(this.parts[i + 1].b) * TAIL.root[i];
    this.out = V().subVectors(this.parts[2].b, this.parts[1].b).normalize(); // the way it leaves the body, as sculpted
    // (each joint's turn as sculpted, undone: along the tail, its spines up)
    this.as = this.parts.map((p, i) => {
      const a = this.parts[Math.min(i, N - 2)].b, b = this.parts[Math.min(i, N - 2) + 1].b, q = new THREE.Quaternion();
      frame(q, V().subVectors(b, a), new THREE.Vector3(0, 1, 0));
      return q.invert();
    });
    this.spine = V(); // the way its spines point, joint by joint
    this.raw = Array.from({ length: N }, V); // the shipped tail's joints
    this.way = Array.from({ length: N }, () => new Soft()); // each joint's own direction, on its way to the shipped one's
    this.was = Array.from({ length: N }, V);
    this._a = V();
    this._b = V();
    this._d = V();
    this._u = V();
    this._v = V();
    this.off = Array.from({ length: TAIL.legs[0] - 1 }, () => new Soft()); // what its first joints turn to lie clear of his legs
    this.due = this.off.map(V); // ... and what they would now
    this.to = [...this.way, ...this.off].map(() => [V(), V()]); // (a frame's start and what it would come to: ways, then those)
    this.ends = [4, 6, 8, 10, N - 1].map((i) => ({ p: this.parts[i], was: V() })); // where its half, its end ... were, off its root
    this.cap = TAIL.tip[0];
    this.soon = 1;
    this._l = V();
    this._m = V();
    this._q = new THREE.Quaternion();
  }

  reset() {
    if (!this.ok) return;
    for (const w of this.way) w.live = false;
    for (const c of this.off) c.live = false;
  }

  /** What the retarget has on the bones, before anything is moved. */
  read(rootInv, rootQ) {
    if (!this.ok) return;
    for (let i = 0; i < N; i++) {
      this.parts[i].read(rootInv, rootQ);
      this.raw[i].copy(this.parts[i].P);
    }
  }

  /** `d` (unit) no further than `max` rad from `from` (unit). */
  _within(d, from, max) {
    const a = from.angleTo(d);
    if (a <= max) return d;
    const x = this._a.crossVectors(from, d);
    if (!(x.lengthSq() > 1e-10)) x.set(0, 1, 0);
    return d.copy(from).applyAxisAngle(x.normalize(), max);
  }

  /** One frame. `blow` 0: he goes about; 1: it is cocked for a blow; 2: he strikes with it now. `legs`: his hind legs, laid (it lies clear of them). `slack`: how limp he is (0..1). */
  lay(dt, blow, legs, slack) {
    if (!this.ok) return;
    this.legs = legs;
    // (from one of the three into the next in a few frames)
    this.cap += Math.max(-400 * dt, Math.min(500 * dt, TAIL.tip[blow] - this.cap));
    this.soon += Math.max(-8 * dt, Math.min(12 * dt, TAIL.quick[blow] - this.soon));
    const { parts: T, L, raw: R, way, was, _b: before, _d: d, _q: q } = this, P = this.pelvis, live = way[2].live && dt > 0;
    P.carry(T[0].b, T[0].P);
    // which way each joint would go now, on its way to the shipped one's
    for (let i = 2; i < N - 1; i++) {
      const s = way[i], t = i / (N - 1), his = this._a.subVectors(R[i + 1], R[i]);
      if (his.lengthSq() < 1e-6) his.set(0, 0, -1);
      his.normalize();
      if (slack > 0.01) his.setY(his.y + (Math.min(his.y, -TAIL.slack) - his.y) * slack).normalize();
      const old = was[i].copy(s.live ? s.x : his).normalize();
      d.copy(s.step(his, (TAIL.w[0] + (TAIL.w[1] - TAIL.w[0]) * t) * this.soon, TAIL.lead[blow], dt));
      if (!(d.lengthSq() > 1e-4)) d.copy(old);
      d.normalize();
      if (live) this._within(d, old, (TAIL.pace[0] + (TAIL.pace[1] - TAIL.pace[0]) * t) * (blow > 1 ? 1.4 : 1) * Math.min(dt, 0.1));
      s.x.copy(d);
    }
    const { off, to } = this, most = this.cap * Math.min(dt, 0.1);
    for (let i = 0; i < off.length; i++) to[N + i][0].copy(off[i].x);
    this._chain(Math.max(0, dt));
    if (live) {
      // none of it faster than its end may go: the whole of it goes that much of the way
      let k = 1;
      for (let n = 0; n < 4; n++) {
        let go = 0;
        for (const e of this.ends) go = Math.max(go, this._v.subVectors(e.p.P, T[0].P).distanceTo(e.was));
        if (go <= most * 1.03) break;
        if (k === 1) {
          for (let i = 2; i < N - 1; i++) to[i][1].copy(way[i].x);
          for (let i = 0; i < off.length; i++) to[N + i][1].copy(off[i].x);
        }
        k *= most / go;
        for (let i = 2; i < N - 1; i++) way[i].x.copy(this._within(this._u.copy(to[i][1]), was[i], was[i].angleTo(to[i][1]) * k));
        for (let i = 0; i < off.length; i++) off[i].x.lerpVectors(to[N + i][0], to[N + i][1], Math.sqrt(k)); // (out of a leg's way before all else)
        this._chain();
      }
      if (k < 1) {
        for (let i = 2; i < N - 1; i++) way[i].v.multiplyScalar(k);
        for (const c of off) c.v.multiplyScalar(Math.sqrt(k));
      }
    }
    for (const e of this.ends) e.was.subVectors(e.p.P, T[0].P);
  }

  /**
   * How far the link `l` m long from the joint `at` along `d` has to turn to lie clear of the shins and the metatarsi: up over one that
   * passes beneath it, aside from one that stands beside. The way over goes from the one into the other, so that a leg may cross
   * under him and out again and the tail never springs.
   */
  _clear(d, at, l, out) {
    const [, thick, shin, meta] = TAIL.legs, r = this._a, e = this._l, f = Math.hypot(d.x, d.z);
    out.set(0, 0, 0);
    if (f < 0.2) return out;
    for (const L of this.legs) for (let k = 0; k < 2; k++) {
      const p = k ? L.c.P : L.b.P, q = k ? L.d.P : L.c.P, o = thick + (k ? meta : shin);
      // (the nearest places of the two, link against link)
      const ux = d.x * l, uy = d.y * l, uz = d.z * l, vx = q.x - p.x, vy = q.y - p.y, vz = q.z - p.z, wx = at.x - p.x, wy = at.y - p.y, wz = at.z - p.z;
      const a = l * l, b = ux * vx + uy * vy + uz * vz, c = vx * vx + vy * vy + vz * vz, g = ux * wx + uy * wy + uz * wz, h = vx * wx + vy * wy + vz * wz, D = a * c - b * b;
      let s = D > 1e-6 ? Math.min(1, Math.max(0, (b * h - c * g) / D)) : 0.5, t = (b * s + h) / c;
      if (t < 0 || t > 1) {
        t = t < 0 ? 0 : 1;
        s = Math.min(1, Math.max(0, (t * b - g) / a));
      }
      r.set(wx + s * ux - t * vx, wy + s * uy - t * vy, wz + s * uz - t * vz);
      const r2 = r.lengthSq();
      if (r2 >= o * o) continue;
      const side = (r.x * d.z - r.z * d.x) / f, w = smooth((r.y + 0.35) / 0.8), near = Math.min(1, Math.max(-1, side / 0.45));
      e.set((d.z / f) * near * (1 - w), w, (-d.x / f) * near * (1 - w));
      const n = e.length();
      if (n < 0.05) continue;
      e.multiplyScalar(1 / n);
      const y = r.dot(e), far = Math.sqrt(Math.max(0, o * o - r2 + y * y)) - y;
      if (far > 0) out.addScaledVector(e, Math.min(0.75, far / (Math.max(0.4, s) * l)) * Math.min(1, n));
    }
    return out;
  }

  /** The joints from the pelvis out: each along its own way as far as its bend and the floor let it, its spines up. (No `dt`: again.) */
  _chain(dt) {
    const { parts: T, L, way, _b: before, _d: d, _q: q } = this, P = this.pelvis;
    before.copy(this.out).applyQuaternion(P.Q);
    const up = this.spine.set(0, 1, 0).applyQuaternion(P.Q);
    for (let i = 0; i < N - 1; i++) {
      const p = T[i];
      if (i < 2) d.copy(before);
      else this._within(d.copy(way[i].x), before, TAIL.bend[i] * DEG);
      if (i > 0 && i < TAIL.legs[0]) {
        const c = this.off[i - 1];
        if (dt >= 0) {
          // (out of a leg's way at once, back again at its leisure)
          const m = this._clear(d, p.P, L[i], this._m), was = this.due[i - 1];
          if (!c.live || m.lengthSq() >= was.lengthSq()) was.copy(m);
          else was.lerp(m, 1 - Math.exp(-TAIL.back * dt));
          c.step(was, 24, 0.5, dt);
        }
        this._within(d.add(c.x).normalize(), before, (i > 1 ? TAIL.bend[i] * 2 : TAIL.lift) * DEG);
      }
      if (i > 1) {
        // over the floor: the lower it is, the flatter it goes on; under its own thickness it comes up
        const h = p.P.y - TAIL.thick[i], down = h > 0 ? Math.sin(Math.acos(Math.max(0, 1 - h / TAIL.land))) : 0;
        let low = Math.max(-down, (TAIL.thick[i + 1] - p.P.y) / L[i]);
        if (i === N - 2) low = Math.max(low, (TAIL.end[1] - p.P.y) / (L[i] + TAIL.end[0]));
        const y = Math.min(0.6, low);
        if (d.y < y) {
          const f = Math.hypot(d.x, d.z), k = Math.sqrt(1 - y * y);
          if (f > 1e-4) d.set((d.x / f) * k, y, (d.z / f) * k);
          else d.set(0, y, -k);
        }
      }
      // its spines go along as it bends, and come up joint by joint
      if (i > 0) up.applyQuaternion(q.setFromUnitVectors(before, d));
      const ux = -d.x * d.y, uy = 1 - d.y * d.y, uz = -d.z * d.y, ul = Math.hypot(ux, uy, uz);
      if (i > 1 && ul > 0.05) {
        const on = 1 - Math.min(1, Math.max(0, (p.P.y - TAIL.thick[i]) / 1.6));
        this._within(this._u.set(ux / ul, uy / ul, uz / ul), up.normalize(), (TAIL.roll[0] + (TAIL.roll[1] - TAIL.roll[0]) * on) * DEG * Math.min(1, ul * 2));
        up.copy(this._u);
      }
      frame(p.Q, d, up);
      p.Q.multiply(this.as[i]);
      T[i + 1].P.copy(p.P).addScaledVector(d, L[i]);
      before.copy(d);
    }
    T[N - 1].Q.copy(T[N - 2].Q);
  }

  put(K) {
    if (this.ok) for (const p of this.parts) p.put(K);
  }
}
