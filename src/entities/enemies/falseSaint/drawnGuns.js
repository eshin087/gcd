import * as THREE from 'three';
import { P } from '../../player/anim.js';
import { DIM } from '../../player/heroDims.js';
import { clamp, smoothstep } from '../../../core/math.js';
import { cannonMouth } from './forms.js';

// ANSELM'S GUNS, DRAWN (`?anatomy=poses`; ADR-boss-anatomy). Every gun of his that is not on his shoulder is built on the right
// forearm and points where that forearm does. The fight's arm was never on the line: a beam left the nozzle 50 degrees off it, a bolt
// 14, the rifle lay 40 to 70 degrees beside the spot it had marked, on its side, and what he fired did nothing to him.
//
//   before the joints, `pose`   a shot goes through all of him, the arm first, then the shoulder and the hips, and is over in a
//                               quarter of a second; he leans into a beam, his hips ahead of the way it turns; where his eye cuts,
//                               his head and shoulders go
//   after them, `late`          the forearm on the line of fire, the gun's top up, the left hand on it
//   `from`                      where a thing that is only SEEN leaves him (a beam's near end, a flash, the aiming light): the drawn
//                               muzzle. What the fight reads leaves the fight's body as before
//
// Drawn only. Model metres in his root's own space, a barrel along the forearm (elbow to wrist).

/** What a shot does: the arm back along the barrel (m), the muzzle up, the chest round and back (rad), the hips back and down (m),
 *  and how soon it is at its most (s; it is gone in seven times that). */
const KICK = {
  triptych: [0.065, 0.07, -0.08, -0.03, 0.02, 0.006, 0.034],
  aspergill: [0.08, 0.14, -0.1, -0.08, 0.03, 0.03, 0.042],
  absolution: [0.05, 0.04, -0.1, -0.06, 0.05, 0.012, 0.05],
  verdict: [0.08, 0.1, -0.12, -0.05, 0.045, 0.01, 0.05],
  revelation: [0.03, 0.03, 0, -0.08, 0.05, 0.015, 0.055],
  crucible: [0.075, 0.1, -0.12, -0.05, 0.035, 0.01, 0.045],
  diesIrae: [0.08, 0.1, -0.13, -0.06, 0.045, 0.012, 0.048],
  choir: [0, 0, 0.05, -0.035, 0.012, 0.01, 0.03],
  kyrie: [0, 0, 0.1, -0.07, 0.03, 0.035, 0.055],
};
/** The guns of the forearm, and where the left hand takes each: across it, up out of its top, along it from the elbow (m). */
const HOLD = { mg: [0, -0.045, 0.52], rifle: [0, -0.02, 0.47], heavyArm: [0, -0.06, 0.3], grenade: [0, -0.09, 0.24], flame: [0, -0.05, 0.17], shotgun: [0, -0.055, 0.17] };
const BARE = [0, -0.05, 0.17]; // (his bare arm, phase 4's palms)
export const GUNS = Object.freeze(Object.keys(HOLD));
/** What is seen to leave him, by move. */
const SEEN = {
  vigil: ['eye'], passingBell: ['eye'], prostration: ['eye'], revelation: ['palmR', 'palmL', 'core'], pentecost: ['palmR'], absolution: ['palmR'], verdict: ['palmR'],
  triptych: ['gunR'], aspergill: ['gunR'], crucible: ['gunR'], diesIrae: ['gunR'], choir: ['shoulderR', 'shoulderL', 'back'], kyrie: ['mortar'], scourge: ['handR'], scourgeReel: ['handR'],
};
const TURN = 0.5; // rad: the most a forearm is turned from where its key has it
const LEAD = 0.17; // rad: his hips ahead of the beam he turns
/** The cannon over his shoulder, lobbing: how far up it goes and how far round (out, in past his head: rad), how fast it is laid (/s). */
const MOUNT = { up: 1.2, out: 0.4, in: 0.12, rate: 11 };

const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const _a = V(), _b = V(), _c = V(), _d = V(), _e = V(), _n = V(), _t = V(), _s = V(), _n0 = V(), _n1 = V(), _q = Q(), _q2 = Q(), _qi = Q(), _roll = Q(), _inv = new THREE.Matrix4();
const _m0 = new THREE.Matrix4(), _m1 = new THREE.Matrix4();
const Z = new THREE.Vector3(0, 0, 1), DOWN = new THREE.Vector3(0, -1, 0);
const toward = (v, to, s, dt) => (to > v ? Math.min(to, v + dt / s) : Math.max(to, v - dt / s));
const ease = (x) => x * x * (3 - 2 * x);

/** q: the turn that takes direction d0 to d1 and the side n0 to n1. */
function turnTo(q, d0, d1, n0, n1) {
  _m0.makeBasis(d0, n0, _s.crossVectors(d0, n0));
  _m1.makeBasis(d1, n1, _s.crossVectors(d1, n1));
  q.setFromRotationMatrix(_m1.multiply(_m0.transpose()));
}

const arm = () => ({ S: V(), E: V(), W: V(), Qu: Q(), Qf: Q() });

export class Guns {
  /** `D`: the drawn body (duelist/drawnBody.js). */
  constructor(D) {
    this.D = D;
    this.m = [arm(), arm()];
    this.Bq = Q();
    this.Cq = Q();
    this.T = [V(), V()]; // what each arm is on: a place in the world …
    this.up = this.az = 0; // … or, for a lob, how high the barrel is held and how far to a side (rad; his own space: he is drawn leaned toward the camera)
    this.a = [new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, 1)]; // … the way there from the elbow (his own space)
    this.w = [0, 0];
    this.want = [0, 0];
    this.k = this.v = 0; // a shot going through him: how much of it, how fast that changes
    this.kick = null;
    this.n = -1;
    this.lock = false;
    this.lead = this.push = this.hold = this.holding = 0;
    this.lob = this.lobbing = this.el = this.round = 0; // the shoulder's cannon laid on an arc: how much, and which way (rad, his own space)
    this.gaze = { w: 0, yaw: 0, tilt: 0 };
    this.at = Object.fromEntries([...new Set(Object.values(SEEN).flat())].map((k) => [k, { v: V(), on: false }]));
    const own = D.body.before;
    D.body.before = (dt) => {
      own.call(D.body, dt);
      this.step(dt);
    };
  }

  /** The gun on his forearm (forms.js), the one most out. */
  _gun() {
    const forms = this.D.d.rig?.root?.userData?.fsDress?.forms, by = forms?.by;
    let g = null, p = 0.02;
    this.name = '';
    if (by) {
      for (const n of GUNS) {
        const q = (n === 'heavyArm' ? forms.arm : by[n]?.p) ?? 0;
        if (by[n]?.base && q > p) {
          g = by[n];
          p = q;
          this.name = n;
        }
      }
    }
    return g;
  }

  // ---------------------------------------------------------------- his time
  step(dt) {
    const { d, B } = this.D, act = d.mode === 'act' ? d.brain.act : null, name = act?.name ?? '', ar = d.parts?.arsenal, L = ar?.L, on = !!B.pieces?.poses;
    // a shot: the effects count them (fx.js _shot), the rifle's is its lock
    const n = d.fx?.shotN | 0, lock = !!L?.on && L.phase === 'fall', shot = (this.n >= 0 && n !== this.n) || (lock && !this.lock);
    this.n = n;
    this.lock = lock;
    if (!(dt > 0)) return;
    const f = (this.kick?.[6] ?? 0.04), x = this.k + (this.v + this.k / f) * dt, e = Math.exp(-dt / f); // (critically damped, exact)
    this.v = (this.v - ((this.v + this.k / f) * dt) / f) * e;
    this.k = x * e;
    if (shot && on && KICK[name]) {
      this.kick = KICK[name];
      this.v += Math.E / this.kick[6];
    }
    if (!(Math.abs(this.k) > 1e-4)) this.k = 0;
    // a beam: he leans into it, his hips ahead of the way it turns
    const lit = !!ar?.B?.on && ar.B.a === act && !!act, kind = lit ? ar.B.kind : '', turns = kind === 'palm' || kind === 'flame' || kind === 'core';
    this.push = toward(this.push, turns || kind === 'twin' ? 1 : 0, 0.12, dt);
    this.lead += ((turns ? ar.B.sign * LEAD : 0) - this.lead) * (1 - Math.exp(-dt * (turns ? 9 : 7)));
    this._look(act, lit, dt);
    this.want[0] = this.want[1] = 0;
    this.holding = this.lobbing = 0;
    if (on && act) {
      if (act.name !== this.of) this.up = this.az = 0;
      this.of = act.name;
      this.h = dt;
      this._line(act, ar);
    }
    // (Choir's missiles leave upward: whatever they wait in points there)
    if (on && ((act?.name === 'choir' && act.t > 0.4 * act.beats[0].impact && act.t < act.beats[0].impact + 0.3) || ar?.loaded?.())) {
      const h = d.game?.player?.position, s = Math.sin(d.yaw), c = Math.cos(d.yaw), x = (h?.x ?? 0) - d.position.x, z = (h?.z ?? 0) - d.position.z;
      this.el = 1.2;
      this.round = h ? Math.atan2(x * c - z * s, x * s + z * c) : 0;
      this.lobbing = 1;
    }
    for (let i = 0; i < 2; i++) this.w[i] = toward(this.w[i], this.want[i], this.want[i] > this.w[i] ? 0.12 : 0.2, dt);
    this.hold = toward(this.hold, this.holding, this.holding > this.hold ? 0.16 : 0.24, dt);
    this.lob = toward(this.lob, this.lobbing, this.lobbing > this.lob ? 0.34 : 0.4, dt);
  }

  /** Where his eye cuts: the place on the floor, as he faces it. */
  _look(act, lit, dt) {
    const G = this.gaze, d = this.D.d, b = act?.beats[0], F = b?._fs, B = d.parts?.arsenal?.B;
    let w = 0, x = 0, z = 0;
    if (act?.name === 'vigil' && F?.init) {
      // (his eye is at the end it starts from before it is lit)
      if (lit) w = 1, x = B.fx, z = B.fz;
      else if (act.t < b.impact) w = smoothstep(b.flash - 0.34, b.flash - 0.06, act.t), x = F.ax, z = F.az;
    }
    if (w > 0) {
      const dx = x - d.position.x, dz = z - d.position.z, s = Math.sin(d.yaw), c = Math.cos(d.yaw), k = 1 - Math.exp(-dt * 30);
      const yaw = clamp(Math.atan2(dx * c - dz * s, dx * s + dz * c), -1, 1), tilt = Math.atan2(1.45 * this.D.B.drawScale, Math.hypot(dx, dz));
      G.yaw += (yaw - G.yaw) * (G.w < 0.02 ? 1 : k);
      G.tilt += (tilt - G.tilt) * (G.w < 0.02 ? 1 : k);
    }
    G.w = w > 0 ? Math.max(w, toward(G.w, w, 0.1, dt)) : toward(G.w, 0, 0.22, dt);
  }

  /** What his arms are on now (`want`, `T`), and whether the left hand is on the gun (`holding`). */
  _line(act, ar) {
    const d = this.D.d, T = this.T[0], b = act.beats[0], last = act.beats[act.beats.length - 1], t = act.t, u = (t - b.start) / Math.max(0.05, b.impact - b.start), cock = b.def.cock ?? 0.8;
    const s = Math.sin(d.yaw), c = Math.cos(d.yaw), me = d.position, hero = d.game?.player?.position, B = ar?.B, lit = !!B?.on && B.a === act;
    switch (act.name) {
      case 'pentecost':
      case 'absolution': {
        const len = act.name === 'pentecost' ? 5.2 : 18;
        if (lit) T.set(B.ex, B.ey, B.ez);
        else T.set(me.x + s * len, Math.max(0.3, 1.4 - len * 0.05), me.z + c * len);
        this.want[0] = lit ? 1 : t < b.impact ? smoothstep(cock, 0.96, u) : 0;
        this.holding = lit || (u > cock + 0.4 * (1 - cock) && t < b.impact) ? 1 : 0;
        break;
      }
      case 'revelation': {
        if (lit && B.kind === 'twin') {
          T.set(B.ex, B.ey, B.ez);
          this.T[1].set(B.ex2, B.ey, B.ez2);
          this.want[0] = this.want[1] = 1;
        }
        break;
      }
      case 'triptych': {
        if (hero) T.set(hero.x, 1.1, hero.z);
        this.want[0] = t < last.impact + 0.08 ? smoothstep(0.42, 0.6, u) : 0;
        this.holding = u > 0.2 && t < last.impact + 0.12 ? 1 : 0;
        break;
      }
      case 'aspergill': {
        // (up along the start of its arc, as far as an elbow at the ribs lets a forearm up)
        const far = Math.max(2, hero ? Math.hypot(hero.x - me.x, hero.z - me.z) : 6), n = act.beats.find((q) => t < q.impact + 0.1)?.index ?? 2;
        this.up = Math.min(0.84, Math.atan2(14, far));
        this.az += ((n === 1 ? 1 : n === 2 ? -1 : 0) * Math.atan2(1.8, far) - this.az) * (1 - Math.exp(-this.h * 13));
        this.want[0] = t < last.impact + 0.12 ? smoothstep(0.42, 0.7, u) : 0;
        this.holding = u > 0.4 && t < last.impact + 0.14 ? 1 : 0;
        break;
      }
      case 'kyrie': {
        // (each row's arc, then the great shell's: the barrel comes down as the rows walk away from him)
        const K = ar?.K, KY = ar?.T.kyrie;
        if (!K || !hero || !(t < last.impact + 0.25)) break;
        const own = K.on && K.act === act, dx = hero.x - me.x, dz = hero.z - me.z, far = own ? K.along0 : Math.hypot(dx, dz);
        const row = t < b.impact ? 0 : own ? K.row : KY.rows, great = row >= KY.rows, along = Math.max(1.5, great ? Math.hypot(dx, dz) : far + KY.along[Math.min(row, KY.along.length - 1)] * KY.step);
        const el = Math.atan2(2.2 + 4 * KY.arc * (great ? 1.4 : 1), along), x = own && !great ? K.ux : dx, z = own && !great ? K.uz : dz, q = 1 - Math.exp(-this.h * MOUNT.rate);
        this.el += (el - this.el) * (this.lob < 0.02 ? 1 : q);
        this.round += (Math.atan2(x * c - z * s, x * s + z * c) - this.round) * (this.lob < 0.02 ? 1 : q);
        this.lobbing = u > 0.4 ? 1 : 0;
        break;
      }
      case 'verdict': {
        const L = ar?.L;
        if (L?.on && L.act === act && (L.phase === 'track' || L.phase === 'fall')) {
          T.set(L.x, 0.06, L.z);
          this.want[0] = smoothstep(0.12, 0.3, u);
          this.holding = u > 0.16 ? 1 : 0;
        }
        break;
      }
      case 'crucible':
      case 'diesIrae': {
        const at = d.parts?.terrain?.aimed;
        if (at && t < b.impact + 0.3) {
          T.set(at.x, at.y, at.z);
          this.want[0] = smoothstep(0.1, 0.3, u);
          this.holding = u > 0.16 ? 1 : 0;
        }
        break;
      }
      default:
    }
  }

  // ---------------------------------------------------------------- the pose, before the joints
  pose(p) {
    const k = this.k, K = this.kick;
    if (k > 1e-3 && K) {
      const a = this.a[0], x = -a.x * K[0] * k, y = -a.y * K[0] * k, z = -a.z * K[0] * k, cy = Math.cos(p[P.yaw]), sy = Math.sin(p[P.yaw]), cp = Math.cos(p[P.pitch]), sp = Math.sin(p[P.pitch]);
      const x1 = x * cy - z * sy, z1 = x * sy + z * cy; // (his body's own axes)
      p[P.rH] += x1;
      p[P.rH + 1] += y * cp + z1 * sp;
      p[P.rH + 2] += z1 * cp - y * sp;
      p[P.spY] += K[2] * k;
      p[P.spX] += K[3] * k;
      p[P.hdY] -= K[2] * k * 0.8;
      p[P.hdX] -= K[3] * k * 0.8;
      p[P.bodyZ] -= K[4] * k;
      p[P.bodyY] -= K[5] * k;
    }
    if (Math.abs(this.lead) > 1e-4) {
      p[P.pelvY] += this.lead;
      p[P.spY] -= this.lead;
      p[P.bodyX] += this.lead * 0.12;
    }
    if (this.push > 0) {
      const w = ease(this.push);
      p[P.bodyZ] -= 0.018 * w;
      p[P.pitch] += 0.03 * w;
      p[P.hdX] -= 0.03 * w;
    }
    const G = this.gaze;
    if (G.w > 0) {
      const w = ease(G.w), T = p[P.yaw] + p[P.pelvY] + p[P.spY];
      p[P.pelvY] += 0.12 * G.yaw * w;
      p[P.spY] += 0.26 * G.yaw * w;
      p[P.hdY] += (clamp(G.yaw - T - 0.38 * G.yaw, -1.15, 1.15) - p[P.hdY]) * w;
      p[P.hdX] += (clamp(G.tilt - p[P.pitch] - p[P.spX], -0.3, 0.6) - p[P.hdX]) * w;
    }
  }

  // ---------------------------------------------------------------- after the joints
  _read(r) {
    const { Bq, Cq } = this;
    Bq.copy(r.body.quaternion);
    Cq.copy(Bq).multiply(r.pelvis.quaternion);
    _a.copy(r.pelvis.position).applyQuaternion(Bq).add(r.body.position);
    _a.add(_b.copy(r.spine.position).applyQuaternion(Cq));
    Cq.multiply(r.spine.quaternion);
    _a.add(_b.copy(r.chest.position).applyQuaternion(Cq));
    Cq.multiply(r.chest.quaternion);
    for (let i = 0; i < 2; i++) {
      const m = this.m[i], a = i ? r.arms.L : r.arms.R;
      m.S.copy(a.upper.position).applyQuaternion(Cq).add(_a);
      m.Qu.copy(Cq).multiply(a.upper.quaternion);
      m.E.copy(a.fore.position).applyQuaternion(m.Qu).add(m.S);
      m.Qf.copy(m.Qu).multiply(a.fore.quaternion);
      m.W.set(0, -DIM.foreArm, 0).applyQuaternion(m.Qf).add(m.E);
    }
  }

  late(dt) {
    const { d, B } = this.D, r = d.rig, act = d.mode === 'act' ? d.brain.act : null;
    for (const k in this.at) this.at[k].on = false;
    if (!B.pieces?.poses) return;
    const ar = d.parts?.arsenal, wait = !!ar?.loaded?.(), C = this._cannon();
    const g = this._gun(), need = (act && SEEN[act.name]) || (wait ? SEEN.choir : null), busy = this.w[0] > 0 || this.w[1] > 0 || this.hold > 0;
    if (!g && !need && !busy && !C) return;
    _inv.copy(d.object3d.matrixWorld).invert();
    if (g || busy || C) {
      this._read(r);
      if (C) this._lay(C);
      for (let i = 0; i < 2; i++) if (this.w[i] > 0) this._aim(r, i, g, dt);
      if (g) this._topUp(g);
      if (this.hold > 0) this._brace(r, g);
      r.arms.R.fore.updateMatrixWorld(true);
      r.sword.updateMatrixWorld(true);
      r.arms.L.upper.updateMatrixWorld(true);
    }
    if (need) {
      for (const k of need) {
        const o = this.at[k];
        if ((k === 'gunR' || k === 'palmR') && g?.muzzle) o.v.setFromMatrixPosition(g.muzzle.matrixWorld);
        else if (k === 'mortar' && C) cannonMouth(C, o.v);
        else if (k === 'eye') d.eyePoint?.(o.v);
        else d.partPoint?.(k, o.v);
        if (wait && k === 'shoulderL') ar.loaded(o.v);
        o.v.applyMatrix4(_inv);
        o.on = Number.isFinite(o.v.x + o.v.y + o.v.z);
      }
    }
  }

  /** The cannon over his shoulder while it is out, or null. */
  _cannon() {
    const by = this.D.d.rig?.root?.userData?.fsDress?.forms?.by;
    return (by?.heavy?.p ?? 0) > 0.02 ? by.cannon : null;
  }

  /** It is laid about the head of its post (forms.js draws it): up the arc, round to where the shell goes, whichever way his chest leans. */
  _lay(C) {
    const w = ease(this.lob);
    if (!(w > 0)) {
      C.tilt = C.side = 0;
      return;
    }
    const up = Math.min(this.el, 1.35);
    _t.set(Math.sin(this.round) * Math.cos(up), Math.sin(up), Math.cos(this.round) * Math.cos(up)).applyQuaternion(_q.copy(this.Cq).invert());
    C.tilt = w * clamp(Math.asin(clamp(_t.y, -1, 1)), -0.1, MOUNT.up);
    C.side = w * clamp(Math.atan2(_t.x, _t.z), -MOUNT.in, MOUNT.out);
  }

  /** Forearm i turned about its elbow until its barrel is on what it is on. */
  _aim(r, i, g, dt) {
    const m = this.m[i], a = i ? r.arms.L : r.arms.R, w = ease(this.w[i]), U = i || !g ? 0 : this._over(g);
    if (this.up && !i) _t.set(Math.sin(this.az) * Math.cos(this.up), Math.sin(this.up), Math.cos(this.az) * Math.cos(this.up)).multiplyScalar(12).add(m.E);
    else _t.copy(this.T[i]).applyMatrix4(_inv); // (as he is drawn)
    _d.subVectors(_t, m.E).normalize();
    // (the bore is over the forearm: the line is its own)
    if (U) {
      _n.set(0, 1, 0).addScaledVector(_d, -_d.y);
      if (_n.lengthSq() > 1e-4) _d.copy(_t).sub(m.E).addScaledVector(_n.normalize(), -U).normalize();
    }
    const K = this.kick;
    if (!i && K && this.k > 1e-3) _d.y += K[1] * this.k; // (the muzzle climbs)
    _d.normalize();
    const A = this.a[i];
    A.lerp(_d, this.w[i] < 0.05 ? 1 : 1 - Math.exp(-dt * 28)).normalize();
    _c.copy(m.W).sub(m.E).normalize();
    const th = Math.acos(clamp(_c.dot(A), -1, 1));
    if (!(th > 1e-4)) return;
    _n.crossVectors(_c, A);
    if (_n.lengthSq() < 1e-10) return;
    _q.setFromAxisAngle(_n.normalize(), Math.min(th * w, TURN));
    m.Qf.premultiply(_q);
    a.fore.quaternion.copy(_q2.copy(m.Qu).invert()).multiply(m.Qf);
    m.W.sub(m.E).applyQuaternion(_q).add(m.E);
    // (his right hand hangs on the sword's joint, in his body's space: it goes round with the arm)
    if (!i) {
      _qi.copy(this.Bq).invert();
      _b.copy(m.E).sub(r.body.position).applyQuaternion(_qi);
      _q2.copy(_qi).multiply(_q).multiply(this.Bq);
      r.sword.position.sub(_b).applyQuaternion(_q2).add(_b);
      r.sword.quaternion.premultiply(_q2);
    }
  }

  /** How far over the forearm's own line a gun's bore is (m). */
  _over(g) {
    const m = g.muzzle.position;
    return Math.hypot(m.x, m.y) * (Math.abs(m.y) > Math.abs(m.x) ? Math.sign(m.y) : -Math.sign(m.x));
  }

  /** The gun's top up, whichever way his elbow has turned the forearm (it was built for one hold, and lay on its side in the rest). */
  _topUp(g) {
    const m = this.m[0];
    if (!this.D.byNode.has(g.base)) return; // (not one of the joints each body has its own of: the fight's would turn with it)
    g.built ??= g.base.quaternion.clone();
    const [s, z] = g.ax;
    _a.set(0, -1, 0).applyQuaternion(m.Qf); // the barrel
    _t.set(z[1] * s[2] - z[2] * s[1], z[2] * s[0] - z[0] * s[2], z[0] * s[1] - z[1] * s[0]).applyQuaternion(_q.copy(m.Qf).multiply(g.built)); // its top as built
    _n.set(0, 1, 0).addScaledVector(_a, -_a.y);
    const flat = _n.length();
    if (flat < 1e-3) return;
    _n.multiplyScalar(1 / flat);
    const th = Math.atan2(_a.dot(_c.crossVectors(_t, _n)), _t.dot(_n));
    g.base.quaternion.copy(g.built).multiply(_roll.setFromAxisAngle(Z, th * smoothstep(0.25, 0.6, flat)));
  }

  /** The left hand on the gun (or round his right forearm): palm and fingers there, the arm after them. */
  _brace(r, g) {
    const R = this.m[0], m = this.m[1], H = HOLD[this.name] ?? BARE, w = ease(this.hold), a = r.arms.L;
    _a.set(0, -1, 0).applyQuaternion(R.Qf);
    _t.set(0, 1, 0).addScaledVector(_a, -_a.y);
    if (_t.lengthSq() < 1e-4) _t.set(0, 0, 1);
    _t.normalize();
    _b.crossVectors(_t, _a); // (his left)
    _e.copy(R.E).addScaledVector(_a, H[2]).addScaledVector(_t, H[1]).addScaledVector(_b, H[0]); // where he takes it
    // (the palm is a hand's breadth on from the wrist)
    _c.subVectors(m.W, m.E).normalize();
    _d.copy(_e);
    for (let i = 0; i < 3; i++) {
      _d.copy(_e).addScaledVector(_c, -0.07);
      this._bend(m, _d);
      _c.copy(this.f);
    }
    _d.lerpVectors(m.W, _d, w);
    this._bend(m, _d);
    // the bones, each from where it lay to where it goes, the plane of the arm with it
    _a.set(0, -1, 0).applyQuaternion(m.Qu);
    _b.set(0, -1, 0).applyQuaternion(m.Qf);
    _n0.crossVectors(_a, _b);
    _n1.crossVectors(this.e, this.f);
    if (_n0.lengthSq() < 1e-6 || _n1.lengthSq() < 1e-6) return;
    _n0.normalize();
    _n1.normalize();
    turnTo(_q, _b, this.f, _n0, _n1);
    m.Qf.premultiply(_q);
    turnTo(_q, _a, this.e, _n0, _n1);
    m.Qu.premultiply(_q);
    a.upper.quaternion.copy(_q2.copy(this.Cq).invert()).multiply(m.Qu);
    a.fore.quaternion.copy(_q2.copy(m.Qu).invert()).multiply(m.Qf);
  }

  /** The two bones of arm m to a wrist at `to`, the elbow on the side it was: `e` the upper arm's way, `f` the forearm's. */
  _bend(m, to) {
    const e = (this.e ??= V()), f = (this.f ??= V()), UA = DIM.upperArm, FA = DIM.foreArm;
    _s.subVectors(to, m.S);
    const D = Math.max(1e-3, _s.length()), dd = clamp(D, 0.14, (UA + FA) * 0.992);
    _s.multiplyScalar(1 / D);
    _n.subVectors(m.E, m.S);
    _n.addScaledVector(_s, -_n.dot(_s));
    if (_n.lengthSq() < 1e-8) _n.copy(DOWN).addScaledVector(_s, _s.y);
    _n.normalize();
    const c = clamp((UA * UA + dd * dd - FA * FA) / (2 * UA * dd), -1, 1), h = Math.sqrt(1 - c * c);
    e.copy(_s).multiplyScalar(UA * c).addScaledVector(_n, UA * h);
    f.copy(_s).multiplyScalar(dd).sub(e).normalize();
    e.normalize();
  }

  // ---------------------------------------------------------------- what is seen
  /** The drawn muzzle, palm, core or eye (world, into `out`) as the last frame had it on him, or null. */
  from(name, out) {
    const o = this.at[name];
    return o?.on ? out.copy(o.v).applyMatrix4(this.D.d.object3d.matrixWorld) : null;
  }
}
