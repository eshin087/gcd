import * as THREE from 'three';
import { DIM } from '../../player/heroDims.js';

// THE TRIPO MODELS' OWN CLIPS on Anselm (`?saintModel=tripo`; ADR-tripo-saint). tripo_saint.py (6) turns every clip of
// both models, frame by frame, onto the rig's joints (each joint's turn in its parent's space; the right hand, the
// `sword` joint, in the body's; the hips' offset). Two uses:
//   - THE WALK AND THE RUN (TripoLoco): while he walks or runs (the animator's `loco` with ground speed), mostly forward
//     or back, the model's own cycle replaces the game's on the body, the legs and the arms, faded in and out over
//     LOCO.fade s; the walk below LOCO.walkRun[0] m/s, the run above [1], mixed between; the cycle turns at his speed over
//     the clip's own stride (drawn at his scale: the feet keep pace with the ground). The man walks the man's clip, the
//     machine the machine's (whichever of the two shows more).
//   - THE CLOSE BLOWS (playClip): moves/tripo.js's beats name a clip and its window; the clip is laid on the pose by
//     the same means while the beat runs.
// Everything is drawn only: the gameplay points (hits, the reach) come from the animator's pose before this runs.

export const LOCO = Object.freeze({
  fade: 0.15,
  /** world m/s: the walk below the first, the run above the second, mixed between */
  walkRun: [3.4, 5.4],
  /** the clip under this much of his speed going forward or back (|cos| of his heading to his motion) fades out */
  ahead: [0.55, 0.8],
  /** the hips' bob scaled to the rig's shorter legs (the rig's hips over the model's, ~0.89) */
  legK: 0.89,
  /** below this speed (m/s) he stands: the game's own pose */
  still: 0.3,
  /** s: the walk / run mix eases toward his speed over about this long */
  mixEase: 0.2,
});

const bytes = (s) => {
  const b = atob(s), a = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
  return a;
};

/** A baked clip, decoded once. */
export function decodeClip(C, nj) {
  const q = new Int16Array(bytes(C.q).buffer), h = new Int16Array(bytes(C.hip).buffer);
  const frames = [];
  for (let f = 0; f < C.n; f++) {
    const qs = [];
    for (let j = 0; j < nj; j++) {
      const o = (f * nj + j) * 4;
      qs.push(new THREE.Quaternion(q[o] / 32767, q[o + 1] / 32767, q[o + 2] / 32767, q[o + 3] / 32767).normalize());
    }
    frames.push({ q: qs, hip: new THREE.Vector3(h[f * 3] / 8192, h[f * 3 + 1] / 8192, h[f * 3 + 2] / 8192) });
  }
  return { n: C.n, dur: C.dur, fps: C.fps, loop: !!C.loop, travel: C.travel || 0, frames };
}

const _v = new THREE.Vector3();

/** The clip's pose at time t (s; a loop wraps) into qs[] and hip. */
export function sampleClip(C, t, qs, hip) {
  let x = t * C.fps;
  let f0, f1, u;
  if (C.loop) {
    x = ((x % C.n) + C.n) % C.n;
    f0 = Math.floor(x);
    f1 = (f0 + 1) % C.n;
    u = x - f0;
  } else {
    x = Math.max(0, Math.min(C.n - 1, x));
    f0 = Math.floor(x);
    f1 = Math.min(C.n - 1, f0 + 1);
    u = x - f0;
  }
  const A = C.frames[f0], B = C.frames[f1];
  for (let j = 0; j < qs.length; j++) qs[j].slerpQuaternions(A.q[j], B.q[j], u);
  hip.lerpVectors(A.hip, B.hip, u);
}

/**
 * Lay a sampled pose (qs: TRIPO_JOINTS order, hip) on the rig at weight w: every joint slerped toward the clip's, the
 * body's pitch and roll faded out (its heading kept), its height and side toward the clip's hips, and the sword joint
 * (the right hand, posed in the body's space) carried to the right forearm's end and turned as the clip's hand.
 * `hipZ` moves the body forward by the clip's own travel (a blow's step-in; drawn only); `keep` names joints left as
 * the game posed them.
 */
export function layPose(rig, J, names, qs, hip, w, hipZ = 0, keep = null, yaw = 0) {
  if (!(w > 0.002)) return;
  const iH = names.indexOf('handR');
  for (let j = 0; j < names.length; j++) {
    if (j === iH || keep?.has(names[j])) continue;
    J[names[j]].quaternion.slerp(qs[j], w);
  }
  const b = rig.body;
  b.rotation.x *= 1 - w;
  b.rotation.z *= 1 - w;
  if (yaw) b.rotation.y += yaw * w;
  b.position.y += (DIM.pivot + hip.y * LOCO.legK - b.position.y) * w;
  b.position.x += (hip.x - b.position.x) * w;
  if (hipZ) b.position.z += (hipZ - b.position.z) * w;
  rig.root.updateMatrixWorld(true);
  if (keep?.has('handR')) return;
  J.foreR.localToWorld(_v.set(0, -DIM.foreArm, 0));
  b.worldToLocal(_v);
  rig.sword.position.lerp(_v, w);
  rig.sword.quaternion.slerp(qs[iH], w);
  rig.root.updateMatrixWorld(true);
}

/** The walk and the run of both models, played in `loco`. */
export class TripoLoco {
  constructor(DATA) {
    const nj = DATA.TRIPO_JOINTS.length;
    this.names = DATA.TRIPO_JOINTS;
    this.clips = {};
    for (const kind of ['human', 'cyborg']) {
      const C = DATA[`TRIPO_${kind.toUpperCase()}`]?.clips;
      if (C?.walk && C?.run) this.clips[kind] = { walk: decodeClip(C.walk, nj), run: decodeClip(C.run, nj) };
    }
    this.u = 0; // the cycle's phase, 0..1 (one for both: the walk and the run start on the same foot)
    this.w = 0;
    this.qa = this.names.map(() => new THREE.Quaternion());
    this.qb = this.names.map(() => new THREE.Quaternion());
    this.ha = new THREE.Vector3();
    this.hb = new THREE.Vector3();
  }

  /** One frame (before the drawing reads the joints): kind is the model that shows more. */
  step(d, J, kind, dt, keep = null) {
    const set = this.clips[kind] ?? this.clips.human ?? this.clips.cyborg;
    if (!set) return 0;
    const v = d.pilot?.groundVel, sp = v ? Math.hypot(v.x || 0, v.z || 0) : 0;
    const S = d.drawScale || 1;
    // forward or back: his heading against his motion
    const fx = Math.sin(d.yaw || 0), fz = Math.cos(d.yaw || 0);
    const c = sp > 1e-3 ? ((v.x || 0) * fx + (v.z || 0) * fz) / sp : 1;
    const ahead = Math.min(1, Math.max(0, (Math.abs(c) - LOCO.ahead[0]) / (LOCO.ahead[1] - LOCO.ahead[0])));
    const moving = d.anim?.key === 'loco' && sp > LOCO.still && !d.dead;
    const want = moving ? ahead : 0;
    this.w += (want - this.w) * Math.min(1, (Number.isFinite(dt) ? dt : 0) / LOCO.fade);
    if (this.w < 0.002) {
      this.w = 0;
      return 0;
    }
    // (the walk / run mix eased: his speed can drop from a run to a walk in one frame, the end of a dash)
    const kT = Math.min(1, Math.max(0, (sp - LOCO.walkRun[0]) / (LOCO.walkRun[1] - LOCO.walkRun[0])));
    this.k = this.w <= 0.01 || this.k === undefined ? kT : this.k + (kT - this.k) * Math.min(1, (Number.isFinite(dt) ? dt : 0) / LOCO.mixEase);
    const k = this.k;
    const W = set.walk, R = set.run;
    // world metres a cycle (the clip's travel at his drawn scale), mixed: the cycle turns at his speed over it
    const stride = ((1 - k) * Math.abs(W.travel) + k * Math.abs(R.travel)) * S;
    if (moving && stride > 0.05) this.u = (this.u + ((c < 0 ? -1 : 1) * dt * Math.max(sp, 0.5)) / stride + 1) % 1;
    sampleClip(W, this.u * W.dur, this.qa, this.ha);
    sampleClip(R, this.u * R.dur, this.qb, this.hb);
    for (let j = 0; j < this.qa.length; j++) this.qa[j].slerp(this.qb[j], k);
    this.ha.lerp(this.hb, k);
    layPose(d.rig, J, this.names, this.qa, this.ha, this.w, 0, keep);
    return this.w;
  }
}


/**
 * The clip time (s) at move time t for a move whose `fsClip` is { from, hits, to } (frames, 1-based) and whose
 * realised beats are A.beats: the clip's `from` at the move's start, each contact frame on its beat's impact
 * (stretched between), then on to `to` at the move's end (A.end).
 */
export function clipTimeAt(C, spec, A, t) {
  const f = (n) => (n - 1) / C.fps;
  const real = A.beats.filter((b) => !b.feint);
  const hits = spec.hits ?? [];
  let t0 = 0, c0 = f(spec.from ?? 1);
  for (let i = 0; i < real.length && i < hits.length; i++) {
    const t1 = real[i].impact, c1 = f(hits[i]);
    if (t <= t1) return c0 + (c1 - c0) * Math.max(0, Math.min(1, (t - t0) / Math.max(1e-3, t1 - t0)));
    t0 = t1;
    c0 = c1;
  }
  // the clip's recovery spread over the move's own: it is back in his stand as the move ends (no snap into the next pose)
  const cTo = f(spec.to ?? C.n), end = Number.isFinite(A.end) && A.end > t0 + 1e-3 ? A.end : t0 + (cTo - c0);
  return c0 + (cTo - c0) * Math.max(0, Math.min(1, (t - t0) / (end - t0)));
}

/**
 * The turn (rad about up, + to his left) laid on a blow's clip at clip time c, for a clip that strikes off his line
 * (`spec.turn`, the angle at the contact): none at `from`, all of it by the first contact, held to the last, eased
 * back to none by `to` (the clip's own recovery turns him back to his stance).
 */
export function clipTurnAt(C, spec, c) {
  const a = spec.turn || 0;
  if (!a) return 0;
  const f = (n) => (n - 1) / C.fps;
  const t0 = f(spec.from ?? 1), t1 = f(spec.hits[0]), t2 = f(spec.hits.at(-1)), t3 = f(spec.to ?? C.n);
  const ease = (u) => u * u * (3 - 2 * u);
  if (c <= t1) return a * ease(Math.max(0, Math.min(1, (c - t0) / Math.max(1e-3, t1 - t0))));
  if (c <= t2) return a;
  return a * (1 - ease(Math.max(0, Math.min(1, (c - t2) / Math.max(1e-3, t3 - t2)))));
}

/** The close blows of moves/tripoMoves.js: the beat's clip on the pose while the move runs. */
export class TripoAct {
  constructor(DATA) {
    const nj = DATA.TRIPO_JOINTS.length;
    this.names = DATA.TRIPO_JOINTS;
    this.raw = { human: DATA.TRIPO_HUMAN?.clips ?? {}, cyborg: DATA.TRIPO_CYBORG?.clips ?? {} };
    this.cache = new Map();
    this.nj = nj;
    this.w = 0;
    this.cur = null; // { A, C, spec }
    this.qs = this.names.map(() => new THREE.Quaternion());
    this.hip = new THREE.Vector3();
    this.t = 0;
  }

  _clip(kind, name) {
    const key = `${kind}:${name}`;
    if (!this.cache.has(key)) {
      const src = this.raw[kind]?.[name];
      this.cache.set(key, src ? decodeClip(src, this.nj) : null);
    }
    return this.cache.get(key);
  }

  /** One frame (before anything reads the joints). Returns the clip's weight. */
  step(d, J, kind, dt, fade) {
    const A = d.mode === 'act' ? d.brain?.act : null;
    const spec = A?.def?.fsClip;
    if (spec && this.cur?.A !== A) {
      const C = this._clip(kind, spec.name) ?? this._clip(kind === 'human' ? 'cyborg' : 'human', spec.name);
      this.cur = C ? { A, C, spec } : null;
    }
    const live = !!(spec && this.cur && this.cur.A === A);
    const k = Math.min(1, (Number.isFinite(dt) ? dt : 0) / (live ? fade.in : fade.out));
    this.w += ((live ? 1 : 0) - this.w) * k;
    if (!this.cur || this.w < 0.002) {
      this.w = 0;
      if (!live) this.cur = null;
      return 0;
    }
    // (a move cut short, a reaction: the last pose fades out where it stopped)
    if (live) {
      this.t = clipTimeAt(this.cur.C, this.cur.spec, A, A.t);
      sampleClip(this.cur.C, this.t, this.qs, this.hip);
      this.yaw = clipTurnAt(this.cur.C, this.cur.spec, this.t);
    }
    layPose(d.rig, J, this.names, this.qs, this.hip, this.w, 0, null, this.yaw || 0);
    return this.w;
  }
}
