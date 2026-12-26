import * as THREE from 'three';
import { DIM } from '../../player/heroDims.js';
import { P } from '../../player/anim.js';
import { clamp, lerp, smoothstep } from '../../../core/math.js';
import { lay } from './passes.js';
import { armTo } from './kneel.js';

// SEE THE WORLD, CAUGHT (`?anatomy=poses`; the body that is drawn). The fight takes the hero nine metres up, keeps him there half a second
// and puts him through the street (flight.js _carry). His move is over by the top of it: he hung there with his arms at his sides, and
// the hero lay in the air before him. Here he has him by the collar all the way: he hauls him up at arm's length, bent over him; at the
// top he shows him the city with his open hand; he draws up, and goes down on that arm with all of him behind it.

const ANK = DIM.ankle;
const none = { roll: 0, hipX: 0, hipZ: 0, hdZ: 0, bX: 0 };
const HAUL = {
  ...none, yaw: 0.02, hip: 0.1, spY: -0.2, spZ: 0.05, hdY: 0.1, bY: -0.05, bZ: 0.27, pitch: 0.44, spX: 0.04, hdX: -0.06, flat: 0,
  rH: [-0.14, -0.46, -0.12], rP: [-0.75, 0.1, -0.65], lH: [-0.15, 0.09, 0.44], lP: [0.8, -0.45, -0.2],
  rF: [-0.1, ANK + 0.1, -0.3], lF: [0.11, ANK + 0.02, -0.44], rK: [-0.12, 0.1, 1], lK: [0.12, -0.1, 1], rFy: -0.08, lFy: 0.08,
};
/** To his own chest first: he comes up past it, and an arm leaned out over him had nowhere to go but shut. */
const GRAB = {
  ...HAUL, bY: -0.02, bZ: -0.12, pitch: 0.0, spY: -0.3, spX: -0.08, hdX: 0.2, hdY: 0.18, lH: [-0.12, -0.06, 0.4], lP: [0.8, -0.6, -0.1],
  rF: [-0.1, ANK + 0.16, 0.04], lF: [0.11, ANK + 0.02, -0.26],
};
/** There: his legs swing on under him, his chest comes up. */
const TOP = {
  ...HAUL, bZ: 0.32, bY: 0, pitch: 0.32, spX: 0.02, hdX: 0.12, hdY: 0.08, rH: [-0.2, -0.42, 0.0], lH: [-0.15, 0.0, 0.46],
  rF: [-0.1, ANK + 0.28, 0.16], lF: [0.12, ANK - 0.02, -0.06], rK: [-0.1, 0.4, 1],
};
/** All this. */
const SHOW = {
  ...TOP, spY: -0.1, spZ: -0.05, spX: -0.02, hdX: -0.12, hdY: -0.75, rH: [-0.47, 0.03, 0.2], rP: [-0.4, -0.9, -0.1], lH: [-0.17, 0.0, 0.44],
};
/** He looks at the street, and draws up for it. */
const LIFT = {
  ...TOP, bY: 0.04, bZ: 0.27, pitch: 0.34, spX: 0.06, hdX: 0.3, hdY: 0, rH: [-0.12, -0.24, -0.16], rP: [-0.6, -0.1, -0.8], lH: [-0.15, 0.06, 0.4],
  rF: [-0.1, ANK + 0.42, 0.1], lF: [0.12, ANK + 0.3, -0.16], rK: [-0.12, 0.2, 1], lK: [0.12, 0.1, 1],
};
const DROP = {
  ...HAUL, yaw: 0.1, spY: -0.28, bY: -0.02, bZ: 0.14, pitch: 1.02, spX: 0.1, hdX: -0.4, rH: [-0.1, -0.3, -0.18], rP: [-0.6, 0, -0.8], lH: [-0.12, 0.3, 0.42], lP: [0.8, -0.2, -0.5],
  rF: [-0.1, ANK + 0.5, -0.52], lF: [0.11, ANK + 0.42, -0.62], rK: [-0.12, -0.3, 1], lK: [0.12, -0.4, 1],
};
/** Through it: the arm stays down there, his legs come on under him. */
const DOWN = {
  ...HAUL, yaw: 0.06, spY: -0.24, bY: -0.2, bZ: 0.1, pitch: 0.95, spX: 0.2, hdX: -0.2, rH: [-0.36, -0.12, -0.2], rP: [-0.5, 0.3, -0.8], lH: [-0.1, -0.02, 0.53], lP: [0.8, 0, -0.6],
  rF: [-0.13, ANK + 0.2, -0.3], lF: [0.14, ANK + 0.1, 0.16], rK: [-0.16, 0, 1], lK: [0.2, 0.1, 1], flat: 0.4,
};
/** … (his legs are still up behind him as it lands) */
const LAND = { ...DOWN, rF: [-0.11, ANK + 0.4, -0.46], lF: [0.12, ANK + 0.34, -0.42], rK: DROP.rK, lK: DROP.lK, flat: 0 };
/** Up from it over the foot in front, his eyes on what he left there. */
const RISE = { ...DOWN, yaw: 0.1, bY: -0.13, bZ: 0.16, pitch: 0.34, spX: 0.16, hdX: 0.1, rH: [-0.16, -0.42, -0.1], rP: [-0.7, 0.1, -0.7], lH: [0.02, -0.4, 0.24], lP: [0.8, -0.1, -0.6] };
/** s from when he has him (tuning.js grab: up 0.6, there 0.5, down 0.3). */
const KEYS = [[0, GRAB], [0.12, GRAB], [0.3, HAUL], [0.44, HAUL], [0.6, TOP], [0.74, SHOW], [0.93, SHOW], [1.07, LIFT], [1.18, DROP], [1.38, DROP], [1.43, LAND], [1.54, DOWN], [1.84, RISE]];
/** m he is drawn under where the fight has him (s, m): it keeps the hero lower than an arm reaches. */
const LOW = [[0, 0], [0.12, 0], [0.3, 0.12], [0.44, 0.18], [0.64, 0.45], [1.0, 0.46], [1.16, 0.26], [1.38, 0.17]];
const IN = 0.09, OUT = 0.34, GO = 0.24, FEET = [1.44, 1.56]; // s: the pose comes over his move's; and goes; … into his next move; his legs before the rest (he lands on them)
const LEGS = [P.rF, P.rF + 1, P.rF + 2, P.lF, P.lF + 1, P.lF + 2, P.rK, P.rK + 1, P.rK + 2, P.lK, P.lK + 1, P.lK + 2, P.footFlat, P.rFy, P.lFy], _own = new Float64Array(LEGS.length);
const NEAR = [0.2, 0.32], AWAY = 0.16; // m; s
const FIST = 0.055; // m from his wrist to the middle of his fist
const _p = new THREE.Vector3(), _s = new THREE.Vector3(), _v = new THREE.Vector3(), _m = new THREE.Matrix4();

export class Carry {
  /** `D`: his DrawnBody. */
  constructor(D) {
    this.D = D;
    this.at = new THREE.Vector3(); // where his fist was on the hero's collar
    this.reset();
  }

  reset() {
    this.t = this.k = this.s = 0; // s: since he has him; how much of him is in it; s since he put him through the street
    this.off = 9; // s since he let go of him
    this.has = this.up = false; // he has him; he came down with him and is not on the street himself yet
  }

  /** Before his pose. */
  step(dt) {
    const d = this.D.d, C = d.flight?.carry, has = !!C?.on && !C.hit;
    if (has) this.t = C.t;
    else if (this.has && !C?.hit) this.t = 9; // (he lost him)
    else if (this.has || this.k > 0) this.t += dt;
    if (this.up) this.s += dt;
    this.off = has ? 0 : this.off + dt;
    this.has = has;
    const next = !has && d.mode !== 'foot', to = has || (!next && this.t < KEYS[KEYS.length - 1][0]) ? 1 : 0;
    // (a next move of his that begins before he is down has its own blow to be in time for)
    const b = next ? d.brain.act?.beats?.[0] : null, go = b ? clamp(b.impact - d.brain.act.t - 0.04, 0.08, GO) : GO;
    this.k = clamp(this.k + (to && (has || this.k > 0) ? dt / IN : -dt / (next || this.t > 5 ? go : OUT)), 0, 1);
  }

  /** His right hand is open over the city. */
  get shows() {
    return this.has && this.t > 0.64 && this.t < 1.0;
  }

  /** Laid over the pose of his move or his hover. */
  pose(p) {
    if (!(this.k > 0)) return;
    let i = 0;
    while (i < KEYS.length - 2 && KEYS[i + 1][0] <= this.t) i++;
    const [t0, a] = KEYS[i], [t1, b] = KEYS[i + 1], u = clamp((this.t - t0) / (t1 - t0), 0, 1);
    const own = smoothstep(FEET[0], FEET[1], this.t);
    if (own > 0) for (let n = 0; n < LEGS.length; n++) _own[n] = p[LEGS[n]];
    lay(p, a, b, i === 7 || i === 9 ? u * u : u * u * (3 - 2 * u), this.k * this.k * (3 - 2 * this.k));
    if (own > 0) for (let n = 0; n < LEGS.length; n++) p[LEGS[n]] += (_own[n] - p[LEGS[n]]) * own;
  }

  /** How high he is drawn (`y`: by the fight; read before `step`). It has him back up where he drew himself up for it for a fifth of a
   *  second after the slam (touch.js: a landing begun up there). He stays down, and comes the rest of the way onto his feet. */
  high(y) {
    if (this.has && this.D.d.flight?.carry?.hit) (this.up = true), (this.s = 0);
    if (this.has && !this.up) {
      let i = 0;
      while (i < LOW.length - 2 && LOW[i + 1][0] <= this.t) i++;
      const [t0, a] = LOW[i], [t1, b] = LOW[i + 1];
      return y - lerp(a, b, smoothstep(t0, t1, this.t));
    }
    if (!this.up) return y;
    if (this.s > 0.6 || (this.s > 0.1 && y < 0.02)) this.up = false;
    return Math.min(y, (0.5 - LOW[LOW.length - 1][1]) * (1 - smoothstep(0.03, 0.17, this.s)));
  }

  /** On the finished pose: his fist on the hero's collar, and from there into his pose (it was 29 cm off in the frame he let go). */
  hold() {
    const d = this.D.d, h = d.game?.player, r = this.D.B.rig, c = h?.rig?.chest;
    if (!this.has) {
      if (!(this.off < AWAY)) return;
      _v.set(0, -DIM.foreArm, 0).applyMatrix4(r.arms.L.fore.matrixWorld);
      if (Number.isFinite(_v.x + _v.y + _v.z + this.at.x + this.at.y + this.at.z)) armTo(r, 1, _v.lerp(this.at, 1 - smoothstep(0, AWAY, this.off)));
      return;
    }
    if (!c || !h.position) return void (this.off = 9);
    // (his chest as he was posed last, at where he is now, as he is drawn: his size, and he leans from the camera round his own root,
    // which is over this one's)
    const R = h.rig.root, L = h.lean, k = L?.k ?? 0;
    _p.set(0, 0.17, 0.11).applyMatrix4(c.matrixWorld).applyMatrix4(_m.copy(R.matrixWorld).invert()).applyQuaternion(R.quaternion).multiplyScalar(h.drawScale ?? 1);
    _p.set(_p.x + k * (L?.dx ?? 0) * _p.y, _p.y, _p.z + k * (L?.dz ?? 0) * _p.y).add(h.position);
    _s.setFromMatrixPosition(r.arms.L.upper.matrixWorld);
    const w = smoothstep(0, 0.12, this.t) * smoothstep(NEAR[0], NEAR[1], _s.distanceTo(_p) / r.root.scale.y); // (nearer than that he only has him there)
    _p.addScaledVector(_v.subVectors(_p, _s).normalize(), -FIST * r.root.scale.y);
    _v.set(0, -DIM.foreArm, 0).applyMatrix4(r.arms.L.fore.matrixWorld);
    this.at.copy(_p.sub(_v).multiplyScalar(w).add(_v));
    if (Number.isFinite(_p.x + _p.y + _p.z)) armTo(r, 1, _p);
  }
}

export const carried = (p, A) => A.host?.drawnCarry?.pose(p);
