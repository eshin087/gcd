import * as THREE from 'three';
import { DIM } from '../../player/model.js';
import { halTripoNow, halTripoParts } from './tripo.js';

// THE TRIPO MODEL'S OWN WALK AND RUN, ON HALCYON (`?halModel=tripo`; ADR-hal-tripo; after the hero's tripoClip.js).
// tripo_halcyon.py (6) turns each clip, frame by frame, onto the rig's joints (HAL_TRIPO_CLIPS). He is a flier: between his
// moves he hovers (flight.js, 0.5 m up, the legs hung), and his feet touch the floor only when the hero put him there. So
// the clips play only where he moves ON the floor: his root under `floorY` m, in footwork, faster than `minSpeed` m/s;
// then they replace the game's pose on the body, the legs and the arms, faded in and out over FADE s (the walk below
// WALK_RUN[0] m/s, the run above [1], mixed between; the cycle at his speed over the clip's own, so the feet keep pace).
// The fist on the sword joint keeps its hold on the forearm. Everything in the air stays the game's own animation.
// Called from his kit's dress (halcyon.js), after the animator's pose and the cape's spring, before the skin.
const FADE = 0.2;
const WALK_RUN = [2.2, 3.6];
const GATE = Object.freeze({ floorY: 0.15, minSpeed: 0.4 });

let CLIPS = null, CJ = null;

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

  constructor(rig) {
    this.rig = rig;
    this.u = 0; // the cycle's phase, 0..1
    this.w = 0; // how much of the clip is shown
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
      this.qa = CJ.map(() => new THREE.Quaternion());
      this.qb = CJ.map(() => new THREE.Quaternion());
      this.ready = !!(CLIPS.walk && CLIPS.run);
    });
  }

  _sample(C, u, out, hip) {
    const x = (((u % 1) + 1) % 1) * C.n, f0 = Math.floor(x) % C.n, f1 = (f0 + 1) % C.n, t = x - Math.floor(x);
    const A = C.frames[f0], B = C.frames[f1];
    for (let j = 0; j < out.length; j++) out[j].slerpQuaternions(A.q[j], B.q[j], t);
    hip.lerpVectors(A.hip, B.hip, t);
  }

  /** Whether the clip should play this frame, and at what speed (m/s). */
  _gate(d) {
    const g = d.pilot?.groundVel, sp = g ? Math.hypot(g.x || 0, g.z || 0) : 0;
    const on = d.mode === 'foot' && d.position.y < GATE.floorY && sp > GATE.minSpeed;
    return on ? sp : 0;
  }

  step(d, dt) {
    if (!this.ready || !(dt > 0)) return;
    const sp = this._gate(d);
    this.w += ((sp > 0 ? 1 : 0) - this.w) * Math.min(1, dt / FADE);
    if (this.w < 0.002) {
      this.w = 0;
      return;
    }
    const r = this.rig, W = CLIPS.walk, R = CLIPS.run;
    const k = Math.min(1, Math.max(0, (sp - WALK_RUN[0]) / (WALK_RUN[1] - WALK_RUN[0])));
    const stride = (1 - k) * W.speed * W.dur + k * R.speed * R.dur;
    if (sp > 0 && stride > 0.05) this.u = (this.u + (dt * Math.max(sp, 0.5)) / stride) % 1;
    this._sample(W, this.u, this.qa, _h);
    this._sample(R, this.u, this.qb, _h2);
    _h.lerp(_h2, k);
    // the fist's hold on the right forearm, as the animator posed it (kept through the clip's arm swing)
    const hold = foreInBody(r, _qf).invert().multiply(r.sword.quaternion);
    const w = this.w;
    for (let j = 0; j < this.joints.length; j++) {
      _qa.copy(this.qa[j]).slerp(this.qb[j], k);
      this.joints[j].quaternion.slerp(_qa, w);
    }
    // the body: the clip's own lean and bob (the game's pitch and roll faded out, its heading kept)
    r.body.rotation.x *= 1 - w;
    r.body.rotation.z *= 1 - w;
    r.body.position.y += (DIM.pivot + _h.y - r.body.position.y) * w;
    r.body.position.x += (_h.x - r.body.position.x) * w;
    r.root.updateMatrixWorld(true);
    // the sword joint (posed in body space): at the right forearm's end, the fist's hold kept
    r.arms.R.fore.localToWorld(_v.set(0, -DIM.foreArm, 0));
    r.body.worldToLocal(_v);
    r.sword.position.lerp(_v, w);
    r.sword.quaternion.slerp(foreInBody(r, _qw).multiply(hold), w);
    r.root.updateMatrixWorld(true);
  }
}
