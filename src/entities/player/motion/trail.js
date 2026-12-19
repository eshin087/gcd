import { Lightning } from './lightning.js';
// Capture the presented edge in world coordinates, before the rig is
// handed back to combat. Nothing in this module advances the game or its RNG.
import { Vector3 } from 'three';
import { DIM } from '../model.js';
import { gi } from '../../../render/glyphs.js';
const v = () => new Vector3();
const strokes = gi('|');
// Priming stores past blade stations only. No visible emission outside the committed active window.
// Calibrated on Quick's final post-grip cut. Units are simulation ticks from the end of windup.
//                     form,           prime, snap, last moving tick, local distance budget
const cuts = {
  L: ['downward diagonal', -2.0, 1.22, 5.8, 2.92],
  LL: ['flat reversal', -2.7, 0.55, 5.55, 2.85],
  LLL: ['descending sweep', -2.0, 1.32, 6.1, 2.98],
  LLLL: ['turning diagonal', -2.1, 1.2, 5.25, 2.7],
  LLLLL: ['diagonal finish', -2.1, 1.15, 5.75, 2.75],
  H: ['thrust', -3.2, 1.65, 6.9, 2.45],
  HH: ['rising sweep', -2.9, 2.4, 7.55, 3.55],
  C: ['thrust', 1, 3.0, 9.7, 3.05],
  CC: ['rising sweep', 1.1, 4.9, 9.65, 3.4],
  RL: ['rising crosscut', -1.3, 3.0, 7.65, 3.3],
  RH: ['descending cut', -3.25, 0, 4.55, 2.7],
  Roll: ['rising exit', -3.2, 0.88, 4.4, 1.94],
};
const point = () => ({ tip: v(), base: v(), t: 0, d: 0, speed: 0, accel: 0 });
const eps = 0.0001;
export class BladeTrail {
  constructor(p) {
    this.poolFX = p.game.fx?.add;
    this.tags = new Map();
    this.air = this.poolFX ? new Lightning(this.poolFX) : null;
    this.ring = Array.from({ length: 24 }, point);
    this.head = v();
    this.base = v();
    this.start = v();
    this.line = v();
    this.u = v();
    this.lane = v();
    this.stat = {};
    this.mask = new Float32Array((this.poolFX?.max || 1) * 2);
    this.strikes = new Uint32Array(Object.keys(cuts).length);
    this.reset();
  }
  forget() {
    this.count = 0;
    this.atk = null;
    this.last = -1;
    this.token = '';
    this.aligned = false;
    this.travel = -Infinity;
    this.active = false;
  }
  reset() {
    this.forget();
    this.activeUntil = -1;
  }

  // Only hide the hero's legacy slash cells during presentation. The pool may
  // compact between spawns, so check the seed and stationary origin together.
  emitted(p, pool, i) {
    if (!Number.isInteger(i) || i < 0 || pool !== this.poolFX || !['attack', 'heavy', 'idle', 'charge'].includes(p.state)) return;
    const k = 26 * i,
      d = pool.data;
    this.tags.set(d[k + 24], [d[k], d[k + 1], d[k + 2], p.game.time + d[k + 7] + 0.28]);
    if (this.tags.size > 1600) for (const [id, x] of this.tags) if (x[3] < p.game.time) this.tags.delete(id);
  }
  sample(p, motion) {
    const a = p.atk,
      t = p.anim.time,
      token = motion?.take,
      cut = cuts[token];
    const valid =
      cut &&
      a &&
      !a.pending &&
      motion.status === 'strike' &&
      (p.state === 'attack' || p.state === 'heavy') &&
      p.alive &&
      p.rig.loadout?.weapon &&
      p.object3d.visible !== false;
    if (!valid) {
      this.forget();
      return;
    }
    const f = (a.t - a.def.windup) * 60;
    if (this.atk !== a || token !== this.token || t < this.last || t - this.last > 0.105 || f < this.travel - eps) {
      this.forget();
      this.atk = a;
      this.token = token;
      this.cut = cut;
      this.poke = cut[0] === 'thrust';
      this.charged = token[0] === 'C';
      const index = Object.keys(cuts).indexOf(token);
      this.noise = index * 317;
      // Per-token, pose-local variation. Only advance for a new commitment.
      // One draw shared by camera repaints, hit pause and every comparison style.
      this.flashKey = Math.imul(this.strikes[index]++, 0x9e3779b1) >>> 0;
      this.limit = Math.min(cut[3], a.def.active * 60);
    }
    if (t === this.last && Math.abs(f - this.travel) < eps) return;
    this.last = t;
    this.travel = f;
    this.activeUntil = p.game.time + 1.83;
    this.active = f >= -eps && f <= this.limit + eps;
    if (f < cut[1] - eps || f > this.limit + eps) return;
    const mat = (p.rig.blade ?? p.rig.sword).matrixWorld;
    this.head.set(0, 0, DIM.drawnTip).applyMatrix4(mat);
    this.base.set(0, 0, DIM.bladeBase).applyMatrix4(mat);
    if (!Number.isFinite(this.head.lengthSq() + this.base.lengthSq())) {
      this.forget();
      return;
    }
    const old = this.ring[0],
      dist = old.tip.distanceTo(this.head);
    if (this.count) {
      if (dist < 0.006 || f <= old.t + eps) return;
      if (dist > Math.max(2.4, 1.94 * (f - old.t)) || old.base.distanceTo(this.base) > 2.6) {
        this.forget();
        return;
      }
    }
    const h = this.ring.pop();
    this.ring.unshift(h);
    this.count = Math.min(this.count + 1, this.ring.length);
    h.t = f;
    h.tip.copy(this.head);
    h.base.copy(this.base);
    h.d = this.count > 1 ? old.d + dist : 0;
    h.speed = this.count > 1 ? dist / (f - old.t) : 0;
    h.accel = this.count > 2 ? (h.speed - old.speed) / (f - old.t) : 0;
    if (!this.active || this.count < 2) return;
    // Lock a SINGLE measured direction for the entire committed thrust. Never interpolate
    // angles, add curve control points or extend the ray beyond the furthest reached point.
    if (this.poke && !this.aligned && f >= (this.charged ? 2.92 : -eps)) {
      const tail = this.ring[this.count - 1];
      this.start.copy(tail.tip);
      this.line.subVectors(h.tip, this.start);
      this.u.subVectors(h.tip, h.base).normalize();
      if (this.line.length() > 0.61 && this.line.normalize().dot(this.u) > 0.63) {
        // Use a fixed forward basis from the seated weapon and the observed advance.
        // The lateral lift into alignment must not steer the wake off the thrust line.
        const chord = this.charged ? 0.8 : 0.32;
        this.line
          .multiplyScalar(chord)
          .addScaledVector(this.u, 1 - chord)
          .normalize();
        // Place the line through the seated tip. The initial reach can still be rising
        // from guard. It sets the rear extent but cannot displace the printed line.
        const span = this.u.subVectors(h.tip, tail.tip).dot(this.line);
        this.start.copy(h.tip).addScaledVector(this.line, -span);
        this.aligned = true;
      }
    }
    if (this.poke) {
      if (!this.aligned) return;
      h.d = this.u.subVectors(h.tip, this.start).dot(this.line);
      if (h.d < 0.62 || this.u.subVectors(h.tip, old.tip).dot(this.line) < 0.016) {
        this.active = false;
        return;
      }
    }
  }
  paint(p) {
    this.restore();
    if (!this.air) return;
    const pool = this.poolFX,
      tags = this.tags,
      s = this.stat,
      count = pool.geometry.instanceCount;
    s.bands = s.surface = s.marks = s.energy = s.forks = 0;
    s.gap = 99;
    s.token = this.token;
    const valid = this.active && this.count > 1 && (!this.poke || this.aligned),
      hot = this.activeUntil >= p.game.time;
    if (!hot && !valid) return s;
    this.pool = pool;
    this.initial = count;

    this.used = 0;
    const d = pool.data,
      C = pool.iColor.array,
      save = this.mask;
    if (hot && tags.size)
      for (let i = 0; i < count; i++) {
        const k = i * 26;
        if (d[k + 18] !== strokes || d[k + 25] <= 0) continue;
        const row = tags.get(d[k + 24]);
        if (!row || d[k] !== row[0] || d[k + 1] !== row[1] || d[k + 2] !== row[2]) continue;
        const o = 4 * i + 3;
        save[this.used++] = o;
        save[this.used++] = C[o];
        C[o] = 0;
      }
    s.hidden = this.used / 2;

    if (valid) {
      this.lane.subVectors(this.head, this.base);
      this.air.draw(this, p, s);
    }
    s.marks = s.bands;
    if (this.used) this.upload(count);
    return s;
  }
  upload(n) {
    const b = this.pool;
    b._uploadRange(b.iColor, b._rColor, n);
  }
  restore() {
    this.air?.hide();
    const b = this.pool;
    if (!b) return;
    for (let i = 0; i < this.used; i += 2) b.iColor.array[this.mask[i]] = this.mask[i + 1];
    if (this.used) this.upload(this.initial);
    this.pool = null;
  }
}
