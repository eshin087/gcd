import * as THREE from 'three';
import { DIM } from '../../player/model.js';
import { halTripoNow, halTripoParts, halClipsPlay } from './tripo.js';

// THE TRIPO MODEL'S OWN WALK AND RUN, ON HALCYON (`?halModel=tripo`; ADR-hal-tripo; after the hero's tripoClip.js).
// tripo_halcyon.py (6) turns each clip, frame by frame, onto the rig's joints (HAL_TRIPO_CLIPS). He is a flier: between his
// moves he hovers (flight.js, 0.5 m up, the legs hung), and his feet touch the floor only when the hero put him there. So
// the clips play only where he moves ON the floor: his root under `floorY` m, in footwork, faster than `minSpeed` m/s;
// then they replace the game's pose on the body, the legs and the arms, faded in and out over FADE s (the walk below
// WALK_RUN[0] m/s, the run above [1], mixed between; the cycle at his speed over the clip's own, so the feet keep pace).
// The fist on the sword joint keeps its hold on the forearm. Everything in the air stays the game's own animation.
// STANDING on the floor (`?halLand=a` lands him between moves: flight.js land), slower than `minSpeed`: his legs ease to
// the rig's rest (straight, the feet under him) and his body upright over STAND s; his arms and head keep the game's
// pose (his hover's legs hang and draw a knee up: on the floor they went through it).
// HIS BOXING AND KICKS (`?halClips=a`, the owner's "yes, try them", 2026-12-05): Tian Lei's model's five fighting clips,
// baked onto the same rig (tripo_halcyon.py --clips-from), played over the beats that name one (`clip`, moves.js
// HAL_CLIP_MOVES): the windup maps the clip's frames onto the beat's windup, the contact frame on the impact.
// Called from his kit's dress (halcyon.js), after the animator's pose and the cape's spring, before the skin.
const FADE = 0.2;
const STAND = 0.25;
const WALK_RUN = [2.2, 3.6];
const GATE = Object.freeze({ floorY: 0.15, minSpeed: 0.4 });

let CLIPS = null, CJ = null, ATTACKS = null;
/** The attack clips by name, once they are read (null before): { n, dur, frames: [{ q (HAL_TRIPO_JOINTS), hip }] } (clipGround.js). */
export const attackClips = () => ATTACKS;

function decode(C) {
  const bytes = (s) => {
    const b = atob(s), a = new Uint8Array(b.length);
    for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
    return a;
  };
  const q = new Int16Array(bytes(C.q).buffer), h = new Int16Array(bytes(C.hip).buffer);
  const nj = CJ.length;
  const frames = [];
  for (let f = 0; f < C.n; f++) {
    const qs = [];
    for (let j = 0; j < nj; j++) {
      const o = (f * nj + j) * 4;
      qs.push(new THREE.Quaternion(q[o] / 32767, q[o + 1] / 32767, q[o + 2] / 32767, q[o + 3] / 32767).normalize());
    }
    frames.push({ q: qs, hip: new THREE.Vector3(h[f * 3] / 8192, h[f * 3 + 1] / 8192, h[f * 3 + 2] / 8192) });
  }
  return { n: C.n, dur: C.dur, speed: C.speed, frames };
}

const _ID = new THREE.Quaternion(), _qy = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0);
const _qa = new THREE.Quaternion(), _qf = new THREE.Quaternion(), _qw = new THREE.Quaternion(), _v = new THREE.Vector3(), _h = new THREE.Vector3(), _h2 = new THREE.Vector3();

/** The right forearm's turn in the body joint's space (the sword joint's own space), into q. */
function foreInBody(r, q) {
  return q.copy(r.pelvis.quaternion).multiply(r.spine.quaternion).multiply(r.chest.quaternion).multiply(r.arms.R.upper.quaternion).multiply(r.arms.R.fore.quaternion);
}

export class HalTripoClip {
  /** For Halcyon wearing the Tripo model, else null. */
  static for(d) {
    if (!halTripoNow() || !d?.rig?.root?.userData?.halSkin) return null;
    return new HalTripoClip(d.rig);
  }

  /** Another of the same (the body he is drawn with, duelist/drawnBody.js), from where `C` is; none without one. */
  static over(C) {
    if (!C) return null;
    const T = new HalTripoClip(C.rig);
    for (const k of ['u', 'w', 'ws', 'pa']) T[k] = C[k];
    return T;
  }

  constructor(rig) {
    this.rig = rig;
    this.u = 0; // the cycle's phase, 0..1
    this.w = 0; // how much of the clip is shown
    this.ws = 0; // how much of the stand is shown
    this.pa = 0; // the attack clip's ramp
    this.atk = null;
    this.attacks = null; // the attack clips (`?halClips=a`), by name
    this.ready = false;
    halTripoParts().then((m) => {
      if (!m) return;
      CJ = m.HAL_TRIPO_JOINTS;
      CLIPS ??= { walk: m.HAL_TRIPO_CLIPS?.walk && decode(m.HAL_TRIPO_CLIPS.walk), run: m.HAL_TRIPO_CLIPS?.run && decode(m.HAL_TRIPO_CLIPS.run) };
      const r = rig;
      this.joints = CJ.map((j) =>
        j === 'pelvis' || j === 'spine' || j === 'chest' || j === 'head' ? r[j]
          : j.startsWith('upper') ? r.arms[j.slice(-1)].upper
            : j.startsWith('fore') ? r.arms[j.slice(-1)].fore
              : r.legs[j.slice(-1)][j.slice(0, -1)]);
      this.legs = CJ.map((j) => /^(thigh|shin|foot)/.test(j));
      this.qa = CJ.map(() => new THREE.Quaternion());
      this.qb = CJ.map(() => new THREE.Quaternion());
      if (halClipsPlay()) {
        ATTACKS ??= Object.fromEntries(Object.entries(m.HAL_TRIPO_CLIPS ?? {}).filter(([, C]) => C.loop === false).map(([k, C]) => [k, decode(C)]));
        this.attacks = ATTACKS;
      }
      this.ready = !!(CLIPS.walk && CLIPS.run);
    });
  }

  _sample(C, u, out, hip) {
    const x = (((u % 1) + 1) % 1) * C.n, f0 = Math.floor(x) % C.n, f1 = (f0 + 1) % C.n, t = x - Math.floor(x);
    const A = C.frames[f0], B = C.frames[f1];
    for (let j = 0; j < out.length; j++) out[j].slerpQuaternions(A.q[j], B.q[j], t);
    hip.lerpVectors(A.hip, B.hip, t);
  }

  /** On the floor and still: the legs to the rig's rest, the body upright (by `k`). */
  _stand(k) {
    const r = this.rig;
    for (let j = 0; j < this.joints.length; j++) if (this.legs[j]) this.joints[j].quaternion.slerp(_ID, k);
    r.body.rotation.x *= 1 - k;
    r.body.rotation.z *= 1 - k;
    r.body.position.y += (DIM.pivot - r.body.position.y) * k;
  }

  /** Whether the clip should play this frame, and at what speed (m/s). */
  _gate(d) {
    const g = d.pilot?.groundVel, sp = g ? Math.hypot(g.x || 0, g.z || 0) : 0;
    const on = d.mode === 'foot' && d.position.y < GATE.floorY && sp > GATE.minSpeed;
    return on ? sp : 0;
  }

  step(d, dt) {
    if (!this.ready || !(dt > 0)) return;
    // 1. an attack clip (`?halClips=a`): the beat this frame marked `clip` (each weight a smoothstep ramp: no kick in the
    // joints' speed as a clip comes in or goes)
    const A = this.attacks ? this._attackNow(d) : null;
    this.pa = Math.min(1, Math.max(0, this.pa + (A ? dt : -dt) / FADE));
    const wa = this.pa * this.pa * (3 - 2 * this.pa);
    if (A) this.atk = A;
    // 2. standing and walking on the floor
    // (`?halTouch=a|b`, touch.js: on his feet in footwork the game's own stride carries him, which knows which way he
    // goes; this walk only goes forward, and he circles)
    const own = d.mode === 'foot' && !!d.pilot?.touch;
    const sp = own ? 0 : this._gate(d);
    const still = !own && !(sp > 0) && (d.mode === 'foot' || !!d.flight?.landed) && d.position.y < GATE.floorY;
    this.ws += ((still ? 1 : 0) - this.ws) * Math.min(1, dt / STAND);
    if (this.ws < 0.002) this.ws = 0;
    else this._stand(this.ws * (1 - wa));
    this.w += ((sp > 0 ? 1 : 0) - this.w) * Math.min(1, dt / FADE);
    if (this.w < 0.002) this.w = 0;
    else this._walk(sp, dt, this.w * (1 - wa));
    if (wa > 0.002 && this.atk) this._attack(this.atk, wa);
    else this.atk = null;
    if (this.ws > 0 || this.w > 0 || this.atk) this.rig.root.updateMatrixWorld(true);
  }

  /** The walk and run, mixed by speed, at weight w. */
  _walk(sp, dt, w) {
    const W = CLIPS.walk, R = CLIPS.run;
    const k = Math.min(1, Math.max(0, (sp - WALK_RUN[0]) / (WALK_RUN[1] - WALK_RUN[0])));
    const stride = (1 - k) * W.speed * W.dur + k * R.speed * R.dur;
    if (sp > 0 && stride > 0.05) this.u = (this.u + (dt * Math.max(sp, 0.5)) / stride) % 1;
    this._sample(W, this.u, this.qa, _h);
    this._sample(R, this.u, this.qb, _h2);
    _h.lerp(_h2, k);
    for (let j = 0; j < this.qa.length; j++) this.qa[j].slerp(this.qb[j], k);
    this._lay(this.qa, _h, w, false, 0);
  }

  /** The attack clip's pose this frame at weight w (the hips' travel and turn from the frame it was first played from). */
  _attack(A, w) {
    const C = A.C;
    this._at(C, A.x, this.qa, _h);
    this._at(C, A.x0, this.qb, _h2);
    _h.x -= _h2.x;
    _h.z -= _h2.z;
    if (A.yaw) {
      const c = Math.cos(A.yaw), s = Math.sin(A.yaw), x = _h.x, z = _h.z;
      _h.x = c * x + s * z;
      _h.z = -s * x + c * z;
    }
    _h.x *= A.travel;
    _h.z *= A.travel;
    this._lay(this.qa, _h, w, true, A.yaw);
  }

  /** Lay the clip's turns qs (and the hips' offset h) over the rig's pose at weight w; the fist keeps its hold. */
  _lay(qs, h, w, travel, yaw) {
    const r = this.rig;
    // the fist's hold on the right forearm, as the animator posed it (kept through the clip's arm)
    const hold = foreInBody(r, _qf).invert().multiply(r.sword.quaternion);
    const Y = yaw ? _qy.setFromAxisAngle(_up, yaw) : null;
    for (let j = 0; j < this.joints.length; j++) {
      if (j === 0 && Y) this.joints[j].quaternion.slerp(_qa.copy(Y).multiply(qs[j]), w);
      else this.joints[j].quaternion.slerp(qs[j], w);
    }
    // the body: the clip's own lean and bob (the game's pitch and roll faded out, its heading kept; an attack's turn is the
    // clip's pelvis, so the game's stance twist goes too)
    r.body.rotation.x *= 1 - w;
    r.body.rotation.z *= 1 - w;
    if (travel) r.body.rotation.y *= 1 - w;
    r.body.position.y += (DIM.pivot + h.y - r.body.position.y) * w;
    r.body.position.x += (h.x - r.body.position.x) * w;
    if (travel) r.body.position.z += (h.z - r.body.position.z) * w;
    r.root.updateMatrixWorld(true);
    // the sword joint (posed in body space): at the right forearm's end, the fist's hold kept
    r.arms.R.fore.localToWorld(_v.set(0, -DIM.foreArm, 0));
    r.body.worldToLocal(_v);
    r.sword.position.lerp(_v, w);
    r.sword.quaternion.slerp(foreInBody(r, _qw).multiply(hold), w);
  }

  /** Clip C at fractional frame x (clamped) into qs and hip. */
  _at(C, x, qs, hip) {
    const f0 = Math.min(C.n - 1, Math.max(0, Math.floor(x))), f1 = Math.min(C.n - 1, f0 + 1), t = Math.min(1, Math.max(0, x - f0));
    const A = C.frames[f0], B = C.frames[f1];
    for (let j = 0; j < qs.length; j++) qs[j].slerpQuaternions(A.q[j], B.q[j], t);
    hip.lerpVectors(A.hip, B.hip, t);
  }

  /** The attack clip this frame: { C, x (frame), x0, yaw, travel } or null (Tian Lei's tripo.js _attackNow). The windup maps
   *  the clip's frames `from` .. `hit` onto the beat's start .. impact; after the contact the clip runs at its own speed
   *  (x `rate`) to `to`, then lets go (a `hold` s past it), so the move's recovery pose brings the limb home. */
  _attackNow(d) {
    const a = d.brain?.act;
    if (d.mode !== 'act' || !a) return null;
    const t = d.drawn?.on ? d.drawn.shown : Number.isFinite(d.pilot?.animT) ? d.pilot.animT : a.t; // (the drawn body's own moment: duelist/drawnClock.js)
    let beat = null;
    for (const x of a.beats) if (t >= x.start - 1e-6) beat = x;
    const spec = beat?.def?.clip;
    const C = spec && this.attacks[spec.name];
    if (!C) return null;
    const fps = (C.n - 1) / C.dur;
    const f0 = spec.from ?? 0, fh = spec.hit, f1 = spec.to ?? C.n - 1;
    let x;
    if (t <= beat.impact) x = f0 + (fh - f0) * Math.max(0, (t - beat.start) / Math.max(1e-3, beat.impact - beat.start));
    else {
      const ff = fh + (t - beat.impact) * fps * (spec.rate ?? 1);
      if (ff >= f1 + (spec.hold ?? 0.1) * fps) return null;
      x = Math.min(f1, ff);
    }
    let yaw = spec.yaw ?? 0;
    if (yaw && spec.yawIn) {
      const [a0, a1] = spec.yawIn, k = Math.min(1, Math.max(0, (x - a0) / Math.max(1e-3, a1 - a0)));
      yaw *= k * k * (3 - 2 * k);
    }
    // (a string of beats on one clip carries on from where the last left him, not back from each beat's own start)
    let x0 = f0;
    for (const o of a.beats) if (o.def?.clip?.name === spec.name) { x0 = o.def.clip.from ?? 0; break; }
    return { C, x, x0, yaw, travel: spec.travel ?? 1 };
  }
}
