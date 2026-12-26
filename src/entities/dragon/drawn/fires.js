import * as THREE from 'three';
import { ANATOMY as A, SCALE as S } from '../tuning.js';

// WHAT BURNS ON HIM, AND THE DUST UNDER HIM (`?anatomy=wyrm`). The fire that climbs his throat before it leaves him (dragon.js `_riseHeat`) and the flames
// that stand on him in phase 3 (ablaze.js) are laid along the hidden drake's points. Here those points get their places on the
// drawn body, so that a fire stands on the one that is seen. What catches of it stays the drake's (ablaze.js `_wood`): the fight's.
// And a paw that comes down raises its dust where and when the drawn one does (the drake's own puffs, dragon.js `onStep`, stay
// unseen; the sound and the floor's cracks are still its steps').

const V = () => new THREE.Vector3();
const PTS = 12; // the line's points at most (dragon.js HEAT_LINE_N, the sculpture's uHeatLine)
const THROAT = { belly: 0.4, low: 0.8 }; // (dragon.js HEAT_RISE: the charge starts behind the chest and under it)
const DUST = { n: [5, 3], out: 2.2, up: [0.5, 1.5], life: [0.5, 0.8], size: [0.35, 0.8], glyph: ',.`', color: [0.18, 0.17, 0.15], alpha: 0.6 }; // (the drake's)

export class Fires {
  constructor(d, body) {
    this.d = d;
    this.body = body;
    const pt = d.rig.pt, of = (this.of = new Map()), add = (p) => p && of.set(p, V());
    for (const w of pt.wings) [w.root, w.elbow, w.wrist, ...w.knuckles, ...w.tips].forEach(add);
    for (const a of pt.arms) [a.shoulder, a.elbow, a.wrist, a.toe].forEach(add);
    for (const l of pt.legs) [l.hip, l.knee, l.ankle, l.toe].forEach(add);
    [pt.chestC, pt.hips, ...d.rig.tail.p].forEach(add);
    this.chain = body.neckP.map(V); // his neck's joints from the chest to the skull (world)
    this.path = Array.from({ length: PTS }, V);
    this.long = new Float64Array(PTS);
    this.run = new Float64Array(body.tail.parts.length); // m along the tail, joint by joint
    this.share = null; // (each of the drake's tail points: its share of the way from his hips to the tip, as the sculpture's tail is laid, glbModel.js)
    this.world = new THREE.Matrix4();
    this.seed = 0x5eed;
    this._puff = { x: 0, y: 0.2, z: 0, vx: 0, vy: 0, vz: 0, life: 1, size: DUST.size[0] * S, sizeEnd: DUST.size[1] * S, glyph: DUST.glyph, color: DUST.color, alpha: DUST.alpha, alphaEnd: 0, drag: 3 };
    this._v = V();
    this._w = V();
    this._u = V();
    this._q = new THREE.Quaternion();
    this._r = new THREE.Quaternion();
  }

  /** How far from the rig's point `p` its place on the drawn body was in the last frame (world, m). */
  off(p) {
    return this.of.get(p);
  }

  /** The rig's point `p` is drawn at `x` (his root's frame, m; changed). */
  _at(p, x) {
    this.of.get(p)?.copy(x.applyMatrix4(this.world)).sub(p);
  }

  /** (never Math.random: the fight's) */
  _rnd() {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }

  /** The dust under a paw that has come down. */
  _dust(F) {
    const { d, _puff: o } = this, pool = d.fx?.alpha, v = this._v.set(0, 0, 0.45 * F.toe).applyQuaternion(F.Q).add(F.P).applyMatrix4(this.world);
    if (!pool || !Number.isFinite(v.x + v.z)) return;
    for (let n = Math.ceil(DUST.n[F.fore ? 1 : 0] * F.fell); n > 0; n--) {
      const a = this._rnd() * Math.PI * 2;
      o.x = v.x;
      o.z = v.z;
      o.vx = Math.cos(a) * DUST.out * S;
      o.vz = Math.sin(a) * DUST.out * S;
      o.vy = DUST.up[0] + this._rnd() * (DUST.up[1] - DUST.up[0]);
      o.life = DUST.life[0] + this._rnd() * (DUST.life[1] - DUST.life[0]);
      pool.spawn(o);
    }
  }

  /** After the body is laid. */
  lay(rootInv) {
    const { d, body: B, world, chain } = this;
    world.copy(rootInv).invert();
    for (let i = 0; i < chain.length; i++) chain[i].copy(B.neckP[i].P).applyMatrix4(world);
    for (const F of B.feet.feet) if (F.fell > 0) this._dust(F);
    if (d.heatLine?.n > 1) this._throat();
    if (d.ablaze?.on) this._ends(rootInv);
  }

  /** The middle of his chest, of his hips (world): the drake's, as far from it as the shoulders or the hip joints are drawn from the drake's. */
  _chest(out) {
    const { d, body: B, world } = this;
    out.copy(B.trunk.S).applyMatrix4(world).sub(this._u.set(0, A.shoulder[1], A.shoulder[2]).applyMatrix4(d.model.chest.matrixWorld));
    return out.add(d.rig.pt.chestC);
  }
  _hips(out) {
    const { d, body: B, world } = this;
    out.copy(B.trunk.H).applyMatrix4(world).sub(this._u.set(0, A.hipJoint[1], A.hipJoint[2]).applyMatrix4(d.model.hips.matrixWorld));
    return out.add(d.rig.pt.hips);
  }

  /** The charge's line along the drawn throat, as far up it as the charge has come. */
  _throat() {
    const { d, body: B, path: P, long: L, chain } = this, H = d._heat, F = d._heatFrom, line = d.heatLine;
    const chest = this._chest(this._v), hips = this._hips(this._w);
    let n = 0;
    P[n++].copy(chest).lerp(hips, THROAT.belly).setY(chest.y - THROAT.low * S);
    P[n++].copy(chest);
    for (const p of chain) if (n < PTS - 1) P[n++].copy(p);
    B.skull.carry(B.mouthB, P[n++]).applyMatrix4(this.world);
    L[0] = 0;
    for (let i = 1; i < n; i++) L[i] = L[i - 1] + P[i].distanceTo(P[i - 1]);
    const at = Math.max(0, Math.min(1, d._heatS)) * L[n - 1];
    let k = 1;
    while (k < n - 1 && L[k] < at) k++;
    const l = L[k] - L[k - 1], v = this._v.lerpVectors(P[k - 1], P[k], l > 1e-6 ? (at - L[k - 1]) / l : 0);
    if (!Number.isFinite(v.x + v.y + v.z + P[0].x + P[0].y + P[0].z)) return;
    H.set(v.x, v.y, v.z, H.w);
    F.set(P[0].x, P[0].y, P[0].z, F.w);
    for (let i = 0; i < k; i++) P[i].toArray(line.pts, 3 * i);
    v.toArray(line.pts, 3 * k);
    line.n = k + 1;
  }

  /** Where the parts that burn are: the limbs' joints and claws, the wings', the tail's. */
  _ends(rootInv) {
    const { d, body: B, _v: v, _w: w, _q: q } = this, pt = d.rig.pt;
    for (const F of B.feet.feet) {
      const l = F.leg, a = F.fore ? pt.arms[F.i % 2] : pt.legs[F.i % 2];
      if (!a) continue;
      this._at(F.fore ? a.shoulder : a.hip, v.copy(l.a.P));
      this._at(F.fore ? a.elbow : a.knee, v.copy(l.b.P));
      this._at(F.fore ? a.wrist : a.ankle, v.copy(l.c.P));
      // (its claws go with the paw)
      q.copy(l.paw.Q).multiply(this._r.copy(F.rQ).invert());
      this._at(a.toe, v.copy(a.toe).applyMatrix4(rootInv).sub(F.rP).applyQuaternion(q).add(l.paw.P));
    }
    for (const s of B.wings.sides) {
      const j = d.model.wings.findIndex((x) => x.side === s.side), p = pt.wings[j], own = B.wings.on.x > 1e-3;
      if (!p) continue;
      this._at(p.root, v.copy(s.arm.P));
      this._at(p.elbow, v.copy(s.fore.P));
      this._at(p.wrist, v.copy(s.hand.P));
      for (let i = 0; i < p.tips.length; i++) {
        const o = this.of.get(p.tips[i]);
        if (own && B.wings.tips[j][i]) o?.subVectors(B.wings.tips[j][i], p.tips[i]);
        else o?.set(0, 0, 0);
        if (p.knuckles[i]) this.of.get(p.knuckles[i])?.copy(this.of.get(p.wrist)).add(o).multiplyScalar(0.5);
      }
    }
    this.of.get(pt.chestC).copy(this._chest(v)).sub(pt.chestC);
    this.of.get(pt.hips).copy(this._hips(w)).sub(pt.hips);
    // the tail: the same share of its length along
    const T = B.tail.parts, R = this.run, m = T.length - 1, tail = d.rig.tail.p;
    if (!B.tail.ok) return;
    if (!this.share) {
      let l = 0;
      const at = tail.map((p, i) => (l += p.distanceTo(i ? tail[i - 1] : pt.hips)));
      this.share = at.map((x) => x / l);
    }
    for (let i = 1; i <= m; i++) R[i] = R[i - 1] + T[i].P.distanceTo(T[i - 1].P);
    for (let i = 0, k = 1; i < tail.length; i++) {
      const s = R[m] * this.share[i];
      while (k < m && R[k] < s) k++;
      this._at(tail[i], v.lerpVectors(T[k - 1].P, T[k].P, (s - R[k - 1]) / (R[k] - R[k - 1] || 1)));
    }
  }
}
