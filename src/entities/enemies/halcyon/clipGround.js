import * as THREE from 'three';
import { DIM } from '../../player/heroDims.js';
import { P, solveTwoBone } from '../../player/anim.js';
import { clamp, lerp, smoothstep, wrapAngle } from '../../../core/math.js';
import { SOLES, rollSole } from '../duelist/soles.js';
import { reachAnkle } from '../duelist/clipGait.js';
import { attackClips } from './tripoClip.js';

// HIS BOXING AND KICKS ON HIS OWN GROUND (`?anatomy=`; the body that is drawn, duelist/drawnBody.js): tripoClip.js lays the five
// clips over him last of all, after everything that knows the floor. They are another man's: cut for other legs (his soles were
// 6 - 13 cm in the street all through), and made in one place while his root goes in (both feet slid along under him). And as a
// clip let go its hips' travel ran back under him in a fifth of a second, legs straight: a plank drawn home on rails.
//
// Here a clip is read before the feet are planned, not after:
//
//   table     once a clip, off its own joints: how far up it has to go to stand on his soles, and per foot the spot its sole lies on
//             (off the ball of it: the heel may be up), its turn (no further off its knee than an ankle goes) and its roll
//   over      the drawn twin's evaluator (moves.js realise): those feet and those hips are what the twin asks for while the clip is
//             on. So the foot planner (footwork.js) reads them ahead with his root's travel, stands him on them and steps him home
//   lay       over his body's layers, as it always was (halcyon.js _drawnKit): the clip's body from the hips up, then each leg to
//             where the planner has its foot; a foot high in the air is the clip's own
//
// `end` (drawnKeys.js CLIP_END, by move): the frame he leaves the clip at, how fast it runs after the contact, and how long the
// twin's own recovery takes to have him.

const S = SOLES.halcyon, BALL = 0.13, FLAT = 0.28; // (rad: a sole that lies flat is this far off in some of them, toes down)
const IN = 0.2; // s: a clip comes in over this (tripoClip.js FADE)
// (up out of the street he strikes 10 cm over where the fight has the blow: half of that he sinks into it, half the limb comes down)
const REACH = 0.982; // how much of his leg's length a foot he stands on may be off its hip (a knee of 158 degrees)
const PEEL = 5, DRAW = 2.4; // rad/s: how fast a heel comes up or goes down; m/s: a foot he stands on is drawn along
const DROP = 0.12, OVER = 0.16; // m: how far he sinks for a foot he stands on, and how far his hips go over to it once that is not enough
const LOW = 0.5, PART = { fistL: ['L', 0], fistR: ['R', 0], footR: ['R', 1], footL: ['L', 1] };
const _roll = { on: 0, up: 0 }, X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);
const _p = new THREE.Vector3(), _v = new THREE.Vector3(), _t = new THREE.Vector3(), _c = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _qf = new THREE.Quaternion(), _qw = new THREE.Quaternion(), _ql = new THREE.Quaternion();
const ORDER = ['pelvis', 'spine', 'chest', 'head', 'upperR', 'foreR', 'upperL', 'foreL', 'thighR', 'shinR', 'footR', 'thighL', 'shinL', 'footL'];
const at = (j) => ORDER.indexOf(j);

/** The same leg, as the rig bends one: its knee where it is, the shin about its own x alone. (A clip's thigh is turned about its length;
 *  the layers after this one solve a leg by its thigh's front, and his knees went a hand's breadth aside in the frame they began.) */
function hinge(leg) {
  const T = leg.thigh, Q = T.quaternion, k = _t.set(0, -DIM.thigh, 0).applyQuaternion(Q), f = _v.set(0, -DIM.shin, 0).applyQuaternion(leg.shin.quaternion).applyQuaternion(Q).add(k);
  _ql.copy(Q).multiply(leg.shin.quaternion).multiply(leg.foot.quaternion);
  k.addScaledVector(f, -k.dot(f) / Math.max(1e-6, f.lengthSq()));
  const out = k.length(), on = smoothstep(0.02, 0.06, out);
  k.multiplyScalar(on / Math.max(1e-6, out)).addScaledVector(_p.set(0, 0, 1).applyQuaternion(Q), 1 - on);
  const b = solveTwoBone(T.position, f.add(T.position), k, DIM.thigh, DIM.shin, -1, _q, _p);
  if (!Number.isFinite(b) || !Number.isFinite(_q.x + _q.w)) return;
  Q.copy(_q);
  leg.shin.rotation.set(b, 0, 0);
  leg.foot.quaternion.copy(_q.multiply(leg.shin.quaternion).invert()).multiply(_ql);
  T.updateMatrixWorld(true);
}

const KNEE = 0.42, SOFT = 0.14; // rad: how far the knee of a leg he stands on looks past the boot that is seen on it (joints.js `over`)
/** … and that far it turns out over it, about the line from hip to ankle: the boot stays, a clip's hips turn on over it. `way`: where the boot points (world). */
function kneeOver(leg, way, w) {
  const T = leg.thigh, H = _p.setFromMatrixPosition(T.matrixWorld), a = _v.setFromMatrixPosition(leg.foot.matrixWorld).sub(H).normalize(), n = _t.setFromMatrixPosition(leg.shin.matrixWorld).sub(H);
  n.addScaledVector(a, -n.dot(a));
  way.addScaledVector(a, -way.dot(a));
  const l = n.length();
  if (!(l > 0.004) || way.lengthSq() < 0.02) return;
  const by = Math.atan2(_c.crossVectors(n, way).dot(a), n.dot(way)), e = Math.abs(by) - KNEE;
  if (!(e > -SOFT)) return;
  const go = Math.sign(by) * (e < SOFT ? ((e + SOFT) * (e + SOFT)) / (4 * SOFT) : e) * (1 - smoothstep(2.5, 3.05, Math.abs(by))) * smoothstep(0.004, 0.03, l) * w;
  const up = T.parent.getWorldQuaternion(_q), foot = leg.foot.getWorldQuaternion(_ql);
  T.quaternion.premultiply(up).premultiply(_q2.setFromAxisAngle(a, go));
  leg.foot.quaternion.copy(_q2.copy(T.quaternion).multiply(leg.shin.quaternion).invert()).multiply(foot);
  T.quaternion.premultiply(up.invert());
  T.updateMatrixWorld(true);
}

const W = 12; // a row: how far up, then per foot (right, left) x z off the hips, up, yaw, roll; which way his hips face
const tables = new Map();
function table(name) {
  if (tables.has(name)) return tables.get(name);
  const C = attackClips()?.[name];
  if (!C) return null;
  const n = C.n, T = new Float32Array(n * W), low = new Float32Array(n), foot = [];
  for (let f = 0; f < n; f++) {
    const q = C.frames[f].q, y0 = DIM.pivot + C.frames[f].hip.y + DIM.pelvis[1];
    let need = -Infinity;
    for (let k = 0; k < 2; k++) {
      const s = k ? 'L' : 'R';
      const qt = q[at('pelvis')].clone().multiply(q[at('thigh' + s)]), qs = qt.clone().multiply(q[at('shin' + s)]), qf = qs.clone().multiply(q[at('foot' + s)]);
      const thigh = new THREE.Vector3(0, -DIM.thigh, 0).applyQuaternion(qt), shin = new THREE.Vector3(0, -DIM.shin, 0).applyQuaternion(qs);
      const A = new THREE.Vector3((k ? 1 : -1) * DIM.hip[0], DIM.hip[1], DIM.hip[2]).applyQuaternion(q[at('pelvis')]).add(thigh).add(shin);
      A.y += y0;
      // which way the knee points: out of the line from hip to ankle (a straight leg: as its thigh is turned)
      const l = thigh.clone().add(shin).normalize(), out = thigh.clone().addScaledVector(l, -thigh.dot(l)), on = new THREE.Vector3(0, 0, 1).applyQuaternion(qt);
      const kx = out.x + 0.06 * on.x, kz = out.z + 0.06 * on.z, ky = Math.atan2(kx, kz);
      const z = new THREE.Vector3(0, 0, 1).applyQuaternion(qf), fy = Math.atan2(z.x, z.z), pit = Math.asin(clamp(-z.y, -1, 1));
      // (the boot that is seen: it was built with its toes out, soles.js `splay`)
      const by = (k ? 1 : -1) * S.splay[k], yaw = ky + clamp(wrapAngle(fy + by - ky), -0.3, 0.3) - by, roll = clamp(pit - FLAT, 0, 0.5);
      const ball = new THREE.Vector3(0, -S.low, BALL).applyQuaternion(qf).add(A);
      rollSole(S, roll, _roll);
      foot.push({ x: ball.x - BALL * Math.sin(yaw), z: ball.z - BALL * Math.cos(yaw), y: A.y, need: S.low + _roll.up, yaw, roll });
      need = Math.max(need, S.low + _roll.up - A.y);
    }
    low[f] = need;
  }
  // (what stands decides how high he is; the clip's own bob stays)
  for (let r = 0; r < 3; r++) {
    const c = low.slice();
    for (let f = 0; f < n; f++) low[f] = 0.25 * c[Math.max(0, f - 1)] + 0.5 * c[f] + 0.25 * c[Math.min(n - 1, f + 1)];
  }
  for (let f = 0; f < n; f++) {
    const o = f * W, qp = C.frames[f].q[at('pelvis')], z = new THREE.Vector3(0, 0, 1).applyQuaternion(qp), x = new THREE.Vector3(1, 0, 0).applyQuaternion(qp);
    T[o] = low[f];
    T[o + 11] = Math.atan2(z.x - x.z, z.z + x.x); // (off his front and off the line between his hips: a kick leans him right over)
    for (let k = 0; k < 2; k++) {
      const F = foot[f * 2 + k], up = Math.max(0, F.y + low[f] - F.need), i = o + 1 + k * 5;
      T[i] = F.x;
      T[i + 1] = F.z;
      T[i + 2] = up * smoothstep(0.015, 0.05, up);
      T[i + 3] = F.yaw;
      T[i + 4] = F.roll;
    }
  }
  const D = { C, T, n };
  tables.set(name, D);
  return D;
}

/** Where a move is in its clip at its clip time `t`: { D, x (frame), x0, yaw, travel, w (how much of him it has) }; null without one. */
function now(act, t, O) {
  let b = null, first = null;
  for (const x of act.beats) {
    if (x.def.clip && !first) first = x;
    if (t >= x.start - 1e-6) b = x;
  }
  const c = b?.def.clip, D = c && table(c.name);
  if (!D) return null;
  const E = act.end, fps = (D.n - 1) / D.C.dur, f0 = c.from ?? 0, last = b === act.last;
  O.hit = 0;
  O.part = null;
  for (const x of act.beats) {
    const k = smoothstep(-0.22, -0.02, t - x.impact) * (1 - smoothstep(0.06, 0.32, t - x.impact));
    if (x.def.clip && k > O.hit) {
      O.hit = k;
      O.part = x.def.part;
    }
  }
  const to = last ? E.to ?? c.to ?? D.n - 1 : c.to ?? D.n - 1;
  O.D = D;
  O.w = smoothstep(0, IN, t - first.start);
  O.foot = -1; // the foot he kicked with, and how much of it the clip has
  O.wf = 1;
  if (t <= b.impact) O.x = f0 + (c.hit - f0) * Math.max(0, (t - b.start) / Math.max(1e-3, b.impact - b.start));
  else {
    // (after the contact at its own speed, or `rate` times that, eased in: the hand does not leave the blow at a jerk)
    const rate = last ? E.rate ?? c.rate ?? 1 : c.rate ?? 1, s = t - b.impact, R = 0.12;
    const ran = s + (rate - 1) * (s < R ? (s * s) / (2 * R) : s - R / 2);
    O.x = Math.min(to, c.hit + ran * fps);
    if (last) {
      const leave = b.impact + (to - c.hit) / (fps * rate) + (rate - 1) * (R / 2) / rate - (E.early ?? 0);
      O.w *= 1 - smoothstep(0, E.out ?? IN, t - leave);
      if (E.foot) (O.foot = PART[b.def.part][0] === 'L' ? 1 : 0), (O.wf = 1 - smoothstep(0, E.foot, t - leave));
    }
  }
  O.yaw = c.yaw ?? 0;
  if (O.yaw && c.yawIn) O.yaw *= smoothstep(c.yawIn[0], c.yawIn[1], O.x);
  O.x0 = first.def.clip.name === c.name ? first.def.clip.from ?? 0 : f0;
  O.travel = c.travel ?? 1;
  return O.w > 0 ? O : null;
}

const row = (D, x, i) => {
  const f = Math.min(D.n - 1, Math.max(0, Math.floor(x))), g = Math.min(D.n - 1, f + 1), u = clamp(x - f, 0, 1);
  return D.T[f * W + i] * (1 - u) + D.T[g * W + i] * u;
};
const rowTurn = (D, x, i) => {
  const f = Math.min(D.n - 1, Math.max(0, Math.floor(x))), g = Math.min(D.n - 1, f + 1), u = clamp(x - f, 0, 1), a = D.T[f * W + i];
  return a + wrapAngle(D.T[g * W + i] - a) * u;
};
/** The clip's hips off where it began, turned onto the hero, into `h` (his root's space). */
function hipsAt(O, h) {
  const F = O.D.C.frames, f = Math.min(O.D.n - 1, Math.max(0, Math.floor(O.x))), g = Math.min(O.D.n - 1, f + 1), a = F[Math.min(O.D.n - 1, Math.max(0, Math.round(O.x0)))].hip;
  h.lerpVectors(F[f].hip, F[g].hip, clamp(O.x - f, 0, 1));
  const x = (h.x - a.x) * O.travel, z = (h.z - a.z) * O.travel, c = Math.cos(O.yaw), s = Math.sin(O.yaw);
  h.x = c * x + s * z;
  h.z = c * z - s * x;
  h.y += row(O.D, O.x, 0) * (1 - LOW * O.hit) - S.raise;
  return h;
}

const _o = {}, _h = new THREE.Vector3();
/** What the twin asks of his feet and his hips at `t`, the clip's at its weight. */
function over(p, act, t) {
  const O = now(act, t, _o);
  if (!O) return;
  const w = O.w, h = hipsAt(O, _h), c = Math.cos(O.yaw), s = Math.sin(O.yaw);
  p[P.bodyX] = lerp(p[P.bodyX], h.x, w);
  p[P.bodyY] = lerp(p[P.bodyY], h.y, w);
  p[P.bodyZ] = lerp(p[P.bodyZ], h.z, w);
  // (the turn is the clip's own hips' in the joints, `lay`: here the planner reads which way they face, and the foot he stands on goes
  // round on its ball with them. It stood where it was through the whole of the spinning kick, and his knee went right round over it)
  p[P.yaw] += wrapAngle(rowTurn(O.D, O.x, 11) + O.yaw - p[P.yaw]) * w;
  p[P.pitch] *= 1 - w;
  p[P.roll] *= 1 - w;
  for (let k = 0; k < 2; k++) {
    const i = k ? P.lF : P.rF, y = k ? P.lFy : P.rFy, j = 1 + k * 5, x = row(O.D, O.x, j), z = row(O.D, O.x, j + 1), g = k === O.foot ? Math.min(w, O.wf) : w;
    p[i] = lerp(p[i], h.x + c * x + s * z, g);
    p[i + 1] = lerp(p[i + 1], DIM.ankle + row(O.D, O.x, j + 2), g);
    p[i + 2] = lerp(p[i + 2], h.z + c * z - s * x, g);
    p[y] += wrapAngle(rowTurn(O.D, O.x, j + 3) + O.yaw - p[y]) * g;
  }
}

/** The drawn twin `A.clip.drawn` of a move whose beats are the model's clips: read with their feet in it (moves.js realise). */
export function groundClip(A, end = {}) {
  const c = A.clip.drawn, base = c.kit, beats = A.beats, act = { beats, end, last: beats[beats.length - 1] };
  c.halClip = act;
  c.kit = Object.create(base, { evalClip: { value: (p, k, t, r) => {
    base.evalClip(p, k, t, r);
    if (k.halClip) over(p, k.halClip, t);
  } } });
  return A;
}

/** The clips laid on the body that is drawn. One per drawn animator. */
export class ClipGround {
  constructor(rig) {
    this.rig = rig;
    this.joints = ORDER.map((j) =>
      j === 'pelvis' || j === 'spine' || j === 'chest' || j === 'head' ? rig[j]
        : j.startsWith('upper') ? rig.arms[j.slice(-1)].upper
          : j.startsWith('fore') ? rig.arms[j.slice(-1)].fore
            : rig.legs[j.slice(-1)][j.slice(0, -1)]);
    this.w = 0; // how much of him the clip has
    this.u = -1; // … as it lets go of him by itself: how far it still has to
    this.O = {};
    this.has = false;
    this.roll = [0, 0];
    this.at = [0, 1].map(() => ({ p: new THREE.Vector3(), a: 0, x: 0, z: 0, lock: false, on: 0 })); // where each ankle goes (world), its foot's roll; where it was, standing or not; how much it carries
  }

  /** `B`: the drawn animator; `clip`: the one it plays; `t`: the moment of it that is shown. Returns the clip's weight. */
  lay(B, clip, t, dt) {
    const O = clip?.halClip ? now(clip.halClip, t, this.O) : null;
    if (O) {
      this.w = O.w;
      if (!this.has) for (let k = 0; k < 2; k++) (this.at[k].a = Math.max(0, B.rollAt?.[k] || 0)), (this.at[k].lock = false);
      this.has = true;
    } else if (this.has) {
      // (struck out of it, or the move is over before it is: it lets go over the same time it comes in, from as much as it had)
      if (this.u < 0) this.u = 0.5 - Math.sin(Math.asin(clamp(1 - 2 * this.w, -1, 1)) / 3);
      this.u = Math.max(0, this.u - dt / IN);
      this.w = smoothstep(0, 1, this.u);
      this.has = this.u > 0;
    }
    if (O) this.u = -1;
    if (!(this.w > 2e-3) || !this.has) return (this.w = 0);
    const w = this.w, r = this.rig, o = this.O, D = o.D, F = D.C.frames;
    const f = Math.min(D.n - 1, Math.max(0, Math.floor(o.x))), g = Math.min(D.n - 1, f + 1), u = clamp(o.x - f, 0, 1);
    // the fist's hold on the right forearm, as the animator posed it (kept through the clip's arm)
    const hold = this._fore(_qf).invert().multiply(r.sword.quaternion);
    for (let j = 0; j < ORDER.length; j++) {
      const q = _q.slerpQuaternions(F[f].q[j], F[g].q[j], u);
      if (j === 0 && o.yaw) q.premultiply(_q2.setFromAxisAngle(Y, o.yaw));
      this.joints[j].quaternion.slerp(q, w);
    }
    const h = hipsAt(o, _h);
    r.body.rotation.x *= 1 - w;
    r.body.rotation.z *= 1 - w;
    r.body.rotation.y *= 1 - w;
    r.body.position.y += (DIM.pivot + h.y - r.body.position.y) * w;
    r.body.position.x += (h.x - r.body.position.x) * w;
    r.body.position.z += (h.z - r.body.position.z) * w;
    r.root.updateMatrixWorld(true);
    const L = PART[o.part], down = L ? row(D, o.x, 0) * (1 - LOW) * o.hit * w * r.root.scale.y : 0;
    if (down > 1e-3 && !L[1]) this._drop(r.arms[L[0]], down);
    r.arms.R.fore.localToWorld(_v.set(0, -DIM.foreArm, 0));
    r.body.worldToLocal(_v);
    r.sword.position.lerp(_v, w);
    r.sword.quaternion.slerp(this._fore(_qw).multiply(hold), w);

    // each leg to where the planner has its foot, its heel as high as the clip's
    const Qr = r.root.getWorldQuaternion(_qw), cur = B.cur, size = r.root.scale.y;
    let sink = 0;
    for (let k = 0; k < 2; k++) {
      const leg = k ? r.legs.L : r.legs.R, i = k ? P.lF : P.rF, up = Math.max(0, cur[i + 1] - DIM.ankle), G = B.feet[k], T = this.at[k];
      const to = row(D, o.x, 5 + k * 5) * w * (1 - smoothstep(0.02, 0.1, up));
      this.roll[k] += (to - this.roll[k]) * (1 - Math.exp(-30 * dt));
      // (a step begins with its heel well up: that much in one frame threw the knee of a long leg 11 cm on)
      const a = (T.a += clamp(Math.max(this.roll[k], G.mode === 1 || G.lock ? B.rollAt[k] : 0) - T.a, -PEEL * dt, PEEL * dt)), yaw = cur[k ? P.lFy : P.rFy];
      rollSole(S, a, _roll);
      r.root.localToWorld(T.p.set(cur[i] + _roll.on * Math.sin(yaw), DIM.ankle + up + _roll.up, cur[i + 2] + _roll.on * Math.cos(yaw)));
      // (the toe of a leg that ends is drawn after him: by no more than this in a frame, it went 10 cm in one as a kick threw his hips on)
      const x = T.p.x - T.x, z = T.p.z - T.z, by = Math.hypot(x, z), most1 = DRAW * dt * size;
      if (G.lock && T.lock && by > most1 && by < 0.4) {
        T.p.x = T.x + (x * most1) / by;
        T.p.z = T.z + (z * most1) / by;
      }
      T.x = T.p.x;
      T.z = T.p.z;
      T.lock = G.lock;
      // (a foot he stands on: he comes down as far as its leg is short of it)
      const H = _p.setFromMatrixPosition(leg.thigh.matrixWorld), most = REACH * (DIM.thigh + DIM.shin) * size, far = Math.hypot(H.x - T.p.x, H.z - T.p.z);
      T.on = (1 - smoothstep(0.02, 0.08, up)) * w;
      sink = Math.max(sink, (H.y - T.p.y - Math.sqrt(Math.max(0, most * most - far * far))) * T.on);
    }
    if (sink > 1e-4) {
      r.body.position.y -= Math.min(DROP, sink / size);
      r.body.updateMatrixWorld(true);
      if (sink > DROP * size) this._over(size);
    }
    for (let k = 0; k < 2; k++) {
      const leg = k ? r.legs.L : r.legs.R, up = Math.max(0, cur[(k ? P.lF : P.rF) + 1] - DIM.ankle), own = w * smoothstep(0.1, 0.24, up), T = this.at[k];
      const Q = _q3.copy(Qr).multiply(_q.setFromAxisAngle(Y, cur[k ? P.lFy : P.rFy])).multiply(_q2.setFromAxisAngle(X, T.a));
      if (own > 0) {
        // (high in the air: the clip's own, a kick)
        _p.setFromMatrixPosition(leg.foot.matrixWorld);
        if (L?.[1] && k === (L[0] === 'L' ? 1 : 0)) _p.y -= down;
        T.p.lerp(_p, own);
        Q.slerp(leg.foot.getWorldQuaternion(_q), own);
      }
      reachAnkle(leg, T.p, _qf.copy(Q));
      hinge(leg);
      const on = T.on * (1 - own);
      if (on > 0.01) {
        const to = cur[k ? P.lFy : P.rFy] + (k ? 1 : -1) * S.splay[k];
        kneeOver(leg, _w.set(Math.sin(to), 0, Math.cos(to)).applyQuaternion(Qr), on);
      }
    }
    return this.w;
  }

  /** Down as far as he goes, and the leg he stands on still ends short of its foot: the rest of the way his hips go over to it. (They
   *  went on past it behind the side kick, and the foot came up off the street after them, flat, 5 cm and for a third of a second.) */
  _over(size) {
    const r = this.rig, most = REACH * (DIM.thigh + DIM.shin) * size;
    let x = 0, z = 0, by = 0;
    for (let k = 0; k < 2; k++) {
      const T = this.at[k], H = _p.setFromMatrixPosition((k ? r.legs.L : r.legs.R).thigh.matrixWorld), dx = T.p.x - H.x, dz = T.p.z - H.z, dy = H.y - T.p.y, far = Math.hypot(dx, dz);
      const go = Math.min(OVER * size, far - Math.sqrt(Math.max(0, most * most - dy * dy))) * T.on;
      if (go > by) (by = go), (x = (dx / far) * go), (z = (dz / far) * go);
    }
    if (!(by > 1e-4)) return;
    r.root.getWorldQuaternion(_q).invert();
    _p.set(x / size, 0, z / size).applyQuaternion(_q);
    r.body.position.x += _p.x;
    r.body.position.z += _p.z;
    r.body.updateMatrixWorld(true);
  }

  /** An arm turned about its shoulder until its hand is `by` m (world) lower. */
  _drop(arm, by) {
    const a = _p.setFromMatrixPosition(arm.upper.matrixWorld), h = arm.fore.localToWorld(_v.set(0, -DIM.foreArm, 0)).sub(a), l = h.length();
    if (!(l > 0.05)) return;
    _t.copy(h);
    _t.y -= by;
    _q.setFromUnitVectors(h.multiplyScalar(1 / l), _t.normalize());
    arm.upper.parent.getWorldQuaternion(_q2);
    arm.upper.quaternion.premultiply(_q3.copy(_q2).invert().multiply(_q).multiply(_q2));
    arm.upper.updateMatrixWorld(true);
  }

  /** The right forearm's turn in the body joint's space (the sword joint's own), into q. */
  _fore(q) {
    const r = this.rig;
    return q.copy(r.pelvis.quaternion).multiply(r.spine.quaternion).multiply(r.chest.quaternion).multiply(r.arms.R.upper.quaternion).multiply(r.arms.R.fore.quaternion);
  }
}
