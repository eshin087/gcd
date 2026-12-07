import * as THREE from 'three';
import { TRIPO_BONES, TRIPO_PARTS, TRIPO_CLIPS, TRIPO_HEIGHT, TRIPO_FEET, TRIPO_FPS } from './tripoParts.js';
import { sampleKeys } from './fold.js';
import { lookOf } from '../duelist/lookSwitch.js';

// THE TRIPO ROBOT (`?haulerBody=tripo`, ADR-hauler-tripo; the owner, 2026-12-05: use the new model's rigging and
// animation, make the existing moveset look good on it, and turn its boxing and kick clips into new attacks).
// A Tripo AI robot (docs/art/tripo/transformerbase.glb, untracked; scripts/blender/tripo_hauler.py cuts it into
// tripoParts.js) drawn as the ROBOT FORM only. The block rig (the sheet armour, the owner's pick B) still runs every
// frame, hidden: it folds into the truck and the other forms exactly as today, and while it stands as the robot its
// joints are RETARGETED onto the Tripo skeleton (each block joint's turn from its rest, in the body's frame, applied to
// the matching Tripo bone over a stand pose aligned to the block's rest), so every move keyed on the block (the
// haymaker, the combo, the stomp, the cannon, the launch, the waking, the recoil, the break, the death) plays on the new
// body. Over that, two layers of the model's own clips: its walk / run while it walks (paced by its speed), and an
// attack clip (moves.js ACTS with `clip`: the boxing and kick moves) time-warped to hold the cocked pose before the snap
// (COMBAT.md's floors). The Tripo body shows in the robot form and the first / last moments of a fold; the swap to and
// from the block body is hidden in the fold's own crouch and a burst of sparks and steam (boss.js `_swap`).
//
// Surface (hauler.js owns one when the switch is on):
//   new TripoBody(hauler, add)   built under hauler.body; `add(parent, geo, mat)` as the block body's
//   update(dt)                   after the block rig is posed and its matrices are up to date: pose the Tripo rig
//   shown                        whether it is the drawn body now (hauler.js sets it, and hides the block's)
//   points(P)                    the fists, feet, head and chest from the Tripo bones (overrides the block's)
//   hurtPoints(out)              the hurt spheres on the Tripo body
//   onStep(side, x, z)           optional: a foot of the walk / run came down

// `?tripoFix=0`: the swap's width ease off (the film's before; default on). `?axeUp=a`: the axe kick's pelvis turned back
// upright (the owner kept the clip's tipping kick, 2026-12-06: "do the before tips over"; default 0)
export const TRIPO_FIX = lookOf('tripoFix', 'a', 'a') !== '0';
export const AXE_UP = lookOf('axeUp', '0', '0') === 'a';

/**
 * The robot in finer letters (the owner, 2026-12-06: the truck and the other forms "look very detailed and clear and
 * thats the feel i want on the boss itself too"; at the game camera his limbs were 3-4 creature letters wide, so they
 * printed as edges, while the truck's panels are 6-10 wide). That many steps down the zoom ladder's fonts (the same
 * letters, smaller: 1080p's 6x9 cells -> 5x8 -> 4x6) on the robot alone while it is shown (pipeline setFineArt, the set
 * root's `userData.artFine`; ADR-hauler-fine). Default 2 (the owner's pick, two sizes smaller); `?haulerFine=0` the
 * letters before, `1` one size smaller. Bends the one letter size of the house style for him (STYLE.md).
 */
export const TRIPO_FINE = Math.max(0, Math.min(3, Math.round(Number(lookOf('haulerFine', '2', '2'))) || 0));

export const TRIPO_TUNE = {
  height: 3.35, // m: the robot's height to its horns at `baseScale` (today's block robot stands ~3.3 m); the root's robot stretch is undone on it
  baseScale: 0.43, // the Hauler's scale `height` is measured at (tuning.js TUNING.scale before ?haulerSize): it grows with the scale
  align: 1, // how far the stand pose is turned onto the block rig's rest (0 = the model's own A-pose)
  fade: 0.14, // s: an attack clip fades in and out
  locoFade: 0.2, // s: the walk / run clip fades in and out
  // the fold: how much of a robot -> form fold still shows the Tripo body, and from how far into a form -> robot fold
  swapOut: 0.07,
  swapIn: 0.88,
  swapEase: 0.25, // s: at a swap the body coming in eases from the other's shoulder width to its own
  stepY: 0.035, // m (file): a foot of the walk below this over the floor is down
};

// which block joint drives each Tripo bone: [joint] or [joint a, joint b, share of b]
const MAP = {
  Hips: ['hips'], Spine: ['hips', 'waist', 1 / 3], Spine1: ['hips', 'waist', 2 / 3], Spine2: ['waist'],
  Neck: ['neck'], Head: ['head'],
};
for (const [S, s] of [['Left', 'L'], ['Right', 'R']]) {
  Object.assign(MAP, {
    [S + 'Shoulder']: ['waist'], [S + 'Arm']: ['sh' + s], [S + 'ForeArm']: ['el' + s], [S + 'Hand']: ['fist' + s],
    [S + 'UpLeg']: ['hip' + s], [S + 'Leg']: ['kn' + s], [S + 'Foot']: ['an' + s], [S + 'ToeBase']: ['an' + s],
  });
}
// the limb bones whose stand pose is turned onto the block's rest: [Tripo child bone, block joint, block child joint]
const ALIGN = {};
for (const [S, s] of [['Left', 'L'], ['Right', 'R']]) {
  ALIGN[S + 'Arm'] = [S + 'ForeArm', 'sh' + s, 'el' + s];
  ALIGN[S + 'ForeArm'] = [S + 'Hand', 'el' + s, 'fist' + s];
  ALIGN[S + 'UpLeg'] = [S + 'Leg', 'hip' + s, 'kn' + s];
  ALIGN[S + 'Leg'] = [S + 'Foot', 'kn' + s, 'an' + s];
}
const BLOCK = [...new Set(Object.values(MAP).flatMap((m) => m.filter((x) => typeof x === 'string')))];
const SPINE_LEAN = { Spine: 0.3, Spine1: 0.35, Spine2: 0.35 }; // an attack's lean shared down the spine
// the hurt spheres on the Tripo body: [bone, toward bone (its middle; null: at the bone), lift (file m), r (file m), part, mult]
const HURT = [
  ['Spine2', null, 0.03, 0.125, 'body', 1],
  ['Spine', null, 0.0, 0.1, 'body', 1],
  ['Hips', null, -0.01, 0.1, 'body', 1],
  ['Head', null, 0.045, 0.07, 'head', 1.25],
  ['LeftUpLeg', 'LeftLeg', 0, 0.075, 'leg', 0.9],
  ['RightUpLeg', 'RightLeg', 0, 0.075, 'leg', 0.9],
  ['LeftLeg', 'LeftFoot', 0, 0.065, 'leg', 0.9],
  ['RightLeg', 'RightFoot', 0, 0.065, 'leg', 0.9],
  ['LeftForeArm', 'LeftHand', 0, 0.055, 'arm', 0.9],
  ['RightForeArm', 'RightHand', 0, 0.055, 'arm', 0.9],
  ['LeftShoulder', null, 0.02, 0.07, 'body', 1],
  ['RightShoulder', null, 0.02, 0.07, 'body', 1],
];
const fin = (v, d = 0) => (Number.isFinite(v) ? v : d);
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3();
const _X = new THREE.Vector3(1, 0, 0), _Y = new THREE.Vector3(0, 1, 0), _v3 = new THREE.Vector3(), _q3 = new THREE.Quaternion();

function bytes(s) {
  const b = atob(s), a = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
  return a;
}

/** A part's geometry (tripoParts.js encoding), non-indexed for the block body's `finish`. */
function partGeometry(P) {
  const p = new Int16Array(bytes(P.p).buffer), idx = new Uint16Array(bytes(P.i).buffer);
  const pos = new Float32Array(p.length);
  for (let i = 0; i < p.length; i++) pos[i] = p[i] / 16384;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}

const CLIP_CACHE = {};
/** A clip decoded: { n, dur, loop, speed, q: Float32Array (frame x bone x 4), hip: Float32Array (frame x 3) }. */
export function tripoClip(name) {
  if (CLIP_CACHE[name]) return CLIP_CACHE[name];
  const C = TRIPO_CLIPS[name];
  if (!C) return null;
  const qi = new Int16Array(bytes(C.q).buffer), hi = new Int16Array(bytes(C.hip).buffer);
  const q = new Float32Array(qi.length), hip = new Float32Array(hi.length);
  for (let i = 0; i < qi.length; i++) q[i] = qi[i] / 32767;
  for (let i = 0; i < hi.length; i++) hip[i] = hi[i] / 16384;
  return (CLIP_CACHE[name] = { n: C.n, dur: C.n / TRIPO_FPS, loop: C.loop, speed: C.speed, q, hip });
}

/** A clip time-warped: the move's time -> the clip's (piecewise linear through `warp`'s [move s, clip s] keys). */
export function warpTime(warp, t) {
  if (!warp?.length) return t;
  if (t <= warp[0][0]) return warp[0][1];
  for (let i = 1; i < warp.length; i++) {
    const [a, ca] = warp[i - 1], [b, cb] = warp[i];
    if (t <= b) return ca + ((cb - ca) * (t - a)) / Math.max(1e-6, b - a);
  }
  return warp[warp.length - 1][1];
}

export class TripoBody {
  constructor(h, add) {
    this.h = h;
    this.shown = false;
    this.onStep = null;
    const NB = (this.NB = TRIPO_BONES.length);
    this.names = TRIPO_BONES.map((b) => b[0]);
    this.index = Object.fromEntries(this.names.map((n, i) => [n, i]));
    this.parentI = TRIPO_BONES.map((b) => (b[1] ? this.index[b[1]] : -1));
    this.headB = TRIPO_BONES.map((b) => new THREE.Vector3(b[2], b[3], b[4])); // the bind heads (file m)
    // the rig: under the body (its heading, the stretch), scaled from file metres to the robot's height in model units
    const root = (this.root = new THREE.Group());
    root.name = 'hauler:tripo';
    this.K = TRIPO_TUNE.height / TRIPO_TUNE.baseScale / TRIPO_HEIGHT;
    root.scale.setScalar(this.K);
    h.body.add(root);
    this.bones = [];
    this.meshes = []; // the letter parts (the plain view hides them: tripoPlain.js)
    for (let i = 0; i < NB; i++) {
      const g = new THREE.Group();
      g.name = `tripo:${this.names[i]}`;
      const pi = this.parentI[i];
      g.position.copy(this.headB[i]);
      if (pi >= 0) g.position.sub(this.headB[pi]);
      (pi >= 0 ? this.bones[pi] : root).add(g);
      this.bones.push(g);
    }
    this.restPos = this.bones.map((b) => b.position.clone());
    for (const P of Object.values(TRIPO_PARTS)) {
      const b = this.bones[this.index[P.bone]];
      if (b) this.meshes.push(add(b, partGeometry(P), P.mat));
    }
    // the layers' working quaternions (local, per bone)
    const Q = () => this.names.map(() => new THREE.Quaternion());
    this.qStand = Q(); // the stand pose (world = body frame)
    this.qBase = Q(); // the retargeted block pose (local)
    this.qLoco = Q();
    this.qAct = Q();
    this.qTmp = Q();
    this.tw = Q(); // world (body frame) turns while retargeting
    this.Wr = {}; // the block joints' rest turns (body frame)
    this.Wn = {}; // ... now
    for (const n of BLOCK) (this.Wr[n] = new THREE.Quaternion()), (this.Wn[n] = new THREE.Quaternion());
    this.hipBase = new THREE.Vector3();
    this.hipLoco = new THREE.Vector3();
    this.hipAct = new THREE.Vector3();
    this.hipRest = new THREE.Vector3(); // the block's hips at rest (model units)
    this.wLoco = 0;
    this.wAct = 0;
    this.u = 0; // the walk / run cycle's phase
    this.actDef = null;
    this.actLean = 0;
    this.actYaw = 0;
    this._yaw = 0;
    this._footDown = [true, true];
    this.walkC = tripoClip('walk');
    this.runC = tripoClip('run');
    this._hurtAt = HURT.map(([b, to, lift]) => {
      const i = this.index[b];
      const off = new THREE.Vector3(0, lift, 0);
      if (to) off.add(_v.subVectors(this.headB[this.index[to]], this.headB[i]).multiplyScalar(0.5));
      return { i, off };
    });
    // the fists' middles, the balls of the feet, the heels (bone frames, file m)
    const sx = (s) => (s ? -1 : 1);
    this._fist = [0, 1].map((s) => new THREE.Vector3(0.002 * sx(s), -0.048, 0.022));
    this._toe = [0, 1].map(() => new THREE.Vector3(0, -0.005, 0.035));
    this._heel = [0, 1].map(() => new THREE.Vector3(0, -0.055, -0.035));
    this.iHand = [this.index.LeftHand, this.index.RightHand];
    this.iToe = [this.index.LeftToeBase, this.index.RightToeBase];
    this.iFoot = [this.index.LeftFoot, this.index.RightFoot];
    this._captureRest();
  }

  /** A block joint by its name ('head' is the head's group, not a pose joint). */
  _joint(n) {
    return n === 'head' ? this.h.head : this.h.J[n];
  }

  /** The joint's turn in the body's frame (its local turns chained up to the body). */
  _bodyQ(o, out) {
    out.identity();
    const body = this.h.body;
    for (let c = o; c && c !== body; c = c.parent) out.premultiply(c.quaternion);
    return out;
  }

  /** The block rig's rest (the robot pose, nothing alive on it) and the stand pose aligned to it. */
  _captureRest() {
    const h = this.h, J = h.J, R = h.POSE.robot;
    const saved = h.MOVING.map((n) => J[n] && [J[n].position.clone(), J[n].rotation.clone(), J[n].scale.clone()]);
    for (const n of h.MOVING) {
      const o = J[n], a = R[n];
      if (!o || !a) continue;
      o.position.fromArray(a.p);
      o.rotation.set(a.r[0], a.r[1], a.r[2]);
    }
    h.root.updateMatrixWorld(true);
    for (const n of BLOCK) {
      const o = this._joint(n);
      if (o) this._bodyQ(o, this.Wr[n]);
    }
    this.hipRest.copy(J.hips.position);
    const pos = {};
    const at = (n) => (pos[n] ??= h.body.worldToLocal(this._joint(n).getWorldPosition(new THREE.Vector3())));
    // the hips' height ratio (the block's over the Tripo's): the block's crouches move the Tripo hips this much less
    this.hipK = (this.headB[this.index.Hips].y - TRIPO_FEET) * this.K / Math.max(0.1, at('hips').y - Math.min(at('anL').y, at('anR').y) + 0.4);
    // the stand: each aligned limb bone turned (as a swing) so it points as the block's limb does at rest
    for (let i = 0; i < this.NB; i++) {
      const n = this.names[i], pi = this.parentI[i];
      const S = this.qStand[i].copy(pi >= 0 ? this.qStand[pi] : _q.identity());
      const al = ALIGN[n];
      if (al && TRIPO_TUNE.align > 0) {
        const ci = this.index[al[0]];
        const dT = _v.subVectors(this.headB[ci], this.headB[i]).applyQuaternion(S).normalize();
        const dB = _v2.subVectors(at(al[2]), at(al[1])).normalize();
        _q2.setFromUnitVectors(dT, dB);
        _q.identity().slerp(_q2, TRIPO_TUNE.align);
        S.premultiply(_q);
      }
    }
    h.MOVING.forEach((n, k) => {
      const s = saved[k];
      if (s) J[n].position.copy(s[0]), J[n].rotation.copy(s[1]), J[n].scale.copy(s[2]);
    });
    h.root.updateMatrixWorld(true);
  }

  /** Sample clip C at time t (s) into local turns `out` and the hips' offset `hip`. */
  _sample(C, t, out, hip) {
    const NB = this.NB;
    let x = t * TRIPO_FPS;
    if (C.loop) x = ((x % C.n) + C.n) % C.n;
    else x = Math.max(0, Math.min(C.n - 1, x));
    const f0 = Math.floor(x), f1 = C.loop ? (f0 + 1) % C.n : Math.min(C.n - 1, f0 + 1), k = x - f0;
    const q = C.q;
    for (let b = 0; b < NB; b++) {
      const o0 = (f0 * NB + b) * 4, o1 = (f1 * NB + b) * 4;
      _q.set(q[o0], q[o0 + 1], q[o0 + 2], q[o0 + 3]);
      _q2.set(q[o1], q[o1 + 1], q[o1 + 2], q[o1 + 3]);
      out[b].slerpQuaternions(_q, _q2, k).normalize();
    }
    const H = C.hip;
    hip.set(H[f0 * 3] + (H[f1 * 3] - H[f0 * 3]) * k, H[f0 * 3 + 1] + (H[f1 * 3 + 1] - H[f0 * 3 + 1]) * k, H[f0 * 3 + 2] + (H[f1 * 3 + 2] - H[f0 * 3 + 2]) * k);
  }

  update(dt) {
    // (a sculpted body does not stretch: undo the root's robot-form height stretch)
    this.root.scale.y = this.K / Math.max(0.5, this.h.root.scale.y || 1);
    const h = this.h, NB = this.NB;
    dt = Math.max(0, Math.min(0.1, fin(dt)));
    // 1. the block's pose, retargeted
    for (const n of BLOCK) {
      const o = this._joint(n);
      if (!o) continue;
      this._bodyQ(o, this.Wn[n]).multiply(_q.copy(this.Wr[n]).invert()); // D = W . Wr^-1
    }
    for (let i = 0; i < NB; i++) {
      const m = MAP[this.names[i]], tw = this.tw[i];
      if (m) {
        if (m.length === 3) tw.slerpQuaternions(this.Wn[m[0]], this.Wn[m[1]], m[2]);
        else tw.copy(this.Wn[m[0]]);
        tw.multiply(this.qStand[i]);
      } else {
        // (a bone without a block joint keeps its stand under its parent)
        const pi = this.parentI[i];
        tw.copy(pi >= 0 ? this.tw[pi] : _q.identity()).multiply(_q2.copy(pi >= 0 ? this.qStand[pi] : _q.identity()).invert()).multiply(this.qStand[i]);
      }
      const pi = this.parentI[i];
      this.qBase[i].copy(pi >= 0 ? _q.copy(this.tw[pi]).invert().multiply(tw) : tw);
    }
    // (the block's hips' move from rest, in the Tripo rig's units, scaled to its legs)
    this.hipBase.subVectors(h.J.hips.position, this.hipRest).multiplyScalar(this.hipK / this.K);
    // 2. the walk / run while it walks (not under an attack clip or skating)
    const act = h.act?.def?.clip ? h.act : null;
    const wv = h.mode === 'robot' && !act ? Math.hypot(fin(h.walk), fin(h.side)) : 0;
    const want = Math.min(1, h._walkA ?? 0) * (1 - Math.min(1, fin(h.skate)));
    this.wLoco += ((wv > 0.2 ? want : 0) - this.wLoco) * Math.min(1, dt / TRIPO_TUNE.locoFade);
    if (this.wLoco > 0.002 && this.walkC && this.runC) {
      const W = this.walkC, Rn = this.runC, Kw = this.K * h.scale;
      const vW = W.speed * Kw, vR = Rn.speed * Kw;
      const k = (this.runK = Math.max(0, Math.min(1, (wv - vW) / Math.max(0.1, vR - vW))));
      const stride = (1 - k) * vW * W.dur + k * vR * Rn.dur; // m a cycle (game)
      if (wv > 0.05 && stride > 0.05) this.u = (this.u + ((fin(h.walk) < -0.1 ? -1 : 1) * dt * wv) / stride + 1) % 1;
      this._sample(W, this.u * W.dur, this.qLoco, this.hipLoco);
      this._sample(Rn, this.u * Rn.dur, this.qTmp, _v);
      for (let i = 0; i < NB; i++) this.qLoco[i].slerp(this.qTmp[i], k);
      this.hipLoco.lerp(_v, k);
    }
    // 3. an attack clip (time-warped; its lean down the spine and its turn of the whole body)
    if (act) {
      if (this.actDef !== act.def) (this.actDef = act.def), (this.wAct = Math.min(this.wAct, 0.999));
      const d = act.def, C = tripoClip(d.clip);
      if (C) {
        this._sample(C, warpTime(d.warp, act.t), this.qAct, this.hipAct);
        this.actLean = d.lean ? sampleKeys(d.lean, act.t) : 0;
        this.actYaw = d.yaw ? sampleKeys(d.yaw, act.t) : 0;
      }
      const left = (d.dur - act.t) / Math.max(0.1, act.rate);
      this.wAct += ((left < TRIPO_TUNE.fade ? 0 : 1) - this.wAct) * Math.min(1, dt / TRIPO_TUNE.fade);
    } else {
      this.actDef = null;
      this.wAct += (0 - this.wAct) * Math.min(1, dt / TRIPO_TUNE.fade);
      this.actLean *= Math.max(0, 1 - dt / TRIPO_TUNE.fade);
      this.actYaw *= Math.max(0, 1 - dt / TRIPO_TUNE.fade);
    }
    // 4. the layers onto the bones
    const wL = this.wLoco, wA = this.wAct;
    for (let i = 0; i < NB; i++) {
      const q = this.bones[i].quaternion.copy(this.qBase[i]);
      if (wL > 0.002) q.slerp(this.qLoco[i], wL);
      if (wA > 0.002) q.slerp(this.qAct[i], wA);
      const lean = SPINE_LEAN[this.names[i]];
      if (lean && this.actLean) q.multiply(_q.setFromAxisAngle(_X, this.actLean * lean * wA));
    }
    const hb = this.bones[0].position.copy(this.restPos[0]).add(this.hipBase);
    if (wL > 0.002) hb.lerp(_v.copy(this.restPos[0]).add(this.hipLoco), wL);
    if (wA > 0.002) hb.lerp(_v.copy(this.restPos[0]).add(this.hipAct), wA);
    this._yaw = this.actYaw * wA;
    this.root.rotation.set(0, this._yaw, 0);
    this.root.updateMatrixWorld(true);
    // an attack's pelvis turned back toward upright (`upright` keys: the share, x the clip's weight): the spine rises with
    // it, both legs keep their direction in the world (the kick stays up, the standing leg stays down), and the hips shift
    // so the standing (lower) foot stays where it was (the axe kick's clip is a side kick that lays the pelvis on its side)
    const upS = act && act.def.upright && AXE_UP ? sampleKeys(act.def.upright, act.t) * wA : 0;
    if (upS > 0.002) {
      const H = this.bones[0], FL = this.bones[this.index.LeftFoot], FR = this.bones[this.index.RightFoot];
      this.root.worldToLocal(FL.getWorldPosition(_v));
      this.root.worldToLocal(FR.getWorldPosition(_v3));
      const F = _v3.y < _v.y ? FR : FL;
      if (F === FR) _v.copy(_v3);
      _v2.set(0, 1, 0).applyQuaternion(H.quaternion);
      _q.identity().slerp(_q2.setFromUnitVectors(_v2.normalize(), _Y), Math.min(1, upS)); // the turn, in the root's frame
      // (a leg's turn under the hips: H^-1 . turn^-1 . H, so its world turn is unchanged)
      _q2.copy(H.quaternion).invert().multiply(_q3.copy(_q).invert()).multiply(H.quaternion);
      this.bones[this.index.LeftUpLeg].quaternion.premultiply(_q2);
      this.bones[this.index.RightUpLeg].quaternion.premultiply(_q2);
      H.quaternion.premultiply(_q);
      H.updateMatrixWorld(true);
      this.root.worldToLocal(F.getWorldPosition(_v3));
      H.position.add(_v.sub(_v3));
      H.updateMatrixWorld(true);
    }
    // a foot of the walk comes down: a step
    if (this.shown && wL > 0.5) {
      for (let s = 0; s < 2; s++) {
        this.bones[this.iToe[s]].localToWorld(_v.set(0, 0, 0));
        const y = _v.y - h.root.position.y, down = y < TRIPO_TUNE.stepY * this.K * h.scale;
        if (down && !this._footDown[s]) this.onStep?.(s, _v.x, _v.z);
        this._footDown[s] = down;
      }
    } else this._footDown[0] = this._footDown[1] = true;
  }

  /** The Hauler's points from the Tripo bones (after update). */
  points(P) {
    const B = this.bones;
    for (let s = 0; s < 2; s++) {
      B[this.iHand[s]].localToWorld(P.fist[s].copy(this._fist[s]));
      B[this.iToe[s]].localToWorld(P.foot[s].copy(this._toe[s]));
      if (P.heel) B[this.iFoot[s]].localToWorld(P.heel[s].copy(this._heel[s]));
      // (the cannon's muzzle: the right fist; the rockets of the launch come up off the shoulders)
    }
    B[this.index.Head].localToWorld(P.head.set(0, 0.04, 0.01));
    B[this.index.Spine2].localToWorld(P.chest.set(0, 0.04, 0.07));
    for (let c = 0; c < 8; c++) {
      const s = c < 4 ? 0 : 1;
      B[this.index[s ? 'RightShoulder' : 'LeftShoulder']].localToWorld(P.cell[c].set((s ? -1 : 1) * (0.03 + 0.02 * (c % 2)), 0.06 + 0.02 * Math.floor((c % 4) / 2), -0.05));
    }
  }

  hurtPoints(out) {
    const S = this.K * this.h.scale;
    let n = 0;
    for (let k = 0; k < HURT.length; k++) {
      const [, , , r, part, mult] = HURT[k], at = this._hurtAt[k];
      const o = out[n] ?? (out[n] = { x: 0, y: 0, z: 0, r: 0, part: '', mult: 1 });
      this.bones[at.i].localToWorld(_v.copy(at.off));
      o.x = _v.x;
      o.y = _v.y;
      o.z = _v.z;
      o.r = r * S;
      o.part = part;
      o.mult = mult;
      n++;
    }
    out.length = n;
    return out;
  }
}

