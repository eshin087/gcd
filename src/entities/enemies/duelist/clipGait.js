import * as THREE from 'three';
import { DIM } from '../../player/heroDims.js';
import { smoothstep, wrapAngle } from '../../../core/math.js';
import { outlineOf, rollSole } from './soles.js';

// A MODEL'S OWN CLIPS UNDER THE BODY THAT IS DRAWN (`?anatomy=walk`, `feet`; ADR-boss-anatomy). Tian Lei, Wen Yao and Lu Wusheng
// walk and run on clips that came with their models (the owner's picks), Tian Lei, Wen Yao and Halcyon strike on some. A clip
// knows nothing of where he is or which way he goes: laid over him it ran straight ahead while he circled, its feet slid by what
// its pace was off, its stride met the game's own half a cycle apart as one faded into the other (a boot 15 cm in the floor), and
// its soles were cut for another pair of legs. Three things put it on his ground:
//
//   gaitMarks   where in the clip his left foot lands and leaves, and how far ahead and behind, read off its own joints: the
//               drawn animator's stride is that one while the clip is on him (walk.js walkGait), so the two are in step at any mix
//   clipWay     its hips go the way he goes, his chest half of it, his eyes stay on the hero
//   Footing     after every layer. `walk`: the foot that stands is where the animator's planner stands it, through a start, a
//               stop and a turn, and the one that swings goes as the clip has it. `step` (a blow or a hit of the model's own, which
//               no planner knows): a sole that would be in the floor lies on it, one that stands stays where it is

const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion(), _q4 = new THREE.Quaternion(), _q5 = new THREE.Quaternion(), _q6 = new THREE.Quaternion();
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _e = new THREE.Vector3(), _n = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0), RIGHT = new THREE.Vector3(1, 0, 0), _roll = { on: 0, up: 0 };

const N = 96;
/**
 * A walk or run clip's landmarks. `sample(joint, u, q)`: the clip's local turn of a joint ('pelvis', 'thighL', 'footR' ...) at `u`
 * (0..1) of its cycle; `hip(u)`: how high it carries his body (m off the rig's rest); `A`: the drawn animator. Returns
 *   turns     how many strides the clip holds
 *   on, off   the phase at which his left foot is on the floor and at which it has left it
 *   beta      how much of the cycle that is; exc, mid: half the way it goes back under him in it, and its middle (model m ahead)
 *   lift      by phase: what puts his lower sole on the floor (the clip's legs are another man's: it carried him 3 - 6 cm low)
 */
export function gaitMarks(A, sample, hip) {
  const r = A.rig, S = A.sole, z = new Float64Array(N), h = new Float64Array(N), hL = new Float64Array(N), lift = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    const u = i / N;
    let low = Infinity;
    sample('pelvis', u, _q4);
    for (const s of ['R', 'L']) {
      const g = r.legs[s];
      let own = Infinity;
      _a.copy(g.thigh.position).applyQuaternion(_q4);
      _q.copy(_q4).multiply(sample('thigh' + s, u, _q2));
      _a.add(_b.copy(g.shin.position).applyQuaternion(_q));
      _q.multiply(sample('shin' + s, u, _q3));
      _a.add(_b.copy(g.foot.position).applyQuaternion(_q));
      _q.multiply(sample('foot' + s, u, _q6));
      for (const P of [S.fore, S.aft]) for (const p of P) own = Math.min(own, _a.y + _b.set(0, p[1], p[0]).applyQuaternion(_q).y);
      if (s === 'L') {
        z[i] = _a.z;
        hL[i] = own;
      }
      low = Math.min(low, own);
    }
    h[i] = low + DIM.pivot + hip(u) + r.pelvis.position.y + S.raise;
    hL[i] += h[i] - low;
  }
  // (down onto it only where one foot carries him: a run is off the floor between its steps)
  for (let i = 0; i < N; i++) lift[i] = h[i] <= 0.02 ? -h[i] : -0.02 * Math.max(0, 1 - (h[i] - 0.02) / 0.03);
  for (let k = 0; k < 2; k++) {
    const c = lift.slice();
    for (let i = 0; i < N; i++) lift[i] = 0.25 * c[(i + N - 1) % N] + 0.5 * c[i] + 0.25 * c[(i + 1) % N];
  }
  // how many strides it holds, and the standing foot in one: on the floor and going back, from where it is furthest ahead
  let top = 0, back = 0, turns = 0;
  for (let i = 1; i < N; i++) {
    if (z[i] > z[top]) top = i;
    if (z[i] < z[back]) back = i;
  }
  const half = (z[top] + z[back]) / 2;
  for (let i = 0; i < N; i++) if (z[i] < half && z[(i + 1) % N] >= half) turns++;
  const T = N / Math.max(1, turns);
  const down = (i) => hL[i % N] + lift[i % N] < 0.025;
  let on = top, off;
  while (on < top + T / 3 && !down(on)) on++;
  for (off = on; off < on + T * 0.8 && down(off) && z[(off + 1) % N] < z[off % N] + 1e-3; ) off++;
  const beta = Math.max(0.2, (off - on) / T);
  return Object.freeze({ turns: Math.max(1, turns), on: (on % N) / N, off: (off % N) / N, beta, exc: (z[on % N] - z[off % N]) / 2, mid: (z[on % N] + z[off % N]) / 2, lift });
}
export function clipLift(M, u) {
  const x = (u - Math.floor(u)) * N, i = Math.floor(x) % N, t = x - Math.floor(x);
  return M.lift[i] * (1 - t) + M.lift[(i + 1) % N] * t;
}

/** The stride of a walk `a` and a run `b` mixed by `k`, into the drawn animator's `clipStep`; `fast`: his pace over what the clip's
 *  cadence gives. */
export function mixStep(C, a, b, k, fast = 1) {
  for (const n of ['beta', 'exc', 'mid']) C[n] = a[n] * (1 - k) + b[n] * k;
  C.fast = fast;
}

/** The stride the clip is in: the drawn animator's own. A move that begins out of a run sets that one anew (strides.js); the clip on
 *  its way out goes on in its own, or both his arms were half a stride further on in one frame. Coming in it falls in with him. */
function strideOf(A) {
  const S = (A.clipIn ??= { t: -1, at: 0, off: 0, goes: 0 });
  if (A.time !== S.t) {
    const by = A.phase - S.at, d = by - Math.round(by);
    if (A.time - S.t > 0.05 || A.time < S.t || S.goes < 0.05) S.off = 0;
    else {
      if (Math.abs(d) > 0.12) S.off -= d;
      if (A.clipGoes >= S.goes) S.off = (S.off - Math.round(S.off)) * Math.exp(-10 * A.frameDt);
    }
    S.t = A.time;
    S.at = A.phase;
    S.goes = A.clipGoes;
  }
  return A.phase + S.off;
}

/** Where in the clip he is, for the drawn animator's own phase. `dir` -1: the clip run backward. */
export const clipPhase = (M, A, dir) => {
  const by = strideOf(A) / M.turns, u = dir < 0 ? M.off - by : M.on + by;
  return u - Math.floor(u);
};

/** Which way about a clip walks him: 1 forward, -1 backward. The drawn animator's walk (walk.js) has settled it for his feet, his hips' turn in it;
 *  on their own two rules his knees faced one way and his feet the other. `back`: by his front alone, for the other one. */
export const clipDir = (A, back) => ((A.pieces?.walk && A.wk?.ok ? A.wk.back : back) ? -1 : 1);

const WAY = Object.freeze({ most: 1.9, quick: 14 }); // rad off his front a clip still walks to, rad/s his hips go over to another way
/** The clip just laid over him at weight `w` faces the way he goes (`dir` -1: goes there backward): hips all of it, chest half,
 *  eyes none. `A`: the drawn animator. (One on its way out keeps the way it went. He is off another way by then, a hop back mostly: the
 *  turn to that one went round behind him, and his hips flipped by the clip's share of a whole turn in one frame. From forward to back
 *  they come round by his front.) */
export function clipWay(r, A, w, dir) {
  const S = (A.clipTo ??= { h: 0, t: -1 }), to = dir < 0 ? wrapAngle(A.mh + Math.PI) : A.mh, near = Math.abs(to) < WAY.most, by = WAY.quick * A.frameDt;
  if (A.time - S.t > 0.05 || A.time < S.t) S.h = near ? to : 0;
  else if (near) S.h += Math.max(-by, Math.min(by, to - S.h));
  S.t = A.time;
  const turn = wrapAngle(S.h - r.body.rotation.y) * w;
  if (Math.abs(turn) < 1e-4) return;
  const own = r.body.rotation.y * w, all = turn + own; // (from the hero to his hips)
  r.pelvis.quaternion.premultiply(_q.setFromAxisAngle(UP, turn));
  r.spine.quaternion.premultiply(_q.setFromAxisAngle(UP, -0.55 * all));
  r.head.quaternion.premultiply(_q.setFromAxisAngle(UP, -0.38 * all));
}

/**
 * The leg solved again so its ankle is at `T` (world), the knee staying in the plane it is in and the foot turned as it is (or as
 * `foot`, a world turn, says). World matrices up to date before; the leg's are after.
 */
export function reachAnkle(leg, T, foot = null) {
  const H = _a.setFromMatrixPosition(leg.thigh.matrixWorld), K = _b.setFromMatrixPosition(leg.shin.matrixWorld), A = _c.setFromMatrixPosition(leg.foot.matrixWorld);
  const a = H.distanceTo(K), b = K.distanceTo(A), Qt = leg.thigh.getWorldQuaternion(_q), Qf = leg.foot.getWorldQuaternion(_q2);
  const d = Math.min(Math.max(H.distanceTo(T), Math.abs(a - b) + 0.02), (a + b) * 0.9995);
  // the knee opens or folds about its own hinge
  const u = _d.subVectors(H, K).normalize(), v = _e.subVectors(A, K).normalize();
  _n.crossVectors(u, v);
  if (_n.lengthSq() < 1e-6) _n.set(1, 0, 0).applyQuaternion(Qt).negate(); // (straight: the rig's own hinge)
  _n.normalize();
  const now = Math.acos(Math.min(1, Math.max(-1, u.dot(v)))), to = Math.acos(Math.min(1, Math.max(-1, (a * a + b * b - d * d) / (2 * a * b))));
  const Rk = _q3.setFromAxisAngle(_n, to - now);
  v.multiplyScalar(b).applyQuaternion(Rk).add(K); // (the ankle after that)
  // and all of it swings about the hip onto the spot
  const Rh = _q4.setFromUnitVectors(v.sub(H).normalize(), _d.subVectors(T, H).normalize());
  const Qs = leg.shin.getWorldQuaternion(_q5);
  Qs.premultiply(Rk).premultiply(Rh);
  Qt.premultiply(Rh);
  if (foot) Qf.copy(foot);
  leg.thigh.parent.getWorldQuaternion(_q4).invert();
  leg.thigh.quaternion.copy(_q4).multiply(Qt);
  leg.shin.quaternion.copy(Qt).invert().multiply(Qs);
  leg.foot.quaternion.copy(Qs).invert().multiply(Qf);
  leg.thigh.updateMatrixWorld(true);
}

const F0 = Object.freeze({
  down: 0.016, // m: a sole this near the floor stands,
  slow: [0.9, 2.4], // m/s: once it goes no faster than this over it; one that still swings
  clear: 0.028, // m: ... clears it by this much
  most: 0.16, // m: how far a standing foot is held against a clip that takes it elsewhere
  back: 0.09, // s: the swing takes the difference back up
});

/** The soles on the floor, after everything else has posed him. One per drawn animator. */
export class Footing {
  constructor(sole) {
    this.sole = sole;
    this.pts = [0, 1].map((i) => outlineOf(sole, i, true).map(([z, y]) => new THREE.Vector3(0, y, z)));
    this.f = [0, 1].map(() => ({ ok: false, x: 0, z: 0, go: 0, ox: 0, oz: 0, m: new THREE.Matrix4() }));
    this.own = 1; // how much of him goes on a clip that walks (`walk`), 0..1
    this.v = new THREE.Vector3();
    this.w = new THREE.Vector3();
    [this.q0, this.q1, this.q2, this.q3, this.q4] = Array.from({ length: 5 }, () => new THREE.Quaternion());
    this.ask = { x: 0, z: 0, up: 0, yaw: 0, k: 0, on: 0 };
  }

  reset() {
    for (const f of this.f) f.ok = false;
  }

  /** The feet of a clip that walks or runs him. `ask(i, F)`: where the drawn animator's planner has foot `i` (0 right, 1 left), in
   *  his own space: { x, z } its ankle over a flat sole, `up` over that, `yaw`, and `k` how much it holds it there: 1 one
   *  that stands or steps, less in mid swing (`on`: the same over the floor, `k` is its height and its turn). */
  walk(r, ask, tilt = null) {
    const F = this.ask, own = this.own;
    r.root.updateMatrixWorld(true);
    const Qr = r.root.getWorldQuaternion(this.q0);
    for (let i = 0; i < 2; i++) {
      const f = this.f[i], S = this.sole.feet[i];
      f.ok = false;
      if (own >= 1) f.x = f.z = 0; // (what `step` held is not for the next one)
      const leg = i ? r.legs.L : r.legs.R, lay = tilt ? tilt[i] : 0;
      ask(i, F);
      F.k *= own;
      if (F.on) F.on *= own;
      const Q = leg.foot.getWorldQuaternion(this.q1), at = this.v.setFromMatrixPosition(leg.foot.matrixWorld);
      if (F.on > 0) {
        // (its pitch is the clip's: heel first, flat, off the toes; a few degrees of it are only a foot at rest)
        const z = this.w.set(0, 0, 1).applyQuaternion(Q), p = -Math.asin(Math.min(1, Math.max(-1, z.y))) - lay, h = Math.sign(p) * Math.max(0, Math.abs(p) - 0.07);
        rollSole(S, h, _roll);
        const T = this.w.set(F.x + _roll.on * Math.sin(F.yaw), S.flat + F.up + _roll.up, F.z + _roll.on * Math.cos(F.yaw));
        r.root.localToWorld(T);
        at.set(at.x + (T.x - at.x) * F.on, at.y + (T.y - at.y) * F.k, at.z + (T.z - at.z) * F.on);
        Q.slerp(this.q2.copy(Qr).multiply(this.q3.setFromAxisAngle(UP, F.yaw)).multiply(this.q4.setFromAxisAngle(RIGHT, h + lay)), F.k);
      }
      let low = 0;
      for (const p of this.pts[i]) low = Math.min(low, at.y + this.w.copy(p).applyQuaternion(Q).y);
      at.y -= low;
      reachAnkle(leg, at, Q);
    }
  }

  /** `k`: how much of his legs is a model's clip (0..1); with none of it his own planner holds his feet, and a standing one is
   *  not moved by any of it. `size`: how much bigger than his joints he is drawn (they are posed at x1, and the ground passes
   *  under the man who is seen); `ground`: the floor (m). */
  step(r, dt, k, size = 1, ground = 0) {
    r.root.updateMatrixWorld(true);
    const e0 = r.root.matrixWorld.elements, ox = (1 - size) * e0[12], oy = (1 - size) * e0[13], oz = (1 - size) * e0[14]; // (drawn = size * posed + o)
    for (let i = 0; i < 2; i++) {
      const leg = i ? r.legs.L : r.legs.R, f = this.f[i], M = leg.foot.matrixWorld;
      let low = Infinity, at = null;
      for (const p of this.pts[i]) {
        const y = size * this.v.copy(p).applyMatrix4(M).y + oy - ground; // (off the floor too: a man 20 cm over it had his toes 4 cm in it)
        if (y < low) {
          low = y;
          at = p;
        }
      }
      if (!Number.isFinite(low)) continue;
      // a foot that stands does not go anywhere: what the clip moves the point it stands on is taken back out
      if (dt > 0) {
        const a = this.v.copy(at).applyMatrix4(M), b = this.w.copy(at).applyMatrix4(f.m);
        const dx = size * (a.x - b.x) + ox - f.ox, dz = size * (a.z - b.z) + oz - f.oz;
        const go = f.ok && k > 0.005 ? smoothstep(F0.slow[0], F0.slow[1], Math.hypot(dx, dz) / dt) : 0;
        f.go += (go - f.go) * Math.min(1, dt / 0.03);
        if (f.ok && k > 0.005 && low < F0.down) {
          f.x -= dx * (1 - go);
          f.z -= dz * (1 - go);
          const l = Math.hypot(f.x, f.z);
          if (l > F0.most) {
            f.x *= F0.most / l;
            f.z *= F0.most / l;
          }
        } else {
          const e = Math.exp(-dt / F0.back);
          f.x *= e;
          f.z *= e;
        }
        f.m.copy(M);
        f.ox = ox;
        f.oz = oz;
        f.ok = true;
      }
      const up = Math.max(0, F0.clear * f.go * Math.min(1, k) - low);
      if (up < 2e-3 && Math.abs(f.x) + Math.abs(f.z) < 1e-3) continue;
      const T = this.v.setFromMatrixPosition(M);
      T.x += f.x / size;
      T.y += up / size;
      T.z += f.z / size;
      reachAnkle(leg, T);
    }
  }
}
