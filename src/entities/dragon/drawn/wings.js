import * as THREE from 'three';
import { Soft1 } from './pose.js';
import { hang } from './skin.js';

// HOW HIS WINGS BEAT (`?anatomy=wyrm`). The hidden drake's beat is a pendulum: down as slowly as up, the whole wing one board. It keeps
// the clock (a stroke's dust, its sound and the lift of his body begin where that wing is highest) and how far a wing goes. Drawn,
// the way down is the shorter and the harder one, with the sail spread; on the way up elbow and fan close and the wing slips up half
// folded. The arm goes first, the hand after it, the fingers' ends last: they trail behind it either way.
//
// A wing that strikes (a buffet, a slam) is the drake's to the ends of its fingers: the hit spheres are on it. So is a shiver.

const DEG = Math.PI / 180, TAU = Math.PI * 2;
export const BEAT = {
  down: 0.38, // of a beat: the way down
  lag: [0, 0.025, 0.06], // of a beat: how far behind the clock the arm, the hand and the fingers' ends are
  fold: [34, 0.42], // on the way up: degrees the elbow closes, how much of the way to its last finger the fan does
  from: [0.18, 0.34], // rad: a beat that goes less far than the first is a shiver; from the second on it is drawn so
  floor: 0.35, // m: the ends stay this far over the floor
  rest: [0.7, 0.8, 0.3], // m: ... of one that lies: its elbow, its wrist, the fingers' ends
};
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const frac = (x) => x - Math.floor(x);
/** Where in the drake's own beat (0 highest, .5 lowest) the drawn wing is, `p` of the beat after it began. */
const place = (p) => (p < BEAT.down ? (0.5 * p) / BEAT.down : 0.5 + (0.5 * (p - BEAT.down)) / (1 - BEAT.down));

export class Wings {
  /** `skin`: the drawn body's (skin.js), `K` metres in a GLB unit. */
  constructor(part, chest, skin, K) {
    this.chest = chest;
    this.on = new Soft1(14); // how much of all this there is
    this.sides = [15, 20].map((o, k) => {
      const [blade, arm, fore, hand] = [0, 1, 2, 3].map((i) => part(`bone_${o + i}`));
      blade.up = chest;
      arm.up = blade;
      fore.up = arm;
      hand.up = fore;
      return { side: k ? -1 : 1, blade, arm, fore, hand, u: V(), l: V(), at: V(), qa: Q(), ql: Q(), qh: Q(), ends: [V(), V(), V(), V()], j: -1, lies: 0, edge: hang(skin, [`bone_${o + 3}`, `wyrmFinger_${k ? 'R' : 'L'}0`], K, [-90, 90, 15], [-90, 90, 30]).map((v) => v.i) };
    });
    this.tips = [[V(), V(), V(), V()], [V(), V(), V(), V()]]; // world, by the rig's own order: where the fingers go (glbModel.js aimFingers)
    this.root = new THREE.Matrix4();
    this._z = V();
    this._n = V();
    this._v = V();
    this._w = V();
    this._a = Q();
    this._h = Q();
    this._t = Q();
    this._f = Q();
  }

  reset() {
    this.on.live = false;
    for (const w of this.sides) w.lies = 0;
  }

  /** The retarget's own (before anything is moved). */
  read(rootInv, rootQ) {
    for (const w of this.sides) {
      w.arm.read(rootInv, rootQ);
      w.fore.read(rootInv, rootQ);
      w.hand.read(rootInv, rootQ);
      w.u.subVectors(w.fore.P, w.arm.P);
      w.l.subVectors(w.hand.P, w.fore.P);
      w.at.copy(w.hand.P);
      w.qa.copy(w.arm.Q);
      w.ql.copy(w.fore.Q);
      w.qh.copy(w.hand.Q);
    }
  }

  /** The wings on the drawn chest. `strikes`: with a wing, now. Returns the fingers' ends, or null: they are the drake's. */
  lay(dt, d, rootInv, strikes) {
    const s = d.rig.s, C = this.chest, amp = s.flapAmp, [lo, hi] = BEAT.from;
    const k = this.on.step(strikes || s.dead > 0.01 ? 0 : smooth((amp - lo) / (hi - lo)), dt), on = k > 1e-3;
    const p = frac(s.flapPhase / TAU - 0.25), now = Math.cos(TAU * p), turn = (i) => amp * k * (Math.cos(TAU * place(frac(p - BEAT.lag[i]))) - now);
    const a = on ? turn(0) : 0, h = on ? turn(1) : 0, t = on ? turn(2) : 0;
    // (closed on the way up, open again before the top)
    const up = place(p), fold = up > 0.5 ? Math.sin(Math.PI * Math.min(1, (up - 0.5) * 2.3)) ** 1.5 * k * Math.min(1, amp / 0.6) : 0;
    this._z.set(0, 0, 1).applyQuaternion(C.Q);
    this.root.copy(rootInv).invert();
    for (const w of this.sides) {
      C.carry(w.blade.b, w.blade.P);
      w.blade.Q.copy(C.Q);
      C.carry(w.arm.b, w.arm.P);
      const j = d.model.wings.findIndex((x) => x.side === w.side), ends = on ? d.rig.pt.wings[j]?.tips : null;
      if (ends) for (let i = 0; i < 4; i++) w.ends[i].copy(ends[i]).applyMatrix4(rootInv);
      let raise = 0;
      for (let n = 0; n < 3; n++) {
        this._pose(w, a + raise, h + raise, t + raise, fold);
        if (!ends) break;
        const low = this._ends(w, j, k, fold);
        if (low >= BEAT.floor) break;
        raise += (BEAT.floor - low) / Math.max(2, Math.abs(w.hand.P.x - w.arm.P.x));
      }
    }
    const limp = Math.max(s.dead, s.sleep) > 0.01;
    for (const w of this.sides) limp && !on ? this._rest(w, d, rootInv) : (w.lies = 0);
    return on || limp ? this.tips : null;
  }

  /** He lies: elbow, wrist and the fingers' ends on the floor, not in it. */
  _rest(w, d, rootInv) {
    const j = (w.j = d.model.wings.findIndex((x) => x.side === w.side)), t = d.rig.pt.wings[j]?.tips, [e, h, f] = BEAT.rest, by = this._v.copy(w.hand.P);
    this._lift(w.arm, w.fore.P, e, w.hand.P);
    this._lift(w.fore, w.hand.P, h);
    by.subVectors(w.hand.P, by);
    if (t) for (let i = 0; i < 4; i++) {
      const x = this.tips[j][i].copy(t[i]).applyMatrix4(rootInv).add(by);
      x.y = Math.max(f, x.y);
      if (i === 1) w.hand.Q.premultiply(this._t.setFromAxisAngle(this._n.subVectors(x, w.hand.P).normalize(), w.lies));
      x.applyMatrix4(this.root);
    }
  }

  /** ... and its front edge: the hand turns about the wing's length until that is (seen on the bones as they are now, done in the next frame). */
  settle(mesh, rootInv) {
    const v = this._v, n = this._n, [, , f] = BEAT.rest;
    for (const w of this.sides) {
      if (w.j < 0) continue;
      let low = f / 2, by = 0;
      n.copy(this.tips[w.j][1]).applyMatrix4(rootInv).sub(w.hand.P).normalize();
      for (const i of w.edge) {
        mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld).applyMatrix4(rootInv);
        if (v.y >= low) continue;
        low = v.y;
        v.sub(w.hand.P);
        by = n.z * v.x - n.x * v.z; // (how much higher it comes for each rad)
      }
      if (Math.abs(by) > 0.1) w.lies = Math.max(-1.8, Math.min(1.8, w.lies + Math.max(-0.1, Math.min(0.1, (f / 2 - low) / by))));
    }
  }

  /** Bone `p` turned about its joint until its end `to` is at least `y` high (`more` goes with it). */
  _lift(p, to, y, more) {
    if (to.y >= y) return;
    const a = this._n.subVectors(to, p.P), l = a.length(), up = Math.min(y - p.P.y, 0.98 * l), h = Math.hypot(a.x, a.z), k = Math.sqrt(l * l - up * up) / (h || 1), b = this._z.set(h ? a.x * k : k, up, a.z * k);
    more?.add(b).sub(a);
    to.addVectors(p.P, b);
    p.Q.premultiply(this._t.setFromUnitVectors(a.divideScalar(l), b.divideScalar(l)));
  }

  /** One wing, its arm turned `a`, its hand `h` rad about him from where the drake's is, `fold` closed. */
  _pose(w, a, h, t, fold) {
    const z = this._z, A = this._a.setFromAxisAngle(z, w.side * a), n = this._n.crossVectors(w.u, w.l);
    this._h.setFromAxisAngle(z, w.side * h);
    this._t.setFromAxisAngle(z, w.side * t);
    w.arm.Q.copy(A).multiply(w.qa);
    w.fore.P.copy(w.u).applyQuaternion(A).add(w.arm.P);
    // (closing is toward the shoulder: about the hinge the elbow has now)
    const l = n.length(), F = this._f.identity();
    if (fold > 0 && l > 1e-3) F.setFromAxisAngle(n.multiplyScalar(1 / l).applyQuaternion(A), fold * BEAT.fold[0] * DEG);
    F.multiply(A);
    w.fore.Q.copy(F).multiply(w.ql);
    w.hand.P.copy(w.l).applyQuaternion(F).add(w.fore.P);
    w.hand.Q.copy(this._h).multiply(w.qh);
  }

  /** Where its fingers' ends are then (world, this.tips[j]); returns the lowest (m over the floor). */
  _ends(w, j, k, fold) {
    const v = this._v, last = this._w.subVectors(w.ends[3], w.at), l3 = last.length() || 1, c = fold * BEAT.fold[1];
    let low = w.hand.P.y;
    last.multiplyScalar(1 / l3);
    for (let i = 0; i < 4; i++) {
      v.subVectors(w.ends[i], w.at);
      const l = v.length() || 1;
      if (c > 0) v.multiplyScalar(1 / l).lerp(last, c).normalize().multiplyScalar(l * (1 - 0.12 * fold));
      v.applyQuaternion(this._t).add(w.hand.P);
      const x = this.tips[j][i].copy(w.ends[i]).lerp(v, Math.min(1, k * 1.5));
      low = Math.min(low, x.y);
      x.applyMatrix4(this.root);
    }
    return low;
  }

  put(K) {
    for (const w of this.sides) {
      w.blade.put(K);
      w.arm.put(K);
      w.fore.put(K);
      w.hand.put(K);
    }
  }
}
