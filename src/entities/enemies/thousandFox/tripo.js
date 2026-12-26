import * as THREE from 'three';
import { DIM } from '../../player/model.js';
import { lookOf } from '../duelist/lookSwitch.js';
import { copyState } from '../duelist/copyState.js';
import { gaitMarks, mixStep, clipPhase, clipLift, clipDir, clipWay } from '../duelist/clipGait.js';
import { bodyPieces } from '../duelist/bodyPieces.js';
import { anatomy } from '../duelist/anatomy.js';
import { mendRig, mendCharm } from './hands.js';

// WEN YAO ON HIS TRIPO MODEL (`?foxModel=tripo`; ADR-fox-tripo). The owner, 2026-12-05: a rigged Tripo AI model of him,
// "use the new rigging and animation, make the existing attacks and moveset look good on the new model, and turn the
// boxing and kick clips into new attacks". The owner picked it, 2026-12-05: the game's default (`?foxModel=0` today's
// figure, gear.js's h1 outfit); the headless suites build today's.
//
// THE BODY. He and his five paper selves are the hero's skeleton dressed in gear and drawn by the rigid batch (one bone
// per mesh: render/rigidBatch.js), whose glyph shaders do not skin. scripts/blender/tripo_fox.py cuts the model's mesh
// into rigid parts on the rig's joints by its own skin weights (tripoParts.js, generated: `node
// scripts/blender/build-tripo-fox.mjs`), in his own materials (bodyArt.js FOX_INK: the scarf is his facing, the jacket
// his coat, the wraps his hem, the crest his welt), so it prints in his ink-line art as the outfit did. Each bend
// (shoulder, elbow, hip, knee, ankle, neck, waist) is spread over TRIPO_NB - 1 TWEEN joints between its two joints, each
// turning a share of the child's turn (Tween, below): the skin there is cut by its weights onto those steps, as
// linear-blend skinning spreads it, so a bend folds instead of parting. The model is short in the body for the rig: this
// rig's shoulders and head joint come down to it (TRIPO_RIG; the arms' IK reads the joint where it is), the torso was drawn
// taller to meet them. The geometry is decoded once and shared by all six rigs.
//
// THE CLIPS (TripoMotion): the model's own walk and run replace the animator's gait while he walks or runs forward or back
// (by his ground speed, the cycle at his pace); a move that names a clip (`tripo` on a MOVE: moves.js TRIPO_MOVES) plays
// it over the whole move, its frames pinned to the move's beats (the contact on the impact). Everything else (his other
// moves, the guard, the reactions, the paper selves' blows) is the animator's, on this body. The clip's hips move the
// body (its step in and out), the striking limb's joints are where the hits and cues are read (fox.js _limbSeg), and the
// right fist's joint (`sword`) is kept at the end of the right forearm.

// (the owner's pick, 2026-12-05: the model is his body in the game; `?foxModel=0` brings back today's figure. The headless
// suites keep today's (no `location`), as the hero's costume and blade do: their budgets and benches are of that figure)
const HEADLESS = typeof location === 'undefined';
/** True on his Tripo model: the game's default, `?foxModel=0` today's figure (read when a rig is built and when the
 *  module loads). */
export const foxTripo = () => lookOf('foxModel', HEADLESS ? '0' : 'tripo') === 'tripo';
// (the parts, ~0.8 MB, loaded only when asked for)
const T = foxTripo() ? await import('./tripoParts.js') : null;
/** The generated tables (null without the switch). */
export const TRIPO = T;
// (his hands and what else of the model is mended, ~0.1 MB: hands.js; only on a page loaded with the drawn body's poses on)
const MEND = T && (anatomy().poses || anatomy().selves) ? await import('./tripoMend.js') : null;

// ---------------------------------------------------------------- the parts
const GEO = new Map();
const bytes = (s) => {
  const b = atob(s), a = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
  return a;
};
const scaled = (a, k) => {
  const f = new Float32Array(a.length);
  for (let i = 0; i < a.length; i++) f[i] = a[i] * k;
  return f;
};
/** A packed part as a geometry with the hero's attributes (heroGeo.js partGeometry's decoding). */
function decode(P) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(scaled(new Int16Array(bytes(P.p).buffer), 1 / 8192), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(scaled(new Int8Array(bytes(P.nrm).buffer), 1 / 127), 3));
  g.setAttribute('aGUV', new THREE.BufferAttribute(scaled(new Int16Array(bytes(P.uv).buffer), 1 / 8192), 2));
  g.setAttribute('aPart', new THREE.BufferAttribute(scaled(bytes(P.k), 1 / 200), 1));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes(P.i).buffer), 1));
  g.computeBoundingSphere();
  return g;
}
/** Part `key`, decoded once. */
function geo(key) {
  let g = GEO.get(key);
  if (!g) GEO.set(key, (g = decode(T.TRIPO_PARTS[key])));
  return g;
}

const QI = new THREE.Quaternion();
const V1 = new THREE.Vector3(1, 1, 1);
/** A joint between `src`'s parent and `src`: at src's place, turned `t` of src's own turn (and scale). Self-posing:
 *  every matrix update (the animator's, the batch's) reads src first, so it is never a frame behind. */
class Tween extends THREE.Object3D {
  constructor(src, t) {
    super();
    this.src = src;
    this.t = t;
    this.lies = false; // (hands.js show: the sleeves' bands, on the drawn body)
  }

  updateMatrix() {
    const s = this.src;
    this.position.copy(s.position);
    this.quaternion.slerpQuaternions(QI, s.quaternion, this.t);
    this.scale.copy(V1).lerp(s.scale, this.t);
    super.updateMatrix();
    if (this.lies) lie(this.matrix.elements, s.quaternion, this.t);
  }
}
/**
 * A sleeve's band over the shoulder, into its matrix `e`. Turned its share `t` of the arm's turn `q` it stands out from the joint like
 * a petal, and with the arm overhead the bands are a torn ruff round his neck. Skin between two bones is their two places blended:
 * its turn stays near the nearer bone's and it draws in to the joint. So does this: the turn whole, and as much of the drawing in as
 * keeps the side of his jacket covered (a third of it), all of it as the arm goes up past level.
 */
function lie(e, q, t) {
  const w = Math.min(1, Math.abs(q.w)), n = Math.sqrt(1 - w * w);
  if (n < 1e-3) return;
  const g = (q.w < 0 ? -1 : 1) / n, x = q.x * g, y = q.y * g, z = q.z * g, turn = 2 * Math.acos(w);
  const c = 1 - t + t * Math.cos(turn), s = t * Math.sin(turn), l = Math.hypot(c, s), u = Math.min(1, Math.max(0, (turn - 1.9) / 0.9));
  const r = (1 + (l - 1) * (0.35 + 0.65 * u * u * (3 - 2 * u))) / l, C = r * c, S = r * s, D = 1 - C;
  e[0] = C + D * x * x;
  e[1] = D * x * y + S * z;
  e[2] = D * x * z - S * y;
  e[4] = D * x * y - S * z;
  e[5] = C + D * y * y;
  e[6] = D * y * z + S * x;
  e[8] = D * x * z + S * y;
  e[9] = D * y * z - S * x;
  e[10] = C + D * z * z;
}

/** The rig joint named `j` ('pelvis', 'upperR', 'shinL' ...) on skeleton `k`. */
function jointOf(k, j) {
  if (k[j]?.isObject3D) return k[j];
  const s = j.slice(-1), n = j.slice(0, -1);
  if (n === 'upper' || n === 'fore') return k.arms[s][n];
  return k.legs[s]?.[n] ?? null;
}

/**
 * The model on a rig (gear.js `opted`, every slot of his set): the head slot clears the base head (the skull, the jaw,
 * the ears and the eyes model.js always builds) and moves the head joint down to the model's neck; the chest slot moves
 * the shoulders and hangs every part, each on its joint or a tween of its bend; the others hang nothing.
 */
export function buildTripoSlot(ctx) {
  if (!T) return undefined;
  const R = T.TRIPO_RIG;
  if (ctx.slot === 'head') {
    for (const m of [...ctx.head.children]) if (m.isMesh) ctx.head.remove(m);
    ctx.head.position.set(R.neck[0], R.neck[1], R.neck[2]);
    return undefined;
  }
  if (ctx.slot !== 'chest') return undefined;
  const sh = R.shoulder;
  ctx.arms.R.upper.position.set(-sh[0], sh[1], sh[2]);
  ctx.arms.L.upper.position.set(sh[0], sh[1], sh[2]);
  const tw = new Map();
  const at = (j) => {
    if (!j.startsWith('tw')) return jointOf(ctx, j);
    let o = tw.get(j);
    if (o) return o;
    const [k, a, b] = j.slice(2).split('_');
    o = new Tween(jointOf(ctx, b), Number(k) / T.TRIPO_NB);
    o.rotation.order = 'YXZ';
    if (ctx.slot) o.userData.slot = ctx.slot;
    jointOf(ctx, a).add(o);
    tw.set(j, o);
    return o;
  };
  const made = new Map();
  for (const key of Object.keys(T.TRIPO_PARTS)) {
    const [j, mat] = key.split('.');
    const parent = at(j);
    if (parent) made.set(key, ctx.mesh(parent, geo(key), ctx.M[mat] ?? ctx.M.coat));
  }
  return MEND ? mendRig(ctx, MEND, { made, at, decode, bytes }) : undefined;
}

/** The charm that hung on the tail the mended model has not (`joint`: the lower half of the one in its place): its meshes. */
export const tripoCharm = (ctx, joint) => (MEND ? mendCharm(ctx, MEND, joint, decode) : []);

// ---------------------------------------------------------------- the clips
const CLIPS = new Map();
/** Clip `name` decoded once: { n, dur, speed, q: Float32Array (frames x joints x 4), hip: Float32Array (frames x 3) }. */
export function clipOf(name) {
  if (!T) return null;
  let C = CLIPS.get(name);
  if (C !== undefined) return C;
  const D = T.TRIPO_CLIPS[name];
  if (!D) {
    CLIPS.set(name, null);
    return null;
  }
  const q = new Int16Array(bytes(D.q).buffer), h = new Int16Array(bytes(D.hip).buffer);
  C = { name, n: D.n, dur: D.dur, speed: D.speed, q: scaled(q, 1 / 32767), hip: scaled(h, 1 / 8192), nj: T.TRIPO_CLIP_JOINTS.length };
  // (each frame's quaternions normalised, and kept on one hemisphere from frame to frame: slerp then takes the short way)
  for (let f = 0; f < C.n; f++) {
    for (let j = 0; j < C.nj; j++) {
      const o = (f * C.nj + j) * 4, Q = C.q;
      const l = Math.hypot(Q[o], Q[o + 1], Q[o + 2], Q[o + 3]) || 1;
      for (let i = 0; i < 4; i++) Q[o + i] /= l;
    }
  }
  CLIPS.set(name, C);
  return C;
}

/** Clip time (s) → a frame position; `loop`: wrapped, else held at the ends. */
const frameAt = (C, s, loop) => {
  const x = (s / C.dur) * (loop ? C.n : C.n - 1);
  if (loop) return ((x % C.n) + C.n) % C.n;
  return Math.min(C.n - 1, Math.max(0, x));
};

const _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _qy = new THREE.Quaternion(), _x = new THREE.Vector3(1, 0, 0), _y = new THREE.Vector3(0, 1, 0);
const _v = new THREE.Vector3(), _m = new THREE.Matrix4(), _h = new THREE.Vector3(), _h0 = new THREE.Vector3(), _h2 = new THREE.Vector3();
const _rx = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2); // forearm -Y → the fist's +Z
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Joint j's local turn in clip C at frame position x (blended between its two frames) into `out`. */
function sampleQ(C, x, j, loop, out) {
  const f0 = Math.floor(x), f1 = loop ? (f0 + 1) % C.n : Math.min(C.n - 1, f0 + 1), t = x - f0;
  const a = (f0 * C.nj + j) * 4, b = (f1 * C.nj + j) * 4, Q = C.q;
  _qa.set(Q[a], Q[a + 1], Q[a + 2], Q[a + 3]);
  _qb.set(Q[b], Q[b + 1], Q[b + 2], Q[b + 3]);
  return out.slerpQuaternions(_qa, _qb, t);
}
function sampleHip(C, x, loop, out) {
  const f0 = Math.floor(x), f1 = loop ? (f0 + 1) % C.n : Math.min(C.n - 1, f0 + 1), t = x - f0, H = C.hip;
  return out.set(H[f0 * 3] + (H[f1 * 3] - H[f0 * 3]) * t, H[f0 * 3 + 1] + (H[f1 * 3 + 1] - H[f0 * 3 + 1]) * t, H[f0 * 3 + 2] + (H[f1 * 3 + 2] - H[f0 * 3 + 2]) * t);
}

/** How long a move's clip takes to go when the move is cut short (s; TripoMotion._leave). */
const GONE = 0.16;

/** THE CLIPS OF THE BODY HE IS DRAWN WITH (`?anatomy=poses`; ADR-boss-anatomy): the same clips on the same contacts, on a clock of
 *  their own between them, by clip. `runs`: keys [beat, u, clip s, + s] as a move's (`+ s`: that much later); `from` [beat, u, + s] cuts
 *  over to the next run, `over` s long. `fade`: how long the clip comes in (s). The fight's keys after a contact stand on its lit frames,
 *  0.06 s for a third of a second of film: arm, leg and trunk fell in on him as the blow landed.
 *  box1: its man is on the tips of his toes from end to end, and his ankles stand as low as on a flat foot: `feet` (rad, right and left)
 *  brings the toes up again. The front heel was a hand over the floor with the jab in your face.
 *  box2: he throws a right at nobody between the hook and the cross (clip 1.6 .. 1.95). It is passed by: he is wound up the same
 *  way before it and after. round: the knee is up and folded before the shin goes, and the shin goes in 0.13 s. */
const OWN_CLOCK = {
  box1: { fade: 0.2, feet: [0.35, 0.37], runs: [{ sink: 0.03, keys: [[0, 0, 0.0], [0, 0.7, 0.34], [0, 1, 0.58], [0, 1, 0.73, 0.15], [0, 1, 0.94, 0.27], ['rec', 1, 1.75]] }] },
  box2: {
    fade: 0.3,
    runs: [
      { keys: [[0, 0, 0.4], [0, 0.72, 1.2], [0, 1, 1.5], [0, 1, 1.57, 0.08], [0, 1, 1.6, 0.2]] },
      { from: [0, 1, 0.09], over: 0.13, sink: 0.03, keys: [[0, 1, 1.94, 0.09], [1, 0.62, 2.07], [1, 1, 2.27], [1, 1, 2.42, 0.2], ['rec', 1, 2.79]] },
    ],
  },
  round: { fade: 0.2, runs: [{ keys: [[0, 0, 0.95], [0, 0.4, 1.22], [0, 0.7, 1.44], [0, 0.86, 1.51], [0, 1, 1.67], [0, 1, 1.77, 0.1], [0, 1, 1.92, 0.25], [0, 1, 2.12, 0.44], ['rec', 1, 2.35]] }] },
  kick2: { fade: 0.18, runs: [{ keys: [[0, 0, 0.0], [0, 0.56, 0.42], [0, 1, 0.86], [0, 1, 1.08, 0.23], ['rec', 0.9, 1.36], ['rec', 1, 1.38]] }] },
};

/** The walk below WALK_RUN[0] m/s, the run above [1]; how fast the clip comes in and goes; the share of the gait shown by
 *  how straight forward (or back) he moves (a strafe stays the animator's: the clips only walk ahead). */
export const TRIPO_MOTION = Object.freeze({ walkRun: [1.7, 3.4], fade: 0.15, mixFade: 0.25, minSpeed: 0.35, straight: [0.55, 0.85], attackFade: [0.12, 0.3] });

const BENT = 0.17; // rad: what an elbow of the clips keeps on the drawn body (one of them flings an arm out dead straight)
function bent(fore) {
  _v.set(0, -1, 0).applyQuaternion(fore.quaternion);
  const at = Math.acos(Math.min(1, Math.max(-1, -_v.y)));
  if (at < 1e-3 || at >= BENT) return;
  _v.set(-_v.z, 0, _v.x).normalize();
  fore.quaternion.premultiply(_qb.setFromAxisAngle(_v, BENT - at));
}

/**
 * The model's clips over the animator's pose, on one rig (his or a paper self's). `host` (his duelist, or null for a
 * self) answers which move clip plays now (moveNow, below).
 */
export class TripoMotion {
  constructor(rig, pilot, host = null) {
    this.rig = rig;
    this.pilot = pilot;
    this.host = host;
    this.joints = T ? T.TRIPO_CLIP_JOINTS.map((j) => jointOf(rig, j)) : [];
    this.walk = clipOf('walk');
    this.run = clipOf('run');
    this.marks = null; // where its feet land (duelist/clipGait.js; the drawn body's)
    this.u = 0; // the gait's phase, 0..1
    this.wLoco = 0;
    this.dir = 1; // +1 forward, -1 back
    this.last = null; // the move clip state of the last frame
    this.wMove = 0;
    this.k = 0; // the walk / run mix, eased (a stop from a run must not swap the clip in one frame)
    this.left = { C: null, t: 0, t0: 0, w: 0, yaw: 0, k: 0 }; // a move's clip that was broken off, on its way out
    this.went = -1; // s (0 and up) his strike goes on in the frame it is turned in: the body he is drawn with (duelist/drawnClock.js cut)
    this.pace = this.was = this.at = 0; // … the clip's s to one of the move's, and where both were
  }

  /** A move cut short (the next one starts, he is staggered) takes its clip with it: with `?bossBody=joins` the pose it
   *  was drawn in fades out over GONE s; before, a kick's foot was on the floor a frame later. How much of it is left. */
  _leave(mv, dt) {
    const L = this.left, was = this.last;
    if (dt > 0) { // (0: a pose looked at, not a frame)
      this.last = mv;
      if (was && was !== mv && was.w > 0.05) {
        const R = this.host.brain?.react?.kind, turned = this.went >= 0;
        L.k = bodyPieces().joins && (!R || R === 'stagger' || turned) ? 1 : 0; // (a guard, a clash: his pose is on your blade at once)
        if (L.k > 0) Object.assign(L, was);
        if (turned) L.t += this.went * this.pace;
      } else L.k = Math.max(0, L.k - dt / GONE);
      this.went = -1;
      if (mv) {
        const by = this.pilot.animT - this.at;
        if (was === mv && by > 1e-4) this.pace = Math.max(0, mv.t - this.was) / by;
        this.was = mv.t;
        this.at = this.pilot.animT;
      }
    }
    return L.k > 0 ? L.w * smooth(0, 1, L.k) : 0;
  }

  /** After the animator's pose (installed on its update). */
  step(anim, dt, updateWorld) {
    if (!T) return;
    const r = this.rig, pl = this.pilot;
    const mv = this.host ? moveNow(this.host, anim) : null;
    const gone = this.host ? this._leave(mv, dt) : 0;
    // ---- the gait
    const g = pl?.groundVel, sp = g ? Math.hypot(g.x || 0, g.z || 0) : 0;
    const yaw = Number.isFinite(pl?.yaw) ? pl.yaw : r.root.rotation.y;
    const fwd = sp > 1e-3 ? ((g.x || 0) * Math.sin(yaw) + (g.z || 0) * Math.cos(yaw)) / sp : 0;
    const M = TRIPO_MOTION;
    // (turning about, forward to back: the clip goes out first and comes in again the other way round. Run backward at once it threw a leg; and
    // forward, for a way that is behind him by then, it swung his hips right round over the foot he stood on)
    const dir = clipDir(anim, fwd < 0), over = !!anim.pieces?.walk && ((dir !== this.dir && this.wLoco > 0.05) || dir * fwd < 0);
    const loco = !over && !mv && anim.key === 'loco' && sp > M.minSpeed ? smooth(M.straight[0], M.straight[1], Math.abs(fwd)) : 0;
    if (dt > 0) this.wLoco += (loco - this.wLoco) * Math.min(1, dt / (over ? 0.04 : M.fade));
    if (loco > 0.01) this.dir = dir;
    const wm = mv ? mv.w : 0;
    anim.clipGoes = this.wLoco;
    anim.clipMove = Math.max(wm, gone * (1 - wm));
    if (this.wLoco < 0.003 && wm < 0.003 && gone < 0.003) {
      this.wLoco = Math.max(0, this.wLoco);
      return;
    }
    const W = this.walk, Rn = this.run;
    const kT = smooth(M.walkRun[0], M.walkRun[1], sp);
    if (dt > 0) this.k += (kT - this.k) * Math.min(1, dt / M.mixFade);
    const k = this.k;
    // (the body he is drawn with, `?anatomy=walk`: the clip on that animator's own stride, going the way he goes)
    const own = !!anim.pieces?.walk && !!W && !!Rn;
    if (own) {
      this.marks ??= [W, Rn].map((C) => gaitMarks(anim, (j, u, q) => sampleQ(C, frameAt(C, u * C.dur, true), T.TRIPO_CLIP_JOINTS.indexOf(j), true, q), (u) => sampleHip(C, frameAt(C, u * C.dur, true), true, _h).y));
      mixStep(anim.clipStep, this.marks[0], this.marks[1], k);
    }
    if (W && Rn && dt > 0 && loco > 0) {
      const stride = (1 - k) * W.speed * W.dur + k * Rn.speed * Rn.dur;
      if (stride > 0.05) this.u = (((this.u + (this.dir * dt * Math.max(sp, 0.4)) / stride) % 1) + 1) % 1;
    }
    // ---- the joints: the gait over the pose, then the move's clip over that
    const wl = this.wLoco * (1 - wm);
    if (wl > 0.003 && W && Rn) {
      const uw = own ? clipPhase(this.marks[0], anim, this.dir) : this.u, ur = own ? clipPhase(this.marks[1], anim, this.dir) : this.u;
      const xw = frameAt(W, uw * W.dur, true), xr = frameAt(Rn, ur * Rn.dur, true);
      for (let j = 0; j < this.joints.length; j++) {
        const J = this.joints[j];
        if (!J) continue;
        sampleQ(W, xw, j, true, _q1);
        sampleQ(Rn, xr, j, true, _q2);
        J.quaternion.slerp(_q1.slerp(_q2, k), wl);
      }
      sampleHip(W, xw, true, _h);
      sampleHip(Rn, xr, true, _h2);
      _h.lerp(_h2, k);
      r.body.rotation.x *= 1 - wl;
      r.body.rotation.z *= 1 - wl;
      r.body.position.y += (DIM.pivot + _h.y - r.body.position.y) * wl;
      r.body.position.x += (_h.x - r.body.position.x) * wl;
      if (own) {
        r.body.position.y += (clipLift(this.marks[0], uw) * (1 - k) + clipLift(this.marks[1], ur) * k) * wl;
        clipWay(r, anim, wl, this.dir);
      }
    }
    if (gone > 0.003) this._lay(this.left, gone * (1 - wm));
    if (wm > 0.003) {
      if (mv.was) this._lay(mv.was, wm);
      this._lay(mv, mv.was ? wm * mv.k : wm);
      if (anim.pieces?.arms) bent(r.arms.R.fore), bent(r.arms.L.fore);
    }
    // ---- the right fist's joint at the right forearm's end, along it (the hits and cues read it: fox.js _limbSeg)
    const w = Math.max(wl, wm, gone);
    anim.clipLegs = w;
    r.body.updateMatrixWorld(true);
    const fore = r.arms.R.fore;
    _m.copy(r.body.matrixWorld).invert().multiply(fore.matrixWorld);
    _v.set(0, -DIM.foreArm, 0).applyMatrix4(_m);
    r.sword.position.lerp(_v, w);
    _qb.setFromRotationMatrix(_m).multiply(_rx);
    r.sword.quaternion.slerp(_qb, w);
    if (updateWorld) r.root.updateMatrixWorld(true);
    else r.body.updateMatrixWorld(true);
  }

  /** A move's clip (moveNow's state) over the pose, by `w`. */
  _lay(mv, w) {
    const r = this.rig, C = mv.C, x = frameAt(C, mv.t, false);
    for (let j = 0; j < this.joints.length; j++) {
      const J = this.joints[j];
      if (!J) continue;
      sampleQ(C, x, j, false, _q1);
      if (mv.feet && (J === r.legs.R.foot || J === r.legs.L.foot)) _q1.multiply(_qb.setFromAxisAngle(_x, -mv.feet[J === r.legs.R.foot ? 0 : 1]));
      J.quaternion.slerp(_q1, w);
    }
    // the body: the clip's hips (from where they stood at its first key), turned by its heading; the animator's lean
    // and heading faded out under it
    sampleHip(C, x, false, _h);
    sampleHip(C, frameAt(C, mv.t0, false), false, _h0);
    _h.x -= _h0.x;
    _h.z -= _h0.z;
    const c = Math.cos(mv.yaw), s = Math.sin(mv.yaw);
    const hx = _h.x * c + _h.z * s, hz = -_h.x * s + _h.z * c;
    _qy.setFromAxisAngle(_y, mv.yaw);
    r.body.quaternion.slerp(_qy, w);
    r.body.position.x += (hx - r.body.position.x) * w;
    r.body.position.z += (hz - r.body.position.z) * w;
    r.body.position.y += (DIM.pivot + _h.y - (mv.sink ?? 0) - r.body.position.y) * w; // (sink: the drawn body's, on to a foot the clip left in the air)
  }
}

/**
 * The move clip his duelist plays now, or null: { C, t (clip s), t0 (its first key's clip s), w (0..1), yaw (rad) }. A
 * move names it with `tripo: { clip, keys: [[beat, u, clipS] ...], yaw? }` (moves.js TRIPO_MOVES): `beat` a beat's index
 * in the move (u its phase: 0 the windup's start, its cock, 1 the impact, past 1 the follow-through; realise.js `at`) or
 * 'rec' (u the share of the recovery); between keys the clip runs straight. The time is the animator's clip time
 * (pilot.animT), so the CONTACT pin and parryContact's step back show the clip where they show the pose.
 */
export function moveNow(d, anim) {
  const a = d?.brain?.act;
  if (!a || d.mode !== 'act' || !a.def?.tripo) return null;
  let m = a._tripo;
  if (m === undefined) m = a._tripo = mapOf(a);
  if (!m) return null;
  const t = Number.isFinite(d.pilot?.animT) ? d.pilot.animT : a.t;
  if (anim?.pieces?.poses) {
    const own = (a._tripoOwn ??= { of: ownOf(a, m) }).of;
    if (own) return ownNow(own, t);
  }
  const s = clipAt(m, t);
  const K = m.keys;
  const F = TRIPO_MOTION.attackFade;
  const tEnd = K[K.length - 1][0];
  // (in over the move's first frames, out by its last key: past the act the duelist is no longer acting)
  const w = Math.min(smooth(0, F[0], t), 1 - smooth(tEnd - F[1], tEnd, t));
  if (w <= 0) return null;
  const st = (m.st ??= { C: m.C, t: 0, t0: K[0][1], w: 0, yaw: 0, feet: null });
  st.t = s;
  st.w = w;
  st.yaw = m.yaw * smooth(K[0][0], K[1][0], t); // (turned onto you through the windup, not at its first frame)
  return st;
}

/** The clip's second at `t` s into the move. */
function clipAt(m, t) {
  const K = m.keys, S = m.slope;
  if (t <= K[0][0]) return K[0][1];
  if (t >= K[K.length - 1][0]) return K[K.length - 1][1];
  // (a monotone cubic through the keys: the clip's pace eases from one span to the next instead of jumping at a key)
  let i = 1;
  while (i < K.length - 1 && K[i][0] < t) i++;
  const [ta, sa] = K[i - 1], [tb, sb] = K[i], h = Math.max(1e-6, tb - ta), u = (t - ta) / h, u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * sa + (u3 - 2 * u2 + u) * h * S[i - 1] + (-2 * u3 + 3 * u2) * sb + (u3 - u2) * h * S[i];
}

/** The time in the move of a key [beat | 'rec', u, , + s]; null: this phase plays no such beat. */
function timeOf(a, bi, u, more = 0) {
  if (bi === 'rec') return a.recoveryStart + u * Math.max(0, a.end - a.recoveryStart) + more;
  const b = a.beats.find((x) => x.index === bi);
  return b ? b.at(u) + more : null;
}

/** A realised move's clip map on the drawn body's own clock (OWN_CLOCK), beside the fight's `m`. */
function ownOf(a, m) {
  const O = OWN_CLOCK[a.def.tripo.clip];
  if (!O || !m) return null;
  const runs = [];
  for (const R of O.runs) {
    const from = R.from ? timeOf(a, ...R.from) : -Infinity, q = mapOf(a, R.keys);
    if (from !== null && q) runs.push({ ...q, from, over: R.over ?? 0.1, sink: R.sink ?? 0 });
  }
  if (!runs.length) return null;
  const st = () => ({ C: m.C, t: 0, t0: runs[0].keys[0][1], w: 0, yaw: 0, was: null, k: 1, sink: 0, feet: O.feet ?? null });
  return { runs, fade: O.fade, end: runs[runs.length - 1].keys.at(-1)[0], yaw: m.yaw, turn: [m.keys[0][0], m.keys[1][0]], st: st(), was: st() };
}
/** … and where it stands at `t` (moveNow's state; `was`: the run it cuts from, `k` how far over it is). */
function ownNow(o, t) {
  const w = Math.min(smooth(0, o.fade, t), 1 - smooth(o.end - TRIPO_MOTION.attackFade[1], o.end, t));
  if (w <= 0) return null;
  let i = o.runs.length - 1;
  while (i > 0 && t < o.runs[i].from) i--;
  const { st, was } = o, R = o.runs[i], k = i > 0 ? smooth(0, R.over, t - R.from) : 1;
  st.t = clipAt(R, t);
  st.w = w;
  st.k = k;
  st.yaw = o.yaw * smooth(o.turn[0], o.turn[1], t);
  st.sink = R.sink;
  st.was = null;
  if (k < 1) {
    was.t = clipAt(o.runs[i - 1], t);
    was.yaw = st.yaw;
    was.sink = o.runs[i - 1].sink;
    st.was = was;
  }
  return st;
}

/** A realised move's clip map: its keys in act time. */
function mapOf(a, own = null) {
  const D = a.def.tripo, C = clipOf(D.clip);
  if (!C) return null;
  const keys = [];
  for (const [bi, u, cs, more] of own ?? D.keys) {
    const t = timeOf(a, bi, u, more);
    if (t !== null) keys.push([t, cs]);
  }
  if (keys.length < 2) return null;
  keys.sort((x, y) => x[0] - y[0]);
  // the slopes (Fritsch-Butland: the harmonic mean of the spans' paces, 0 where they turn), so the cubic never runs back
  const n = keys.length, dd = [], slope = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) dd.push((keys[i + 1][1] - keys[i][1]) / Math.max(1e-6, keys[i + 1][0] - keys[i][0]));
  slope[0] = dd[0];
  slope[n - 1] = dd[n - 2];
  for (let i = 1; i < n - 1; i++) slope[i] = dd[i - 1] * dd[i] > 0 ? 2 / (1 / dd[i - 1] + 1 / dd[i]) : 0;
  return { C, keys, slope, yaw: D.yaw ?? 0 };
}

/** The clips on an animator (his rig, or a paper self's): its update, then the clip's. */
export function installTripo(anim, rig, pilot, host = null) {
  if (!T || !anim || anim._tripo) return null;
  const motion = new TripoMotion(rig, pilot, host);
  const orig = anim.update;
  // (the animator resets the body, pelvis, spine and head each frame, never the chest: a clip's chest turn would stay on
  // after the clip, and the next overlay would blend from it. Its rest is put back before the animator runs)
  const chestRest = rig.chest ? rig.chest.quaternion.clone() : null;
  anim.update = function update(dt, updateWorld = true, ...rest) {
    if (chestRest) rig.chest.quaternion.copy(chestRest);
    const r = orig.call(this, dt, updateWorld, ...rest);
    motion.step(this, dt, updateWorld);
    return r;
  };
  anim._tripo = motion;
  motion.chestRest = chestRest;
  return motion;
}

const OWN = new Set(['rig', 'pilot', 'host', 'chestRest']);
/** The same clips over the animator he is drawn with (duelist/drawnBody.js `D`), from where `d`'s own are. */
export function overTripo(D, d) {
  const from = d.anim._tripo;
  if (!from) return;
  if (from.chestRest) d.rig.chest.quaternion.copy(from.chestRest);
  copyState(installTripo(D.B, d.rig, D.pilot, D.view), from, OWN);
}
