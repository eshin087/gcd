import * as THREE from 'three';
import { TRIPO_ARM_WRIST } from './tripoHand.js';
import { DIM } from './heroDims.js';
import { solveTwoBone } from './anim.js';
import * as GCD1 from './tripoParts.js';
import { TRIPO_MODEL, TRIPO_MODEL_PARTS } from './tripoModel.js';
import { diagRun, guardCharge, runSwing, tripoCharge, tripoChargeFlat, tripoGuard, tripoRunSword } from './tripoPose.js';
import { holdFist } from './refStance.js';
import { refined } from './refine.js';
import { GUARD_ARM, guardRow } from './heroStance.js';

// the clips of the model worn: gcd.glb's, or another's (`?tripoModel=`, tripoModel.js)
const { TRIPO_CLIPS, TRIPO_CLIP_JOINTS } = TRIPO_MODEL_PARTS ?? GCD1;

// THE TRIPO MODEL'S OWN WALK AND RUN (`?tripoAnim=1`, with `?heroLook=tripo`; ADR-tripo-hero). The owner, 2026-12-05:
// "if i use the tripo preset animation (run, walk) can we reuse those animations to see what it looks like in game? if it
// looks bad can we revert to the in game animations?". Off by default: the game's own animation, as for every look.
// tripo_hero.py (6) turns each clip, frame by frame, onto the rig's joints (TRIPO_CLIPS); here, while he walks or runs
// (the animator's `loco` with speed), those turns replace the game's on the body, the legs, the arms and the sword
// joint, faded in and out over FADE s. The walk below WALK_RUN[0] m/s, the run above [1], mixed between; the cycle runs
// at his speed over the clip's own (its feet keep pace with the ground). Everything else (attacks, rolls, the guard,
// the idles) stays the game's. Runs after the animator's pose (anim.js update) and before the cloth.
const FADE = 0.15;
const FADE_STOP = 0.12;
const CLOSE = 2.4; // cycles/s: the fastest the clip goes to the game's step at a stop (`?lockRun=a`)
const SOFT = 2.15; // (a critically damped way is as far along after this many of its own time constants as an exponential after one)
const FOOT_DOWN = 0.12; // m: a clip foot lower than this (its ankle joint) is on the ground at the hand-over // s: the hand-over to the game's stop (the legs on the same step)
const GAIT_C = [0.714, 0.333]; // the walk's, the run's: 2u at the clip's left foot furthest ahead (measured from the clips)
const wrapH = (x) => x - Math.round(x); // into -0.5 .. 0.5
const stopOn = (() => {
  try {
    return !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('tripoStop') === '0');
  } catch {
    return true;
  }
})();
const WALK_RUN = [2.2, 3.6];
const FWD = [0.25, 0.75]; // the share of his speed along his facing: no clip below, all of it above
// (`?tripoBack=0`: the clip in every direction, as before)
const backOn = (() => {
  try {
    return !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('tripoBack') === '0');
  } catch {
    return true;
  }
})();

const on = (() => {
  try {
    // on by default: the owner picked the model's own walk and run over the game's (2026-12-06); `?tripoAnim=0` off
    return !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('tripoAnim') === '0');
  } catch {
    return true;
  }
})();

function decode(C) {
  const bytes = (s) => {
    const b = atob(s), a = new Uint8Array(b.length);
    for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
    return a;
  };
  const q = new Int16Array(bytes(C.q).buffer), h = new Int16Array(bytes(C.hip).buffer);
  const nj = TRIPO_CLIP_JOINTS.length;
  const frames = [];
  for (let f = 0; f < C.n; f++) {
    const qs = [];
    for (let j = 0; j < nj; j++) {
      const o = (f * nj + j) * 4;
      qs.push(new THREE.Quaternion(q[o] / 32767, q[o + 1] / 32767, q[o + 2] / 32767, q[o + 3] / 32767).normalize());
    }
    frames.push({ q: qs, hip: new THREE.Vector3(h[f * 3] / 8192, h[f * 3 + 1] / 8192, h[f * 3 + 2] / 8192) });
  }
  return { n: C.n, dur: C.dur, speed: C.speed, gaitC: C.gaitC, frames };
}

const _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _v = new THREE.Vector3(), _h = new THREE.Vector3(), _h2 = new THREE.Vector3();
const _qm = new THREE.Quaternion(), _qc = new THREE.Quaternion(), _qd = new THREE.Quaternion(), _yUp = new THREE.Vector3(0, 1, 0);
const _lq0 = new THREE.Quaternion(), _lq1 = new THREE.Quaternion(), _ls0 = new THREE.Vector3(), _ls1 = new THREE.Vector3(); // (?lockRun=a)
const DEG = Math.PI / 180;
const _xAx = new THREE.Vector3(1, 0, 0);
const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const FP_RATE = 1.5; // 1/s: the forearm's running mean pitch (`?runSwing=b`) follows his stride's
/** A joint's turn mirrored left for right (x → -x): the arms' joints rest unturned, mirror images of each other. */
const mirrorQ = (q) => q.set(q.x, -q.y, -q.z, q.w);
/** The mean of unit quaternions (each flipped to the first's hemisphere; fine for a clip's one joint). */
function meanQ(qs) {
  const m = new THREE.Quaternion(0, 0, 0, 0), a = qs[0];
  for (const q of qs) {
    const g = q.dot(a) < 0 ? -1 : 1;
    m.set(m.x + g * q.x, m.y + g * q.y, m.z + g * q.z, m.w + g * q.w);
  }
  return m.normalize();
}

export class TripoClip {
  /** For a rig wearing the Tripo model (unless `?tripoAnim=0`), else null. */
  static for(rig) {
    if (!on || rig?.loadout?.waist !== 'tripo.coat' || !TRIPO_CLIPS?.walk || !TRIPO_CLIPS?.run) return null;
    return new TripoClip(rig);
  }

  constructor(rig) {
    this.rig = rig;
    this.walk = decode(TRIPO_CLIPS.walk);
    this.run = decode(TRIPO_CLIPS.run);
    this.u = 0; // the cycle's phase, 0..1 (one for both: the walk and the run start on the same foot)
    this.w = 0; // how much of the clip is shown
    this.wV = 0; // (`?lockRun=a`) how fast that changes, 1/s
    this.early = 0; // (`?cleanJoin=a`) how much more of it on the free arm
    this.armKey = null;
    const r = rig;
    this.joints = TRIPO_CLIP_JOINTS.map((j) =>
      j === 'pelvis' || j === 'spine' || j === 'chest' || j === 'head' || j === 'sword' ? r[j]
        : j.startsWith('upper') ? r.arms[j.slice(-1)].upper
          : j.startsWith('fore') ? r.arms[j.slice(-1)].fore
            : r.legs[j.slice(-1)][j.slice(0, -1)]);
    this.iSword = TRIPO_CLIP_JOINTS.indexOf('sword');
    // (`?tripoRunSword=a|b`, tripoPose.js: the sword arm's joints, and each clip's mean pose of them)
    this.iArm = [TRIPO_CLIP_JOINTS.indexOf('upperR'), TRIPO_CLIP_JOINTS.indexOf('foreR')];
    this.rs = tripoRunSword(rig);
    if (this.rs && !this.rs.game) this.armMean = [this.walk, this.run].map((C) => this.iArm.map((j) => meanQ(C.frames.map((f) => f.q[j]))));
    this.legJ = TRIPO_CLIP_JOINTS.map((j) => /^(thigh|shin|foot)/.test(j));
    this.dr = diagRun(rig);
    this.dth = 0; // (the diagonal's turn, eased: `?diagRun`)
    this.sw = this.rs && !this.rs.game ? runSwing(rig) : null; // (`?runSwing=a|b`: the arm's swing along his side)
    if (this.sw?.mirror) {
      // (`b`: the free arm's joints, and each clip's mean of them mirrored onto the sword side)
      this.iArmL = [TRIPO_CLIP_JOINTS.indexOf('upperL'), TRIPO_CLIP_JOINTS.indexOf('foreL')];
      this.armMeanL = [this.walk, this.run].map((C) => this.iArmL.map((j) => mirrorQ(meanQ(C.frames.map((f) => f.q[j])))));
    }
    this.pitch = [0, 0]; // (the upper arm's and the forearm's swing round their side-to-side axis, rad, this frame)
  }

  /** THE DIAGONAL RUN (`?diagRun=a|b`, ADR-diag-run, tripoPose.js DIAG_RUN): the clip runs forward along his facing; when
   *  he goes off it (θ, the way he moves against his heading, up to DR.max), the hips (and the legs on them) turn by θ so
   *  the stride runs along the ground he covers, the body by DR.body of it, the chest back toward the aim by DR.chest and
   *  the head by DR.head (both all the way in the fight stance). θ eases at DR.rate; all of it weighted by the clip's w.
   *  Joint space, after the clip's pose, before the sword is set on the forearm; allocates nothing. */
  _diag(anim, pl, dt, w, want, DR) {
    const r = this.rig, vx = pl?.vel?.x || 0, vz = pl?.vel?.z || 0, sp = Math.hypot(vx, vz);
    let th = 0;
    if (want > 0 && sp > 0.5) {
      th = Math.atan2(vx, vz) - (pl.yaw || 0);
      th = Math.atan2(Math.sin(th), Math.cos(th));
      th = Math.max(-DR.max, Math.min(DR.max, th));
    }
    this.dth += (th - this.dth) * Math.min(1, dt * DR.rate);
    if (!Number.isFinite(this.dth)) this.dth = 0;
    const t = this.dth * w;
    if (Math.abs(t) < 1e-4) return;
    const f = Math.min(1, Math.max(0, anim.fightW || 0));
    const B = DR.body * (1 - f), C = DR.chest + (1 - DR.chest) * f, H = DR.head + (1 - DR.head) * f;
    const turn = (o, a) => o.quaternion.premultiply(_qd.setFromAxisAngle(_yUp, a));
    if (B) turn(r.body, t * B);
    turn(r.pelvis, t * (1 - B));
    turn(r.spine, -t * C);
    turn(r.head, t * (C - H));
  }

  /** The stick let go: the game's foot planner takes the feet where the clip has them (its own were planted elsewhere,
   *  and the hand-over blended a planted foot 13 cm in one frame): a foot on the ground is planted on the clip's spot, a
   *  foot in the air goes on along the cycle's swing (as out of a roll already running). */
  _handFeet(anim) {
    const pl = anim.player, r = this.rig, F = anim.feet;
    if (!pl?.position || !F || typeof anim._plant !== 'function') return;
    const yaw = pl.yaw || 0, c = Math.cos(yaw), s = Math.sin(yaw), HS = anim.drawScale || 1;
    const px = pl.position.x, pz = pl.position.z;
    for (let fi = 0; fi < 2; fi++) {
      const f = F[fi];
      if (!f || !this.feetW) continue;
      _v.copy(this.feetW[fi]); // (where the clip drew it last frame: the rig holds the game's legs until step() poses it)
      const wx = _v.x - px, wz = _v.z - pz;
      f.init = true;
      if (_v.y < FOOT_DOWN) anim._plant(f, (wx * c - wz * s) / HS, (wx * s + wz * c) / HS, 0, px, pz, c, s, yaw);
      else {
        f.lock = false;
        f.mode = 0;
        f.cx = f.cz = f.cyaw = 0;
      }
    }
  }

  /** The chest's turn and the sword arm's shoulder, in the body's own space. */
  _shoulder(turn, at) {
    const { pelvis, spine, chest, arms } = this.rig;
    at.copy(arms.R.upper.position).applyQuaternion(chest.quaternion).add(chest.position).applyQuaternion(spine.quaternion)
      .add(spine.position).applyQuaternion(pelvis.quaternion).add(pelvis.position);
    turn.copy(pelvis.quaternion).multiply(spine.quaternion).multiply(chest.quaternion);
  }

  /** One joint of the clip at phase u into out. */
  _sampleJ(C, u, j, out) {
    const x = (((u % 1) + 1) % 1) * C.n, f0 = Math.floor(x) % C.n, f1 = (f0 + 1) % C.n;
    return out.slerpQuaternions(C.frames[f0].q[j], C.frames[f1].q[j], x - Math.floor(x));
  }

  /** The clip's pose at phase u into qs[] and hip. */
  _sample(C, u, out, hip) {
    const x = (((u % 1) + 1) % 1) * C.n, f0 = Math.floor(x) % C.n, f1 = (f0 + 1) % C.n, t = x - Math.floor(x);
    const A = C.frames[f0], B = C.frames[f1];
    for (let j = 0; j < out.length; j++) out[j].slerpQuaternions(A.q[j], B.q[j], t);
    hip.lerpVectors(A.hip, B.hip, t);
  }

  step(anim, dt) {
    const pl = anim.player, r = this.rig;
    const sp = pl?.vel ? Math.hypot(pl.vel.x || 0, pl.vel.z || 0) : 0;
    const moving = anim.key === 'loco' && sp > 0.3;
    // only while he goes forward: backing off or stepping sideways (locked on) keeps the game's own walk back and
    // side step (the owner, 2026-12-06: walking back played the run forward). Facing = (sin yaw, cos yaw).
    const fwd = sp > 1e-3 ? ((pl.vel.x || 0) * Math.sin(pl.yaw || 0) + (pl.vel.z || 0) * Math.cos(pl.yaw || 0)) / sp : 0;
    const t = Math.min(1, Math.max(0, (fwd - FWD[0]) / (FWD[1] - FWD[0])));
    // (the stick let go: the game's own stop takes the legs at once, from the same step: stopOn below)
    const stop = stopOn && !((pl?.intent?.len ?? 1) > 0.1);
    // (`?lockRun=a`, lockRun.js: locked on he runs on it whichever way he goes; backing off, back to front)
    const LR = anim.lockRun, lf = LR ? LR.share(anim) : 0;
    const ahead = backOn ? t * t * (3 - 2 * t) : 1;
    const want = moving && !stop ? ahead + (1 - ahead) * lf : 0;
    const way = want === 0 && this.w > 0 ? this.way ?? 1 : lf > 0.5 && LR.along < 0 ? -1 : 1;
    // (the hand-over frame: the game's legs this frame were posed on its old footholds, so the clip holds one more frame)
    const handNow = stopOn && want === 0 && !this.handed && this.w > 0.5;
    if (handNow) this._handFeet(anim);
    this.handed = stopOn && want === 0;
    const come = Math.min(1, dt / (stopOn && want < this.w ? FADE_STOP : FADE));
    const left = want - this.w, soften = LR?.thrown ? 0 : lf; // (a blow throws him out of it at once)
    if (!handNow) {
      const hard = left * come;
      if (soften > 0) {
        // (locked on it is all of him that sets off and stops, not his legs alone: as softly as the exponential is long, or his
        // trunk was thrown back 8 cm in the tick the stick was let go)
        const r = SOFT / (stopOn && want < this.w ? FADE_STOP : FADE), v = this.wV - r * left, e = Math.exp(-r * dt);
        const soft = left + (v * dt - left) * e;
        this.wV = (this.wV - r * v * dt) * e;
        this.w = Math.min(1, Math.max(0, this.w + hard + (soft - hard) * soften));
      } else (this.w += hard), (this.wV = 0);
    }
    // (`?cleanJoin=a`: his arms are given where they are going at once, anim.js armsIn, and motion/way.js takes them there.
    // The free one is the clip's: half the clip's and half the old pose's, it went through his chest on its way out)
    this.early *= soften > 0 ? (Math.abs(left) > 1e-6 ? Math.min(1, Math.max(0, (want - this.w) / left)) : 0) : 1 - come;
    if (this.armKey !== anim.key) {
      if (anim.armsIn && want > this.w) this.early = want - this.w;
      this.armKey = anim.key;
    }
    // (nothing but this clip ever turns his chest joint, and nothing turned it back: what the locked run had leant and swung
    // him by stayed in his ribs when he stopped, up to 12 deg of it, in his stance and in every cut after it)
    const ribs = LR ? (this.ribs ??= r.chest.quaternion.clone()) : (this.ribs = null);
    if (this.w < 0.002) {
      this.w = 0;
      if (want === 0) this.wV = 0;
      this.dth = 0;
      LR?.plant(r, null, 0, 0);
      if (ribs) {
        if (anim.key === 'loco' || anim.key === 'block') ribs.slerp(_lq0.identity(), lf * Math.min(1, 6 * dt)); // (and a run with no foe locked on left its own)
        r.chest.quaternion.copy(ribs);
      }
      anim.tripoArmW = 0;
      anim.tripoRunW = 0;
      return;
    }
    let k = Math.min(1, Math.max(0, (sp - WALK_RUN[0]) / (WALK_RUN[1] - WALK_RUN[0])));
    if (lf > 0) {
      // (locked on: shorter, lower steps backing off; and the mix follows, or turning back the other way, his speed through
      // nothing for three frames, stood him up out of the run and dropped him into it again)
      k *= 1 - (1 - LR.T.shorten) * LR.back * lf;
      const k0 = this.w > 0.05 ? this.kMix ?? k : k, most = LR.T.mix * dt;
      k += (k0 + Math.max(-most, Math.min(most, k - k0)) - k) * lf;
    }
    this.kMix = k;
    // (handing over to the stop the walk / run mix holds where it was: the two clips put the feet at different phases)
    // (the mix of the last frame he ran: the speed has already dropped in the frame the stick is let go)
    // (and so does the share of a step a foot stays down, for the legs that back off: a blow from behind turned his speed about)
    let beta = anim.gait.beta;
    if (stopOn && want === 0) (k = this.kStop ??= this.kLast ?? k), (beta = this.betaLast ?? beta);
    else (this.kStop = null), (this.kLast = k), (this.betaLast = beta);
    const W = this.walk, R = this.run;
    // (metres a cycle, mixed: the cycle turns at his speed over it)
    const stride = (1 - k) * W.speed * W.dur + k * R.speed * R.dur;
    // THE STOP FROM THE SAME STEP (`?tripoStop=0` before; ADR-tripo-hero). The owner, 2026-12-06, of the run's end: "an
    // abrupt transition from run to walk instead of naturally going into it. looks like the legs skip". The clip's cycle
    // froze mid-stride as he slowed (u turns with his speed) and faded over half a second into the game's legs, which were
    // on another step. Each clip cycle holds two gait cycles; GAIT_C is where the clip's left foot is furthest ahead (the
    // game's gait phase 0). While the clip leads, the game's phase is kept on the clip's step; once the stick is let go
    // the clip follows the game's phase and hands the legs over within FADE_STOP, the same foot down in both.
    // (a model's cut measures its own, tripo_hero.py 6 `gaitC`; gcd.glb's cut predates it)
    const gw = W.gaitC ?? GAIT_C[0], gr = R.gaitC ?? GAIT_C[1];
    // (locked on he can stay between the two: the walk read at the run's step, or mixed half and half their feet cancel out)
    const c = gw + (gr - gw) * (k + (1 - k) * lf);
    if (stopOn && want === 0) {
      const g = way < 0 ? beta - anim.phase : anim.phase - Math.floor(anim.phase), u0 = (((g + c) / 2) % 1 + 1) % 1, u1 = (u0 + 0.5) % 1;
      const d0 = Math.abs(wrapH(u0 - this.u)), d1 = Math.abs(wrapH(u1 - this.u)), to = d0 <= d1 ? u0 : u1;
      // (locked on, his legs just crossed over, the two can be up to a sixth of a cycle apart: he closes it as he slows, or all of
      // him jumped to the other step, his hips 5 cm up in a tick)
      const far = wrapH(to - this.u), late = Math.sign(far) * Math.max(0, Math.abs(far) - CLOSE * dt) * soften;
      this.u = late ? (to - late + 1) % 1 : to;
    } else if (moving && stride > 0.05) {
      this.u = (((this.u + (way * dt * Math.max(sp, 0.5) * (1 + (LR ? LR.T.feet.quick - 1 : 0) * lf)) / stride) % 1) + 1) % 1;
      if (stopOn) {
        const g = 2 * this.u - c, d = wrapH((way < 0 ? beta - g : g) - anim.phase);
        // (locked on the feet catch the clip's step up as his hips cross over, while the clip's own legs are away)
        anim.phase += lf > 0 ? Math.max(-1.5 * dt, Math.min(5 * dt, d)) : d;
      }
    }
    this.way = way;
    this.qa ??= TRIPO_CLIP_JOINTS.map(() => new THREE.Quaternion());
    this.qb ??= TRIPO_CLIP_JOINTS.map(() => new THREE.Quaternion());
    this._sample(W, this.u + ((gw - gr) / 2) * lf, this.qa, _h);
    this._sample(R, this.u, this.qb, _h2);
    _h.lerp(_h2, k);
    const w = this.w, wLeg = w * (1 + ((LR?.clip ?? 1) - 1) * lf); // (locked on, his legs cross over on the game's own feet)
    // in the fight stance (refStance.js, locked on) the clip runs his legs only: the body above them, the arms and the
    // sword keep the guard (the owner, 2026-12-06: the stance must hold through the run and the stop; the clip's arms
    // swung the blade down and back, and at the stop it fell to the ground and climbed back up)
    const wu = w * (1 - Math.min(1, Math.max(0, anim.fightW || 0)));
    // (the clip's sword is before him, the locked run's behind: it has the sword arm once the sword has come round his side;
    // mixed into its opposite even an eighth of it threw the blade from one side to the other in a frame)
    // (`?lockRun=b`: locked on it is the clip's too, turned with his chest, and both arms have a pace of their own)
    const arms = LR?.T.carry ? LR.armed(anim, w) * lf : null, turned = LR ? LR.turn(anim) : 0;
    const wa = arms === null ? wu * (LR ? LR.round : 1) : Math.min(1, wu + arms);
    anim.tripoArmW = wa; // (TripoGrip leaves the clip's own arm alone: tripoElbow)
    anim.tripoRunW = wa; // (`?tripoRunSword=b`: the game's arm in the clip's run, TripoGrip's wrist freer)
    // (a parry has most of his trunk at once: with his hips still on his way his chest could not come round to the blow and
    // his left arm did not reach the hilt)
    const RS = this.rs, wl = (anim.key === 'parry' ? 0.4 : 1) * w * lf;
    if (wl > 0) this._shoulder(_lq0, _ls0);
    for (let j = 0; j < this.joints.length; j++) {
      _qa.copy(this.qa[j]).slerp(this.qb[j], k);
      if (j === this.iSword) continue;
      const ai = RS ? this.iArm.indexOf(j) : -1;
      if (ai >= 0) {
        if (RS.game) continue; // (`b`: the game's own sword arm, ?runSword's carry)
        // (`a`: the clip's swing kept RS.swing of the way out from its own mean)
        _qm.copy(this.armMean[0][ai]).slerp(this.armMean[1][ai], k);
        const SW = this.sw;
        if (SW?.mirror) {
          // (`?runSwing=b`, tripoPose.js RUN_SWING: the sword arm moves as the free arm does, mirrored, SW.shift of the
          // clip's cycle on (each clip cycle holds two strides: a quarter is the other arm's beat); of its swing about its
          // mean SW.side of the turn across him kept and SW.arm of all of it)
          const jl = this.iArmL[ai];
          this._sampleJ(W, this.u + SW.shift, jl, _qd);
          this._sampleJ(R, this.u + SW.shift, jl, _qc);
          _qd.slerp(_qc, k);
          mirrorQ(_qd);
          _qm.copy(this.armMeanL[0][ai]).slerp(this.armMeanL[1][ai], k);
          _qd.multiply(_qc.copy(_qm).invert()); // (the swing, in the parent's frame)
          if (_qd.w < 0) _qd.set(-_qd.x, -_qd.y, -_qd.z, -_qd.w);
          let ang = 2 * Math.atan2(_qd.x, _qd.w);
          if (!Number.isFinite(ang)) ang = 0;
          if (ai === 0) this.pitch[0] = ang;
          _qc.setFromAxisAngle(_xAx, ang); // (the turn fore and aft, round the side-to-side axis)
          _qd.multiply(_qb.copy(_qc).invert()); // (the rest: across him)
          if (_qd.w < 0) _qd.set(-_qd.x, -_qd.y, -_qd.z, -_qd.w);
          const amp = ai ? SW.fore : SW.arm; // (the elbow's bend scaled apart: the wrist must hold the blade on the forearm)
          _qa.identity().slerp(_qd, SW.side * amp).multiply(_qc.setFromAxisAngle(_xAx, ang * amp)).multiply(_qm);
        } else if (SW) {
          // (`?runSwing=a`, tripoPose.js RUN_SWING: of the swing only its turn round the joint's side-to-side axis (x),
          // SW.arm of it, the joint held at its mean here and swung below, after the body, round HIS side-to-side axis:
          // the clip's chest twists ±16° a stride, and a swing round the chest's axis went 23 cm across him with it; the
          // model's elbow hinge is angled in, and its bend brought the hand 18 cm in to his middle as it came forward)
          _qd.copy(_qa).multiply(_qc.copy(_qm).invert());
          if (_qd.w < 0) _qd.set(-_qd.x, -_qd.y, -_qd.z, -_qd.w);
          const ang = 2 * Math.atan2(_qd.x, _qd.w);
          this.pitch[ai] = Number.isFinite(ang) ? ang : 0;
          _qa.copy(_qm);
        } else _qa.copy(_qm.slerp(_qa, RS.swing));
      }
      if (ribs && this.joints[j] === r.chest) {
        ribs.slerp(_qa, wu); // (what it keeps, as before)
        r.chest.quaternion.copy(ribs).slerp(_qa, Math.min(1, wl / Math.max(1e-6, 1 - wu)));
        continue;
      }
      if (wl > 0 && !this.legJ[j]) {
        // (the hips onto his way, the chest back toward the foe, the head on the foe; the sword arm stays his own)
        const J = this.joints[j];
        if (J === r.pelvis) _qa.premultiply(_qd.setFromAxisAngle(_yUp, LR.hips * lf));
        else if (J === r.spine) {
          _qa.premultiply(_qd.setFromAxisAngle(_xAxis, -(LR.T.upright[0] + (LR.T.upright[1] - LR.T.upright[0]) * LR.back) * k * lf));
          _qa.premultiply(_qd.setFromAxisAngle(_yUp, (LR.chest - LR.hips) * lf));
        }
        else if (J === r.head) _qa.premultiply(_qd.setFromAxisAngle(_yUp, LR.look() * lf));
        else if (J === r.arms.L.upper) _qa.premultiply(_qd.setFromAxisAngle(_yUp, LR.beside * lf));
        const sword = this.iArm.includes(j), free = J === r.arms.L.upper || J === r.arms.L.fore;
        const swings = free ? LR.T.back.free : 0; // (`?lockRun=c`: backing off his left arm keeps this much of its swing; before, it was held out)
        if (swings) {
          const m = (this.freeMean ??= [this.walk, this.run].map((C) => ['upperL', 'foreL'].map((n) => meanQ(C.frames.map((f) => f.q[TRIPO_CLIP_JOINTS.indexOf(n)])))));
          const at = J === r.arms.L.upper ? 0 : 1;
          _qm.copy(m[0][at]).slerp(m[1][at], k);
          if (J === r.arms.L.upper) _qm.premultiply(_qd.setFromAxisAngle(_yUp, LR.beside * lf));
          _qa.slerp(_qm, (1 - swings) * Math.min(1, Math.max(0, LR.back)));
        }
        const mine = sword ? 0 : free && !swings ? 1 - LR.back : 1;
        // (`?lockRun=d`: backing off, the swing goes out of his left arm sooner than the run does as he stops, and comes in later)
        const own = free && arms !== null && LR.hangs > 0 ? arms * (1 - LR.hangs * (1 - arms ** LR.T.back.slack)) : arms;
        const share = free && arms !== null ? (anim.key === 'parry' ? 0.4 : 1) * own : wl;
        J.quaternion.slerp(_qa, ((sword ? wa : wu) + share * mine) * (free && arms === null ? 1 + this.early / w : 1));
        continue;
      }
      this.joints[j].quaternion.slerp(_qa, this.legJ[j] ? wLeg : wa < wu && this.iArm.includes(j) ? wa : wu);
    }
    // (`?diagRun=a|b`, tripoPose.js DIAG_RUN: on a diagonal the hips and legs run along the way he goes)
    const DR = this.dr;
    if (DR) this._diag(anim, pl, dt, w * (1 - lf), want, DR);
    // (`?runSwing=a`: the upper arm, then the forearm, swung round his body's side-to-side axis as each joint's parent
    // sees it: the hand goes front and back along his side)
    // (and first the upper arm turned back by SW.steady of the chest's twist on his hips: the clip's chest turns ±16° a
    // stride, and the arm hanging from it swung its forearm 12 cm across him with it)
    // (`b`: the free arm's motion is set in the joints above; no swing here)
    if (this.sw && !this.sw.mirror && wa > 0.002) {
      r.body.getWorldQuaternion(_qc);
      for (let i = 0; i < 2; i++) {
        const J = i ? r.arms.R.fore : r.arms.R.upper;
        J.parent.updateWorldMatrix(true, false);
        J.parent.getWorldQuaternion(_qd).invert();
        if (i === 0 && this.sw.steady) {
          _qb.copy(_qd).invert().premultiply(_qm.copy(_qc).invert()); // (the chest in his body's frame)
          const yaw = 2 * Math.atan2(_qb.y, _qb.w);
          _v.set(0, 1, 0).applyQuaternion(_qc).applyQuaternion(_qd);
          if (Number.isFinite(yaw + _v.x + _v.y + _v.z)) J.quaternion.premultiply(_qm.setFromAxisAngle(_v.normalize(), Math.atan2(Math.sin(yaw), Math.cos(yaw)) * this.sw.steady * wa));
        }
        _v.copy(_xAx).applyQuaternion(_qc).applyQuaternion(_qd);
        if (Number.isFinite(_v.x + _v.y + _v.z)) J.quaternion.premultiply(_qd.setFromAxisAngle(_v.normalize(), this.pitch[i] * this.sw.arm * wa));
      }
    }
    // the outfit's joints that follow the arms and thighs (a cape's sides, skirt panels: `?tripoFix=1`) follow the clip's
    anim._outfitFollows?.(r);
    // the body: the clip's own lean and bob (the game's pitch and roll faded out, its heading kept)
    r.body.rotation.x *= 1 - w;
    r.body.rotation.z *= 1 - w;
    r.body.position.y += (DIM.pivot + _h.y - r.body.position.y) * w;
    r.body.position.x += (_h.x - r.body.position.x) * w;
    if (wl > 0) {
      // the run's own swing of the shoulders across the hips, less of it the further he is already turned across them
      _qa.copy(r.spine.quaternion).multiply(r.chest.quaternion);
      const tw = Math.atan2(2 * (_qa.x * _qa.z + _qa.w * _qa.y), 1 - 2 * (_qa.x * _qa.x + _qa.y * _qa.y));
      const over = (tw - (LR.chest - LR.hips)) * LR.T.calm * Math.min(1, Math.abs(LR.hips)) * wl;
      if (Number.isFinite(over)) r.spine.quaternion.premultiply(_qd.setFromAxisAngle(_yUp, -over));
      // the sword arm hangs from the shoulder the run has carried it to, on the line his own pose gave it
      this._shoulder(_lq1, _ls1);
      _lq1.invert().multiply(_lq0);
      r.arms.R.upper.quaternion.premultiply(_qd.identity().slerp(_lq1, LR.T.carry ? lf * (1 - wa) : lf));
      r.sword.position.addScaledVector(_ls1.sub(_ls0), lf);
      // he leans into what he is about to do, about his feet: into a start, round a turn, back on his heels to stop
      // (and out of it with the last of the run)
      const T = LR.T.tilt, lim = (v) => Math.max(-T[1], Math.min(T[1], v * T[0])) * lf * Math.min(1, 4 * w);
      const tz = lim(anim.leanF), tx = lim(anim.leanS);
      r.body.rotation.x += tz;
      r.body.rotation.z -= tx;
      r.body.position.z += Math.sin(tz) * r.body.position.y;
      r.body.position.x += Math.sin(tx) * r.body.position.y;
      LR.gaze(r, wl);
    }
    r.root.updateMatrixWorld(true);
    // the sword joint (posed in body space): at the right forearm's end, turned as the clip's right hand
    _qb.copy(this.qa[this.iSword]).slerp(this.qb[this.iSword], k);
    if (turned) _qb.premultiply(_qd.setFromAxisAngle(_yUp, turned));
    if (RS && !RS.game) {
      // (`a`: the blade turned to the carry, body axes; TripoGrip's rest hand bends the wrist toward it, RS.bend)
      // (`?runSwing=a`: the carry pitched with the upper arm's swing; `b`: with the forearm's, SW.pitch of its swing
      // about its running mean (a wrist holds a blade only so far off its forearm); held SW.hold of the way)
      const SW = this.sw;
      let lean = SW ? -this.pitch[0] * SW.arm * SW.pitch : 0;
      if (SW?.mirror) {
        r.arms.R.fore.getWorldQuaternion(_qd);
        r.body.getWorldQuaternion(_qc).invert();
        _v.set(0, -1, 0).applyQuaternion(_qd).applyQuaternion(_qc);
        if (turned) _v.applyAxisAngle(_yUp, -turned);
        const fp = Math.atan2(_v.z, -_v.y);
        if (Number.isFinite(fp)) {
          this.fpMean = this.fpMean == null || this.w < 0.05 ? fp : this.fpMean + wrapA(fp - this.fpMean) * Math.min(1, dt * FP_RATE);
          lean = Math.max(-SW.low * DEG - RS.carry[1] * DEG, wrapA(fp - this.fpMean) * SW.pitch);
        } else lean = 0;
      }
      const az = RS.carry[0] * DEG + turned, el = RS.carry[1] * DEG + lean + (SW?.lift ?? 0) * DEG; // (SW.lift: deg, the carry raised)
      _qc.setFromUnitVectors(_v.set(0, 0, 1).applyQuaternion(_qb), _h2.set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)));
      _qb.premultiply(_qm.identity().slerp(_qc, SW ? SW.hold : RS.hold));
    }
    if (!RS?.game) {
      r.arms.R.fore.localToWorld(_v.set(0, -DIM.foreArm, 0));
      r.body.worldToLocal(_v);
      r.sword.position.lerp(_v, wa);
      // (`?lockRun=b`: from the stance's hold to the run's as they are SEEN. TripoGrip turns the sword a quarter round in the
      // hand that runs and not in the stance's: mixed without that the two lay half a turn apart, either way round was as
      // short, and in one stop of five the blade went over by the far side, 35 - 44 deg of it in a tick)
      const f = arms === null ? 0 : Math.min(1, Math.max(0, anim.fightW || 0));
      if (f > 0) {
        r.sword.quaternion.multiply(inHand(1 - f));
        r.sword.quaternion.slerp(_qb.multiply(inHand(1)), wa).multiply(inHand(f * (1 - wa) - 1));
      } else r.sword.quaternion.slerp(_qb, wa);
    }
    r.root.updateMatrixWorld(true);
    LR?.plant(r, anim.tripoFeet?.soles, dt, wLeg * lf, solveTwoBone, this.kMix ?? 1);
    if (stopOn) {
      this.feetW ??= [new THREE.Vector3(), new THREE.Vector3()];
      r.legs.R?.foot?.getWorldPosition(this.feetW[0]);
      r.legs.L?.foot?.getWorldPosition(this.feetW[1]);
    }
  }
}

// THE SWORD IN THE TRIPO HAND, TURNED A QUARTER ROUND THE GRIP (`?gripRoll=0` the grip before; ADR-tripo-hero). The owner,
// 2026-12-06, of the hero at the game camera: "if hes holding the sword with his thumbs facing forward, the thinner part
// vertical part of the sword should be showing not the flat blade". The fist was cut in the game's grip frame (heroGeo.js
// gripFist: the thumb on the +Y flat, the knuckles on the +X edge), so a thumb pointed ahead turned the flat back to the
// camera. Measured: in every cut the edge (±X) leads (85% of the point's travel), so the cuts' blade stays as it is and the
// fist is the part a quarter off: gear/tripo.js turns the sword hand (and the free hand's fist on the grip) GRIP_ROLL round
// the blade, the thumb onto the +X edge (the heavy leads with −X: the thumb rides the back edge). Outside the cutting states
// (loco: the stand, the walk, the run, the stop; a heal, a stagger) the joint turns back by as much here, so the hand keeps
// the pose it had and the blade turns instead: its edges in line with the thumb, the thin edge to the camera behind him.
// Between the two the wrist rolls (FADE_ROLL: quick into a cut, within its windup; slower back out).
export const GRIP_ROLL = -Math.PI / 2;
const FADE_ROLL = [0.06, 0.2]; // s: into a cut, out of one
const CUT_KEYS = new Set(['attack', 'charge', 'flurry', 'plunge', 'parry', 'block', 'lock', 'clash']);
const wards = (key) => key === 'block' || key === 'clash'; // (the guard; and a beam held off on the blade, combat/shotcut/hold.js: the same hands)
// (off with another model, `?tripoModel=`: a fix made for gcd.glb's fist; and with it the arm's (tripoElbow) and the
// hand's at rest (tripoRest): TripoGrip is not built)
const gripRollOn = !TRIPO_MODEL && (() => {
  try {
    return !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('gripRoll') === '0');
  } catch {
    return true;
  }
})();
/** For a rig wearing the Tripo sleeves, the grip's turn (`gripRoll`), else 0: gear/tripo.js turns the fist by it. */
export const tripoGripRoll = () => (gripRollOn ? GRIP_ROLL : 0);
const inHand = (t) => _qd.setFromAxisAngle(_zAxis, -GRIP_ROLL * t); // (so much of the sword's quarter turn in the hand that runs)
const _qr = new THREE.Quaternion(), _zAxis = new THREE.Vector3(0, 0, 1), _gs = new THREE.Vector3(), _gzV = new THREE.Vector3(), _qI = new THREE.Quaternion();
// THE GUARD'S HAND ON ITS FOREARM (ADR-tripo-guard-run, round 7; `?tripoGuardHand=0` the guard's hand before). The owner,
// 2026-12-07: "the right hand looks all messed up on the guard". The guard (`block`) holds the cutting grip, and the pose
// brings the forearm in along the grip from the pommel's side, on the far side of it from the glove's wrist: measured
// held for 2 s, the right glove's open wrist faced 91° away from its forearm (standing: 6 - 8°, the run 21°), so the
// forearm went into the glove's fingers and the wrist gaped on the other side of the grip, the inside of the glove
// showing. So in the guard the sword turns a half turn round its own line in the hand (GUARD_ROLL_T to turn, in and out):
// the glove's wrist comes round onto the forearm, 32° off its line, the fingers round the grip toward the camera; the
// blade keeps its line (20° up, across him), the hand stays on the forearm's end (gripAnchor), the left glove turns to its
// own forearm as before (87 - 90°). (Tried first: the guard's hand held as at rest, `_restHand`: the wrist 23° off, but
// the sword moved off the left hand's reach, the left hand hung open beside the grip and the blade fell to 6°.)
const GUARD_ROLL_T = 0.12; // s: the half turn, into the guard and out of it
const GUARD_HAND = (() => {
  try {
    return !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('tripoGuardHand') === '0');
  } catch {
    return true;
  }
})();

// THE SWORD ARM FOLLOWS THE HAND (`?tripoElbow=0` the arm as the pose solves it; ADR-tripo-hero). The owner, 2026-12-06, of
// the cuts: "the right hand and sword look like its detached and the right hand is floating on its own ... during the back
// and forward swing of the right hand, the elbow and arm angle is messed up and not natural". The game's arm reaches the
// grip from the pose's elbow pole and hinges the forearm with no turn of its own; the hand (the sword joint) is turned by
// the swing alone. The code-built sleeve is round, so nothing showed; the Tripo forearm and glove are not. Measured against
// the model's own wrist (its run clip, TRIPO_WRIST: the hand in the forearm's frame), the three light cuts turned the hand
// up to 176° round the forearm and bent it up to 139° (a wrist does ~80°). So, after the pose, the elbow goes where the fist
// asks (ELBOW_K of the way, ELBOW_RATE at most), the arm is solved again to the same wrist, and the forearm turns round its
// own line toward the hand (TWIST_MAX). The hand, the blade and the hit stay exactly where the pose put them.
const elbowOn = (() => {
  try {
    return !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('tripoElbow') === '0');
  } catch {
    return true;
  }
})();
// THE RIGHT ARM FROM THE SEGMENTED MODEL (`?tripoArm=0` gcd.glb's; with the fixes, on unless `?tripoFix=0`; gear/tripo.js, tripoHand.js): its
// sleeve and bracer on the upper arm and forearm, so the hand's rest turn in the forearm is that model's own (as it holds
// its fist), not gcd.glb's run clip's.
export const TRIPO_ARM_SEG = (() => {
  try {
    const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
    return !TRIPO_MODEL && !!q && q.get('tripoFix') !== '0' && q.get('tripoArm') !== '0';
  } catch {
    return false;
  }
})();
// the hand in the forearm's frame (x, y, z, w): gcd.glb's run clip's mean, or the segmented model's arm at rest
export const TRIPO_WRIST = TRIPO_ARM_SEG ? TRIPO_ARM_WRIST : [0.327, -0.03, -0.546, 0.771];
const ELBOW_K = 0.8; // the share of the way to the elbow the hand asks for
const ELBOW_OVER = 0.03; // m: the most the elbow rises above the lower of the shoulder and the hand
const ELBOW_HIGH = 0.25; // m: hands this far above the shoulder (overhead) may take the elbow up to the shoulder
// the charge's elbow pole leant out to the sword arm's side (chest space, a share of the unit pole; `?tripoChargeArm`): over
// the charge-up the elbow keeps 24 cm or more out from his middle (none: 4 cm), its worst jolt 4.3 cm/frame² (8.8); 2: 28 cm, 5.4
const CHARGE_ELBOW_OUT = 1;
// (the cleave's share: the whole push bent the wrist 64 - 84 degrees off the forearm through the cut, a wrist no hand has; none
// left the elbow at his middle, though 20 cm in front of his chest, as a diagonal cut carries it)
const CLEAVE_ELBOW_OUT = 0.6;
// (and through the cleave that follows (ADR-cleave-hold; the owner, 2026-12-07: "during the swing the right arm detaches"): the
// diagonal cut to his left brought the sword elbow in to 1 - 9 cm right of his chest's middle, the upper arm through his
// chest; `?cleaveElbow=0` as before)
const CLEAVE_ELBOW = (() => {
  try {
    return !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('cleaveElbow') === '0');
  } catch {
    return true;
  }
})();
const ELBOW_SPRING = Object.freeze({ hold: 14, cut: 30 }); // rad/s: the elbow's pole spring (ELBOW_EASE), holds and cuts
const ELBOW_IN = 0.12; // s: the solver eased onto the arm (ELBOW_EASE)
const ELBOW_EASE = (() => {
  try {
    return !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('elbowEase') === '0');
  } catch {
    return true;
  }
})();
const ELBOW_RATE = 14; // rad/s: the most the elbow swings round the shoulder → wrist line (anim.js ELBOW_RATE)
const TWIST_MAX = 1.6; // rad: the most the forearm turns round its own line
// THE FOREARM'S TWIST, CONTINUOUS (`?foreTwist=a`, ADR-fore-twist; the owner's plan 2026-12-10, step 2: the arm fixed once in
// shared code). The solvers below take the forearm's turn round its own line as "what is left between it and the hand", the
// short way round, then cap it at TWIST_MAX. Measured on the game's hero (moveChecks, 2026-12-10): in the light combo the
// turn it asks for is past the cap on 107 of 192 frames, and where it passes half a turn the short way changes side: the
// forearm flipped +92° to -92° and back within three frames of the first cut (177° a frame) and the elbow jumped 17 then 27
// cm. With `a` the turn is picked among the three ways round (-1, 0, +1 whole turns) by what the hand is left to bend
// after the cap, a change of side costing `hyst` more, and it turns from last frame's at most
// `rate` rad/s. Default off.
export const TRIPO_FORE_TWIST = Object.freeze({ rate: 25, hyst: 0.8 });
const FORE_TWIST = (() => {
  try {
    return typeof location !== 'undefined' && new URLSearchParams(location.search).get('foreTwist') === 'a' ? TRIPO_FORE_TWIST : null;
  } catch {
    return null;
  }
})();
const CHARGE_ELBOW_FADE = 0.15; // s: the solver off into the charge, back on after it (`?tripoCharge=c|d`)
const _eD0i = new THREE.Quaternion(...TRIPO_WRIST).normalize().invert();
const _eW = new THREE.Vector3(), _eS = new THREE.Vector3(), _eT = new THREE.Vector3(), _eP = new THREE.Vector3(), _eC = new THREE.Vector3(), _eE = new THREE.Vector3();
const _eQc = new THREE.Quaternion(), _eQh = new THREE.Quaternion(), _eF = new THREE.Quaternion(), _eQu = new THREE.Quaternion();
const _eQf = new THREE.Quaternion(), _eQx = new THREE.Quaternion();
const _xAxis = new THREE.Vector3(1, 0, 0), _yAxis = new THREE.Vector3(0, 1, 0);

// THE HAND AT REST ON ITS WRIST (`?tripoRest=0` the hand as before; ADR-tripo-hero). The owner, 2026-12-06, of the stand and
// the run, close up: "the right hand holding the sword looks really bad. it looks like its floating, clipping, detached";
// and at the game camera "the sword should look like costume 11 where the sword side is fully visible ... right now it
// looks like the sword is facing down and too thin". Measured standing: the hand 3 cm off the forearm's end and the wrist
// bent 76° (29° - 83° in the run): the pose sets the blade and the hand is carried by it, and _elbow cannot lift the
// elbow far enough to meet it (an elbow hangs). And outside the cuts the blade was turned edge-on (GRIP_ROLL turned back).
// So outside the cuts the hand is set by the forearm instead, at the model's own wrist (TRIPO_WRIST), and the forearm turns
// round its line until the blade lies where the pose holds it: the blade keeps its place, the hand is on the arm, and the
// turned fist (the thumb on the edge) shows the blade's flat. Into a cut it fades out with the grip's roll (FADE_ROLL).
const restOn = (() => {
  try {
    const v = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('tripoRest') : null;
    return v === '0' ? false : v === 'a' ? 'a' : true;
  } catch {
    return true;
  }
})();
// `n` candidate turns round the forearm (then four halvings round the best); a new one wins only `keep` better (no flip
// between two near-equal turns)
const REST_TWIST = Object.freeze({ n: 24, keep: 0.02 });
const REST_RATE = 10; // rad/s: the most the forearm's turn changes
// THE REST TWIST HELD THROUGH THE IDLES (`?restTwist=0` as before; ADR-rest-twist-idle). The owner, 2026-12-10: "while idle,
// gcd's sword movement twirls randomly ... throughout the different idle animations". Measured standing 240 s through the
// idles (the rendered sword, a frame at a time): the shoulder carry rolled the sword round its own line up to 51° a frame
// for 150 frames, the figure-eight 72°, the toss 17°, the put-away 12° (with `?tripoRest=0`, the pose's own sword: 7, 13, 3,
// 5). Two causes in _restHand: (1) its turn was kept relative to the forearm the elbow solver had just set, and that
// solver's own turn flips across ±TWIST_MAX the short way round (+92° to -92° in a frame, ADR-fore-twist): the rest turn
// kept its value and the sword flipped with the forearm, 133° in one frame; (2) when the pose's blade comes near the
// forearm's own line (the blade onto the shoulder, over the head, the eight's loops) every turn of the forearm lays the
// blade about as well, the best turn runs round the arm as fast as REST_RATE lets it, and the sword rolls round with it.
// So: (1) a flip of the solver's turn (`flip` rad or more from last frame's, in one frame) is taken back by the rest's, the
// forearm's whole turn kept; a smooth turn of the solver's own is the hand following the pose and is kept (taken back too,
// at the toss's catch opening out, 66° over four frames, it swung the blade 27° a frame); (2) the rest turn moves only as
// fast as turning the forearm still matters for where the blade lies: REST_RATE times a share of the candidates' spread
// (max - min of the 24 scores), none below `c0`, all of it from `c1`. The same 240 s with both: the blade's worst step
// 139° → 25° a frame (frames over 25°: 23 → 0, over 15°: 84 → 35), the eight's roll 72° → 7°, the shoulder carry's 51° →
// 17° (its swing up is the arm's own turn, the solver following the pose's hand: as fast with the rest turn's rate at 4).
// Tried and dropped: letting the blade go to the pose's where the rest hand cannot reach it (60° and more off: the shoulder,
// the eight, the put-away), as into a cut: the two swords are up to half a turn apart round the blade, so the fade between
// them is itself a twirl (salute, perch and eight 15 - 21° a frame), and a slerp across half a turn changes side (77° in a
// frame); a wrist bent further toward the pose's blade: no better (the roll is round the blade, which a bend does not touch).
export const REST_TWIST_HOLD = Object.freeze({ c0: 0.6, c1: 1.2, flip: Math.PI / 2 });
const REST_HOLD = (() => {
  try {
    return typeof location !== 'undefined' && new URLSearchParams(location.search).get('restTwist') === '0' ? null : REST_TWIST_HOLD;
  } catch {
    return REST_TWIST_HOLD;
  }
})();
// (the owner, 2026-12-06, of the first try, REST_BEND 0.4 and no drop: "something about it doesn't look like the hand
// is holding the sword correctly. like i'm not seeing the bottom tip of the sword. it looks like the sword is the hand".
// The wrist bent 0.4 toward the pose's blade brought the blade within 39° of the forearm's line, and the hilt's end (21 cm
// behind the hand's middle) went into the model's thick forearm: 9 cm off its line, 15 cm before. So the wrist bends
// less and the forearm hangs straighter instead (REST_DROP, round the elbow's hinge; the elbow 41° → 24° bent): the
// blade 19° down as the pose holds it, 53° off the forearm, the hilt's end 14 cm clear; the hand ~7 cm further back,
// 3 cm lower. (0.1 / 0.4 put the hilt 15 cm clear but left the arm all but straight, 18°.)
// `?tripoRest=a`: the first try.)
const REST_BEND = restOn === 'a' ? 0.4 : 0.15; // rad: the most the wrist bends off the model's own toward the pose's blade
const REST_DROP = restOn === 'a' ? 0 : 0.3; // rad: the forearm straightened at the elbow
const REST_STRAIGHT = 0.2; // rad: the least bend the elbow keeps
// the sword in the model's hand frame: the hand (TRIPO_WRIST in the forearm) with the grip's roll undone (Qh = sword · Rz(GRIP_ROLL))
const _rH = new THREE.Quaternion(...TRIPO_WRIST).normalize().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -GRIP_ROLL));
const _rS = new THREE.Quaternion(), _rF = new THREE.Quaternion(), _rQ = new THREE.Quaternion();
const _rB = new THREE.Vector3(), _rT = new THREE.Vector3(), _rP = new THREE.Vector3(), _rP0 = new THREE.Vector3();
// THE WRIST ROLL (ADR-tripo-wrist-roll; the owner, 2026-12-07, of the heavy: "the right arm looks like its detaching/floating and
// empty spots/clips ... during the heavy attack animation transition"). The pose keys the blade and the hand's frame, and the
// elbow solver brings the forearm to the wrist, but not the hand's turn round the grip: at the charge-up and at the cleave the
// glove's cuff faced 80 - 159 degrees away from the forearm (a hand with the arm behind it: a 9 - 16 cm gap from the cuff to the
// sleeve, measured by tests/integration/tripohands.mjs `gap`). A hand rolls on a grip: the sword glove turns round the grip's
// line (its mesh, with its wrist anchor) by what the elbow's side asks beyond `dead`, at most `rate` rad/s, and the arm is solved
// to that wrist again. The blade, the joint and every hit stay where the pose keys them. `?gloveRoll=0`: no roll.
export const TRIPO_WRIST_ROLL = Object.freeze({ dead: 0.6, rate: 90, max: 2.8 });
const wristRollOn = (() => {
  try {
    return !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('gloveRoll') === '0');
  } catch {
    return true;
  }
})();
// THE SLEEVE'S TWIST (ADR-cleave-hold; the owner, 2026-12-07: "the right arm transition from neutral to charge heavy still has
// moments where the right top arm shoulder already looks like its detaching/clipping from the body"). The upper arm is one rigid
// piece; the elbow's bend plane turned it up to 95 - 123 degrees round its own line in the charge-up, and its shoulder cap,
// cut for the arm at rest, turned out from under the cloak. Its meshes are turned back `k` of the twist beyond `dead` (rad),
// as a twist bone shares a twist down the arm. `?armTwist=0`: as before.
// THE HANDS IN FRONT OF HIM (ADR-cleave-hold; the owner, 2026-12-08: "the left hand and arm clips into the body during the
// transition to charge heavy"). The poses were made for costume 11's slimmer body; the Tripo cut is widened (torso 1.3 x 1.15)
// and its cloak's front stands 15 cm before the chest's line at the waist. In the heavy's charge-up the grip came to 15 cm and
// the right glove (slid down the grip toward him) to 11 - 13: inside him, the left elbow folded back through his side to
// reach it. Outside the cuts the sword is eased forward until both gloves clear an ellipse of his front (chest space: rx, rz
// at the waist band y, plus `clear`, at most `max`, over `ease` s). `?handsOut=0`: as before.
export const TRIPO_HANDS_OUT = Object.freeze({ rx: 0.2, rz: 0.16, y: [-0.42, 0.12], clear: 0.06, max: 0.14, ease: 0.06 });
const HANDS_OUT = (() => {
  try {
    return !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('handsOut') === '0');
  } catch {
    return true;
  }
})();
const _hoP = new THREE.Vector3(), _hoQ = new THREE.Quaternion(), _hoQ2 = new THREE.Quaternion();
// THE LEFT ELBOW OUT OF HIS SIDE (the same note: "the left hand and arm clips into the body during the transition to charge
// heavy"). Reaching the grip in front of his middle, the left elbow came to 15 - 24 cm out at his side and 1 - 5 cm behind his
// chest's line: inside the widened torso. While it sits within `x` of his middle (fading over `band`) and behind `z`, the left
// arm is solved again to the same wrist, its elbow's pole pushed `out` to his left and `fwd` forward (eased over `ease` s).
// With `?handsOut=0`, off too.
export const TRIPO_LEFT_ELBOW = Object.freeze({ x: 0.27, band: 0.06, z: 0.12, out: 1.2, fwd: 0.5, ease: 0.08 });
const _leE = new THREE.Vector3(), _leT = new THREE.Vector3(), _leP = new THREE.Vector3(), _leQu = new THREE.Quaternion(), _leEnd = new THREE.Vector3();
export const TRIPO_ARM_TWIST = Object.freeze({ k: 0.7, dead: 0.35 });
const ARM_TWIST_ON = (() => {
  try {
    return !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('armTwist') === '0');
  } catch {
    return true;
  }
})();
/** THE SOLES ON THE FLOOR (ADR-tripo-model-clean, round 3; the owner, 2026-12-08, of the boots after round 2: "fix the feet
 *  clipping into the ground issue", and of the run and the lunge: "yes fix the boots"). Measured frame by frame, the boots'
 *  lowest point against the floor: the stand, the guard and the charge on it (0 to -1 cm, gear/tripo.js BOOT_SOLE), but the
 *  run -6.6 cm, the heavy's release -8.7, the light combo -8.2, the roll -7.5. Two causes: the model's own run clip
 *  (TripoClip) brings the ankle down to 2.7 cm off the floor, where the game's legs keep it at DIM.ankle (7 cm); and in the
 *  cuts and the roll the foot tips 50 - 67° with the shin (the pose's footFlat < 1), its toe or its heel through the floor.
 *  So, last of the pose (after TripoClip and TripoGrip), each leg: an ankle under `ank` x DIM.ankle off the floor is lifted
 *  to it, the leg re-solved (the knee bending on its own side, the foot keeping its turn in the world); then a boot whose
 *  sole is still under the floor turns about its ankle, the least turn that brings its lowest point onto it (`passes`
 *  times: the turn moves which point is lowest). The boot is read off its own meshes once (its farthest point in each of
 *  `dirs` directions over the sphere: whichever end of it tips down is one of them; the lowest point of the flat sole
 *  alone missed the toe's tip on the run's push-off, -6.6 cm). The floor is his root's height. `?soleFloor=0`: as
 *  before. Measured after: every move's boots within 0.4 cm of the floor (stand, guard, charge, release, run, combo, roll). */
export const TRIPO_SOLE_FLOOR = Object.freeze({ ank: 1, dirs: 96, passes: 3, eps: 0.001 });
const soleFloorOn = (() => {
  try {
    return !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('soleFloor') === '0');
  } catch {
    return true;
  }
})();
const _sfA = new THREE.Vector3(), _sfP = new THREE.Vector3(), _sfS = new THREE.Vector3(), _sfT = new THREE.Vector3(), _sfK = new THREE.Vector3(),
  _sfE = new THREE.Vector3(), _sfU = new THREE.Vector3(), _sfQ = new THREE.Quaternion(), _sfQ2 = new THREE.Quaternion(), _sfQ3 = new THREE.Quaternion(),
  _sfM = new THREE.Matrix4(), _sfR = new THREE.Vector3();
export class TripoFeet {
  static for(rig) {
    return soleFloorOn && rig?.loadout?.legs === 'tripo.legs' ? new TripoFeet(rig) : null;
  }
  constructor(rig) {
    this.rig = rig;
    this.soles = ['R', 'L'].map((s) => this._sole(rig.legs[s].foot));
  }
  /** The boot's hull in the foot's space (x, y, z each): its farthest point in each of `dirs` directions spread over the
   *  sphere (a tipped boot's lowest point is one of them: the heel's back, the toe's tip, an edge of the sole). */
  _sole(foot) {
    const N = TRIPO_SOLE_FLOOR.dirs, best = new Float32Array(N).fill(-Infinity), at = new Float32Array(N * 3), v = new THREE.Vector3(), M = new THREE.Matrix4();
    const D = [];
    for (let i = 0; i < N; i++) {
      const y = 1 - (2 * (i + 0.5)) / N, rr = Math.sqrt(1 - y * y), a = i * Math.PI * (3 - Math.sqrt(5));
      D.push([Math.cos(a) * rr, y, Math.sin(a) * rr]);
    }
    foot.updateWorldMatrix(true, true);
    const inv = foot.matrixWorld.clone().invert();
    foot.traverse((o) => {
      if (!o.isMesh || o.userData.rigidBatch || !o.geometry?.attributes?.position) return;
      M.multiplyMatrices(inv, o.matrixWorld);
      const P = o.geometry.attributes.position;
      for (let i = 0; i < P.count; i++) {
        v.fromBufferAttribute(P, i).applyMatrix4(M);
        for (let k = 0; k < N; k++) {
          const d = v.x * D[k][0] + v.y * D[k][1] + v.z * D[k][2];
          if (d > best[k]) (best[k] = d), (at[k * 3] = v.x), (at[k * 3 + 1] = v.y), (at[k * 3 + 2] = v.z);
        }
      }
    });
    // (each point once: many directions share one)
    const seen = new Set(), out = [];
    for (let k = 0; k < N; k++) {
      if (!(best[k] > -Infinity)) continue;
      const key = `${at[k * 3].toFixed(4)},${at[k * 3 + 1].toFixed(4)},${at[k * 3 + 2].toFixed(4)}`;
      if (!seen.has(key)) seen.add(key), out.push(at[k * 3], at[k * 3 + 1], at[k * 3 + 2]);
    }
    return new Float32Array(out);
  }
  step() {
    const r = this.rig, F = TRIPO_SOLE_FLOOR;
    const g = _sfA.setFromMatrixPosition(r.root.matrixWorld).y;
    for (let k = 0; k < 2; k++) {
      const leg = r.legs[k ? 'L' : 'R'], sole = this.soles[k];
      leg.thigh.updateWorldMatrix(true, true);
      // 1. the ankle no lower than the game's own: the leg re-solved to the lifted ankle (pelvis space)
      leg.foot.getWorldPosition(_sfE);
      const need = g + DIM.ankle * F.ank - _sfE.y;
      if (need > F.eps && Number.isFinite(need)) {
        leg.foot.getWorldQuaternion(_sfQ3); // (the foot keeps its turn in the world)
        _sfT.copy(_sfE);
        _sfT.y += need;
        r.pelvis.worldToLocal(_sfT);
        leg.shin.getWorldPosition(_sfK);
        r.pelvis.worldToLocal(_sfK).sub(leg.thigh.position);
        _sfS.copy(leg.thigh.position);
        const beta = solveTwoBone(_sfS, _sfT, _sfK, DIM.thigh, DIM.shin, -1, _sfQ, _sfP);
        if (Number.isFinite(beta) && Number.isFinite(_sfQ.w)) {
          leg.thigh.quaternion.copy(_sfQ);
          leg.shin.rotation.set(beta, 0, 0);
          leg.shin.updateWorldMatrix(true, false);
          leg.foot.quaternion.copy(leg.shin.getWorldQuaternion(_sfQ2).invert().multiply(_sfQ3));
          leg.thigh.updateWorldMatrix(false, true);
        }
      }
      // 2. the sole no lower than the floor: the boot turned about its ankle
      for (let pass = 0; pass < F.passes; pass++) {
        leg.foot.updateWorldMatrix(false, false);
        _sfM.copy(leg.foot.matrixWorld);
        _sfE.setFromMatrixPosition(_sfM);
        let lo = Infinity, li = -1;
        for (let i = 0; i < sole.length; i += 3) {
          if (!Number.isFinite(sole[i + 1])) continue;
          const y = _sfP.set(sole[i], sole[i + 1], sole[i + 2]).applyMatrix4(_sfM).y;
          if (y < lo) (lo = y), (li = i);
        }
        if (li < 0 || !(lo < g - F.eps)) break;
        // the lowest point from the ankle, raised in its own upright plane to the floor's height
        _sfP.set(sole[li], sole[li + 1], sole[li + 2]).applyMatrix4(_sfM).sub(_sfE);
        const L = _sfP.length(), h = Math.hypot(_sfP.x, _sfP.z);
        if (!(L > 1e-4) || !(h > 1e-4)) break;
        const want = Math.max(-L, Math.min(L, g - _sfE.y));
        const turn = Math.asin(want / L) - Math.asin(Math.max(-1, Math.min(1, _sfP.y / L)));
        if (!(turn > 1e-4)) break;
        // (about the level line square to the point's way out from the ankle: lifting it)
        _sfU.set(_sfP.z, 0, -_sfP.x).divideScalar(h);
        _sfR.crossVectors(_sfU, _sfP);
        if (_sfR.y < 0) _sfU.negate();
        leg.foot.getWorldQuaternion(_sfQ3).premultiply(_sfQ.setFromAxisAngle(_sfU, turn));
        leg.shin.getWorldQuaternion(_sfQ2).invert();
        leg.foot.quaternion.copy(_sfQ2.multiply(_sfQ3));
        leg.foot.updateWorldMatrix(false, true);
      }
    }
  }
}

const _wA = new THREE.Vector3(), _wE = new THREE.Vector3(), _wI = new THREE.Quaternion();
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export class TripoGrip {
  static for(rig) {
    return gripRollOn && rig?.loadout?.arms === 'tripo.arms' ? new TripoGrip(rig) : null;
  }
  constructor(rig) {
    this.rig = rig;
    this.w = 1;
    this.pole = new THREE.Vector3();
    this.ok = false;
  }
  /** After the pose (and the Tripo clip): the sword joint turned back by w·GRIP_ROLL round the blade outside the cuts. */
  step(anim, dt) {
    // (linear, and quick into a cut: a light cut's blade moves within ~0.1 s, and the edge it leads with must be set by then)
    // (in the fight stance, refStance.js holds, the guard's blade is set edge to the foe: the cutting grip there too)
    // (`?lockRun=b`: and the run's own with a foe locked on as with none)
    const runs = anim.lockRun?.T.carry ? Math.min(1, Math.max(0, anim.tripoArmW || 0)) : 0;
    const fight = Math.min(1, Math.max(0, anim.fightW || 0)), want = CUT_KEYS.has(anim.key) ? 0 : 1 - fight * (1 - runs);
    this.w = want < this.w ? Math.max(want, this.w - dt / FADE_ROLL[0]) : Math.min(want, this.w + dt / FADE_ROLL[1]);
    // (and there at once, as the rest of that arm is: out of a cut motion/way.js takes the drawn one from the cut to the run,
    // and while the sword still turned in the hand it was bound for, the shorter way round changed sides: 330 deg of roll)
    if (runs > 0 && anim.key === 'loco') this.w = Math.max(this.w, fight * runs);
    if (anim.lockRun?.T.carry) {
      if (anim.key !== this.runKey && (anim.armsIn || anim.cleanIn) && fight > 0.5) this.rest = null;
      this.runKey = anim.key;
    }
    const sw = this.rig.sword;
    if (this.w > 0.002) sw.quaternion.multiply(_qr.setFromAxisAngle(_zAxis, -GRIP_ROLL * this.w));
    // (`?guardCharge=a|b`, tripoPose.js: out of the guard into a cut the hand and blade roll the short way; before the arm
    // solver, so the elbow follows the hand)
    this.twNow = null;
    const GC = guardCharge(this.rig);
    if (GC) this._carry(anim, dt, GC);
    this._handsOut(anim, dt);
    if (elbowOn) this._elbow(anim, dt);
    // (GUARD_HAND: in the guard the sword a half turn round its own line, the glove's wrist onto the forearm; eased)
    if (GUARD_HAND) {
      const gw = wards(anim.key) ? 1 : 0;
      // (`?cleanJoin=a`: where it is going at once, as the rest of his arm is, and motion/way.js turns it over on the way there.
      // Followed while it turned, the shorter way round changed sides close to the end: 87 deg of the blade's roll in a frame)
      if (anim.key !== this.gKey && (gw ? anim.armsIn || anim.cleanIn : anim.armsIn && anim.key === 'loco') && refined('heroStance') !== 'a') this.gw = gw;
      this.gKey = anim.key;
      const g0 = this.gw ?? 0;
      this.gw = gw > g0 ? Math.min(gw, g0 + dt / GUARD_ROLL_T) : Math.max(gw, g0 - dt / GUARD_ROLL_T);
      // (heroStance.js `turn`: none in the guard whose edge is to the foe, its flat being given as it is seen)
      const side = GUARD_ARM[guardRow(anim)]?.turn ?? 1;
      if (this.gw > 0.002) sw.quaternion.multiply(_qr.setFromAxisAngle(_zAxis, side * Math.PI * this.gw * this.gw * (3 - 2 * this.gw)));
    }
    // (not while the sword is off the hand: the toss idle (anim.js _tossSword) has already turned it through its cartwheels,
    // and setting it from the forearm would undo them mid-air; the review of PR 320)
    // (`?tripoRunSword=a`, tripoPose.js: in the clip's run the wrist may bend further, to hold the carry)
    const RS = tripoRunSword(this.rig), arm = Math.min(1, Math.max(0, anim.tripoArmW || 0));
    const bend = RS ? REST_BEND + (RS.bend - REST_BEND) * (RS.game ? Math.min(1, Math.max(0, anim.tripoRunW || 0)) : arm) : REST_BEND;
    if (restOn && this.w > 0.002 && !(anim.toss?.eff > 0.001)) this._restHand(dt, bend);
    else this.restTw = null; // (not run this frame: next time it starts from its own turn, the solver's not carried over)
    // the sword set so the hand's wrist (gear/tripo.js gripAnchor) stays where the arm put the grip: the forearm's end;
    // the free hand's place on the grip follows next frame (anim.gripShift)
    const A = sw.userData.gripAnchor;
    // (the right hand slid down the grip in a two-handed hold, gear/tripo.js TRIPO_GRIP_ORDER: its glove with it; the joint
    // is already set back on the keyed point by anim.js, so the wrist target is `gripSwapK` m behind it)
    const GS = sw.userData.gripSwap;
    if (GS) GS.glove.position.z = -(anim.gripSwapK || 0);
    if (A) {
      _gs.copy(A).applyQuaternion(sw.quaternion).negate();
      sw.position.add(_gs);
      (anim.gripShift ??= new THREE.Vector3()).copy(_gs);
    }
    if (this.outV && anim.gripShift) anim.gripShift.add(this.outV);
    this._wristRoll(anim, dt);
    // (the turn the solvers picked this frame, for `?foreTwist`: not read back off the forearm, where the rest hand has
    // added its own turn (_restHand); none picked (the solver off), none kept)
    if (FORE_TWIST) this.tw0 = this.twNow ?? null;
    this._armTwist();
    this._leftElbow(anim, dt);
    if (GC) {
      (this.lastQ ??= new THREE.Quaternion()).copy(sw.quaternion);
      this.lastKey = anim.key;
    }
  }

  /** The forearm's turn round its own line for the turn `raw` (rad, the short way round) the hand asks for: capped at
   *  TWIST_MAX; with `?foreTwist=a` (FORE_TWIST) continuous from last frame's (`this.tw0`): of the three ways round, the
   *  one that leaves the hand the least to bend past the cap (a change of side costs `hyst` more), turned to at most
   *  `rate` rad/s. Allocates nothing. */
  _twist(raw, dt) {
    const cap = (t) => Math.max(-TWIST_MAX, Math.min(TWIST_MAX, t));
    const F = FORE_TWIST, t0 = this.tw0;
    if (!F || t0 == null || !(dt > 0) || !Number.isFinite(raw)) return (this.twNow = cap(raw));
    let best = cap(raw), cost = Infinity;
    for (let k = -1; k <= 1; k++) {
      const c = raw + k * 2 * Math.PI, cc = cap(c);
      const e = Math.abs(c - cc) + (Math.abs(cc - t0) > Math.PI / 2 ? F.hyst : 0);
      if (e < cost) (cost = e), (best = cc);
    }
    const lim = F.rate * dt;
    return (this.twNow = t0 + Math.max(-lim, Math.min(lim, best - t0)));
  }

  /** THE HANDS IN FRONT OF HIM (TRIPO_HANDS_OUT): outside the cuts, the sword (both hands on it) eased forward, chest space,
   *  until both gloves are a glove's width in front of his torso. Body space on the sword; allocates nothing. */
  _handsOut(anim, dt) {
    const r = this.rig, sw = r.sword, H = TRIPO_HANDS_OUT;
    let need = 0;
    // (the guard, the stand and the heavy's charge-up and hold: the heavy's coil plays as an 'attack' on heavyThrust* until the
    // charge takes over; never a cut, whose blade is the hit)
    const hold = anim.key === 'charge' || wards(anim.key) || (anim.key === 'attack' && /^heavyThrust/.test(anim.atkAnim?.clip ?? '')) || !CUT_KEYS.has(anim.key);
    if (HANDS_OUT && hold && !(anim.toss?.eff > 0.001) && r.chest && sw.parent) {
      r.chest.updateWorldMatrix(true, false);
      for (let i = 0; i < 2; i++) {
        _hoP.copy(sw.position);
        // (the right glove: slid gripSwapK down the grip in a two-handed hold, TRIPO_GRIP_ORDER)
        if (i === 1) {
          if (!(anim.gripSwapK > 1e-4)) continue;
          _hoP.addScaledVector(_gzV.copy(_zAxis).applyQuaternion(sw.quaternion), -anim.gripSwapK);
        }
        sw.parent.localToWorld(_hoP);
        r.chest.worldToLocal(_hoP);
        if (_hoP.y < H.y[0] || _hoP.y > H.y[1]) continue;
        const u = _hoP.x / H.rx;
        if (Math.abs(u) >= 1) continue;
        need = Math.max(need, H.rz * Math.sqrt(1 - u * u) + H.clear - _hoP.z);
      }
    }
    const want = Math.max(0, Math.min(H.max, need)), k0 = this.out ?? 0;
    const k = dt > 0 ? k0 + (want - k0) * Math.min(1, dt / H.ease) : k0;
    this.out = Number.isFinite(k) ? k : 0;
    if (this.out < 1e-4) {
      this.outV?.set(0, 0, 0);
      return;
    }
    // (chest +z, in the sword's parent's space)
    r.chest.getWorldQuaternion(_hoQ);
    sw.parent.getWorldQuaternion(_hoQ2).invert();
    (this.outV ??= new THREE.Vector3()).set(0, 0, this.out).applyQuaternion(_hoQ).applyQuaternion(_hoQ2);
    sw.position.add(this.outV);
  }

  /** THE LEFT ELBOW OUT OF HIS SIDE (TRIPO_LEFT_ELBOW): with both hands on the grip outside the cuts, the left arm solved again
   *  to the same wrist with its elbow swung out to his left and forward while it sits inside his torso; its forearm keeps its
   *  turn. Chest space; allocates nothing; a non-finite result leaves the arm as it was. */
  _leftElbow(anim, dt) {
    const r = this.rig, A = r.arms?.L, E = TRIPO_LEFT_ELBOW;
    let want = 0;
    if (A && HANDS_OUT && anim.gripSwapK > 1e-4 && (this.out ?? 0) >= 0 && (anim.key === 'charge' || wards(anim.key) || (anim.key === 'attack' && /^heavyThrust/.test(anim.atkAnim?.clip ?? '')))) {
      A.fore.getWorldPosition(_leE);
      r.chest.worldToLocal(_leE);
      const side = Math.sign(A.upper.position.x || 1);
      want = Math.max(0, Math.min(1, (E.x - side * _leE.x) / E.band)) * (_leE.z < E.z ? 1 : 0);
    }
    const w0 = this.lw ?? 0;
    this.lw = dt > 0 ? w0 + (want - w0) * Math.min(1, dt / E.ease) : w0;
    if (!(this.lw > 0.002) || !A) return;
    const a = DIM.upperArm, b = DIM.foreArm, side = Math.sign(A.upper.position.x || 1);
    // the wrist where it is, the elbow where it is, in chest space
    A.fore.localToWorld(_leT.set(0, -b, 0));
    r.chest.worldToLocal(_leT);
    A.fore.getWorldPosition(_leE);
    r.chest.worldToLocal(_leE);
    _leP.copy(_leE).sub(A.upper.position).normalize();
    _leP.x += side * E.out * this.lw;
    _leP.z += E.fwd * this.lw;
    const q = A.fore.quaternion, tw = 2 * Math.atan2(q.y, q.w);
    const beta = solveTwoBone(A.upper.position, _leT, _leP, a, b, 1, _leQu, _leEnd);
    if (!Number.isFinite(beta) || !Number.isFinite(_leQu.w) || !Number.isFinite(tw)) return;
    A.upper.quaternion.copy(_leQu);
    A.fore.quaternion.setFromAxisAngle(_xAxis, -beta).multiply(_qr.setFromAxisAngle(_yAxis, tw));
  }

  /** THE SLEEVE'S TWIST (TRIPO_ARM_TWIST): the sword upper arm's meshes turned back round the arm's own line by a share of its
   *  twist, so the shoulder cap stays seated on the shoulder. Only the meshes: the elbow, the forearm and the hand are where the
   *  arm put them. Allocates nothing after the first frame. */
  _armTwist() {
    const U = this.rig.arms?.R?.upper;
    if (!U || !ARM_TWIST_ON) return;
    if (!this.twistMeshes) {
      this.twistMeshes = U.children.filter((o) => o.isMesh).map((o) => ({ o, q: o.quaternion.clone(), p: o.position.clone() }));
    }
    const q = U.quaternion, T = TRIPO_ARM_TWIST;
    const tw = wrap(2 * Math.atan2(q.y, q.w));
    const c = -Math.sign(tw) * T.k * Math.max(0, Math.abs(tw) - T.dead);
    if (!Number.isFinite(c)) return;
    this.sleeve = c; // (`?thrust=f` draws them with a turn of its own: motion/sleeveTurn.js)
    _qr.setFromAxisAngle(_yAxis, c);
    for (const m of this.twistMeshes) {
      m.o.quaternion.copy(m.q).premultiply(_qr);
      m.o.position.copy(m.p).applyQuaternion(_qr);
    }
  }

  /** THE WRIST ROLL (TRIPO_WRIST_ROLL): the sword glove turned round the grip toward the elbow's side, the arm solved to its
   *  wrist again; the joint (the blade) is not touched. Allocates nothing; a non-finite result leaves the arm as it was. */
  _wristRoll(anim, dt) {
    const r = this.rig, A = r.arms?.R, sw = r.sword, GS = sw.userData.gripSwap, A0 = sw.userData.gripAnchor;
    if (!GS || !A0 || !A) return;
    const W = TRIPO_WRIST_ROLL;
    let want = 0;
    if (wristRollOn && !(anim.toss?.eff > 0.001) && dt > 0) {
      // the elbow's side of the grip, in the sword's frame: the wrist's offset from the grip's line (A0) should lie that way
      A.fore.getWorldPosition(_wE);
      r.body.worldToLocal(_wE).sub(sw.position).applyQuaternion(_wI.copy(sw.quaternion).invert());
      const d = wrap(Math.atan2(_wE.y, _wE.x) - Math.atan2(A0.y, A0.x));
      want = Number.isFinite(d) ? Math.sign(d) * Math.min(W.max, Math.max(0, Math.abs(d) - W.dead)) : 0;
    }
    const R0 = this.roll || 0, lim = W.rate * Math.max(dt, 0);
    const roll = R0 + Math.max(-lim, Math.min(lim, wrap(want - R0)));
    this.roll = Number.isFinite(roll) ? roll : 0;
    GS.glove.rotation.z = this.roll;
    if (Math.abs(this.roll) < 1e-3) return;
    // the wrist the rolled glove has (chest space), and the elbow where it is
    // (… with the glove where it is on the grip: slid `gripSwapK` down it in a two-handed hold, TRIPO_GRIP_ORDER. Left out, the
    // arm was solved to a wrist 12 cm up the grip from the glove: the forearm ran through the glove in the guard, and in the
    // cleave the hand hung off the forearm's line by 10 - 17 cm; the owner, 2026-12-08: "the hand/fingers are clumped
    // together with the wrist", "at the 1.27 s mark the right hand completely gets detached")
    _wA.copy(A0).applyAxisAngle(_zAxis, this.roll);
    _wA.z += GS.glove.position.z;
    _wA.applyQuaternion(sw.quaternion).add(sw.position);
    r.body.localToWorld(_wA);
    r.chest.worldToLocal(_wA);
    r.chest.updateWorldMatrix(true, false);
    r.chest.getWorldQuaternion(_eQc).invert();
    r.body.getWorldQuaternion(_eQh);
    _eQh.premultiply(_eQc).multiply(sw.quaternion).multiply(_qr.setFromAxisAngle(_zAxis, this.roll + GRIP_ROLL));
    // (the elbow where the arm has it: tried, and worse in the charge-up: the elbow the rolled hand asks for)
    A.fore.getWorldPosition(_eE);
    r.chest.worldToLocal(_eE).sub(A.upper.position);
    const beta = solveTwoBone(A.upper.position, _wA, _eE, DIM.upperArm, DIM.foreArm, 1, _eQu, _eP);
    if (!Number.isFinite(beta) || !Number.isFinite(_eQu.w)) return;
    _eQf.setFromAxisAngle(_xAxis, -beta);
    _eQx.copy(_eQu).multiply(_eQf).invert().multiply(_eQh).multiply(_eD0i);
    if (_eQx.w < 0) _eQx.set(-_eQx.x, -_eQx.y, -_eQx.z, -_eQx.w);
    const tw = this._twist(2 * Math.atan2(_eQx.y, _eQx.w), dt);
    _eQf.multiply(_qr.setFromAxisAngle(_yAxis, tw));
    A.upper.quaternion.copy(_eQu);
    A.fore.quaternion.copy(_eQf);
  }


  /** OUT OF THE GUARD INTO A CUT (`?guardCharge=a|b`, ADR-guard-charge): the frame the guard ('block') gives way to an
   *  attack or the charge, what is left between the sword as it was drawn last frame (the guard's flat and its half turn
   *  in the hand) and as the cut has it now becomes one turn, the shorter way round (≤ 180°), let go over GC.carry s; the
   *  guard's own half turn is dropped at once (its 180° is in that turn). Body space; allocates nothing after the first. */
  _carry(anim, dt, GC) {
    const sw = this.rig.sword, key = anim.key;
    if (wards(this.lastKey) && (key === 'attack' || key === 'charge') && this.lastQ) {
      (this.cq ??= new THREE.Quaternion()).copy(this.lastQ).multiply(_qc.copy(sw.quaternion).invert());
      if (this.cq.w < 0) this.cq.set(-this.cq.x, -this.cq.y, -this.cq.z, -this.cq.w);
      this.ct = 0;
      this.gw = 0;
    }
    if (!(this.ct < GC.carry) || !this.cq) return;
    this.ct += dt;
    const u = Math.min(1, this.ct / GC.carry), s = u * u * (3 - 2 * u);
    if (Number.isFinite(this.cq.w)) sw.quaternion.premultiply(_qc.copy(this.cq).slerp(_qI, s));
  }

  /** Outside the cuts, THE HAND FOLLOWS THE FOREARM (tripoRest): the hand at the model's own wrist on the forearm
   *  (TRIPO_WRIST), the forearm turned round its own line by the angle that lays the blade closest to where the pose
   *  holds it (REST_TWIST: candidates, then one refinement, never faster than REST_RATE). Weighted by this.w (1 outside the
   *  cuts, 0 in one). Allocates nothing. */
  _restHand(dt, bendMax = REST_BEND) {
    const r = this.rig, A = r.arms?.R, sw = r.sword;
    if (!A || !sw.parent) return;
    sw.parent.updateWorldMatrix(true, false);
    A.fore.updateWorldMatrix(true, false);
    // the pose's blade (world): where the blade should still point
    sw.getWorldQuaternion(_rS);
    _rB.set(0, 0, 1).applyQuaternion(_rS);
    // (the forearm hung REST_DROP straighter at the elbow, the sword carried to its new end)
    // (never past REST_STRAIGHT short of a straight arm: the elbow's bend now, the forearm's line against the upper arm's)
    const bend = Math.acos(Math.max(-1, Math.min(1, -_rT.set(0, -1, 0).applyQuaternion(A.fore.quaternion).y)));
    const drop = Math.min(REST_DROP, Math.max(0, bend - REST_STRAIGHT)) * this.w;
    if (drop > 1e-4) {
      A.fore.localToWorld(_rP0.set(0, -DIM.foreArm, 0));
      A.fore.quaternion.premultiply(_qr.setFromAxisAngle(_xAxis, drop));
      A.fore.updateWorldMatrix(false, false);
      A.fore.localToWorld(_rP.set(0, -DIM.foreArm, 0));
      sw.parent.worldToLocal(_rP);
      sw.parent.worldToLocal(_rP0);
      if (Number.isFinite(_rP.x + _rP.y + _rP.z + _rP0.x + _rP0.y + _rP0.z)) sw.position.add(_rP.sub(_rP0));
    }
    A.fore.getWorldQuaternion(_rF);
    // (REST_HOLD: the forearm's own turn round its line as the solver left it, Rx·Ry; last frame's whole turn carried on
    // from it: a flip of the solver's turn is taken back here)
    const HOLD = REST_HOLD, q0 = A.fore.quaternion, tw0 = 2 * Math.atan2(q0.y, q0.w);
    const jump = HOLD && this.restTw != null && Number.isFinite(tw0) ? wrap(this.restTw - tw0) : 0;
    const from = this.rest == null ? null : HOLD && Math.abs(jump) > HOLD.flip ? this.rest + jump : this.rest;
    const score = (t) => _rT.set(0, 0, 1).applyQuaternion(_rQ.copy(_rF).multiply(_qr.setFromAxisAngle(_yAxis, t)).multiply(_rH)).dot(_rB);
    let best = from ?? 0, bs = score(best), lo = Infinity, hi = -Infinity;
    for (let k = 0; k < REST_TWIST.n; k++) {
      const t = -Math.PI + (2 * Math.PI * k) / REST_TWIST.n, s = score(t);
      if (s < lo) lo = s;
      if (s > hi) hi = s;
      if (s > bs + REST_TWIST.keep) (bs = s), (best = t);
    }
    for (let st = Math.PI / REST_TWIST.n, i = 0; i < 4; i++, st *= 0.5) {
      const a = score(best - st), b = score(best + st);
      if (a > bs && a >= b) (bs = a), (best -= st);
      else if (b > bs) (bs = b), (best += st);
    }
    // (continuous: the shortest way round from last frame's, at most REST_RATE; REST_HOLD: slower as the turn matters less)
    if (from != null && dt > 0) {
      let d = best - from;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      const k = HOLD ? Math.min(1, Math.max(0, (hi - lo - HOLD.c0) / (HOLD.c1 - HOLD.c0))) : 1;
      const lim = REST_RATE * dt * k;
      best = from + Math.max(-lim, Math.min(lim, d));
    }
    this.restTw = Number.isFinite(tw0) ? tw0 : null;
    if (!Number.isFinite(best)) return;
    // (kept within one turn: stepped on from last frame's, it wound up whole turns while an idle antic turned the wrist
    // round; at w 1 a whole turn shows nothing, but out of every cut w fades in from 0 and `best * w` swept the sword
    // through each stored turn, a windmill after every light swing that grew with each antic; the owner, 2026-12-08)
    // (only at full weight or none, where a whole turn shows nothing: mid-fade `best * w` must stay continuous, a wrap
    // across ±π there would snap the forearm by nearly half a turn in one frame)
    const w = this.w;
    if (w >= 1 || w <= 0) best = wrap(best);
    this.rest = best;
    // the forearm turned (by the weight), then the sword set from it: the hand on the model's wrist
    A.fore.quaternion.multiply(_qr.setFromAxisAngle(_yAxis, best * w));
    A.fore.updateWorldMatrix(false, false);
    A.fore.getWorldQuaternion(_rQ).multiply(_rH);
    // (and the wrist bent toward the pose's blade, at most REST_BEND: a wrist dips the point, a hand at rest is not rigid)
    _rT.set(0, 0, 1).applyQuaternion(_rQ);
    const dip = Math.min(bendMax, Math.acos(Math.max(-1, Math.min(1, _rT.dot(_rB)))));
    _rT.cross(_rB);
    if (dip > 1e-4 && _rT.lengthSq() > 1e-10) _rQ.premultiply(_qr.setFromAxisAngle(_rT.normalize(), dip));
    sw.parent.getWorldQuaternion(_rS).invert();
    _rQ.premultiply(_rS);
    if (Number.isFinite(_rQ.w)) sw.quaternion.slerp(_rQ, w);
  }

  /** The sword arm set by the hand (tripoElbow): the elbow where the fist's grip puts the forearm (TRIPO_WRIST), the
   *  forearm turned round its own line to the hand. Neither the hand nor the blade moves: only the upper arm and the
   *  forearm. Chest space; allocates nothing; a non-finite result leaves the arm as the pose put it. */
  _elbow(anim, dt) {
    const r = this.rig, A = r.arms?.R, sw = r.sword;
    // (the Tripo clip's own arms are left as they are; `?tripoCharge=c|d`: the charge keeps the pose's elbow, out at his side,
    // tripoPose.js: the solver stood the forearm under the hilt)
    // (eased both ways over CHARGE_ELBOW_FADE: back on at the release the solver's elbow would land in one frame)
    // (and `?tripoGuard=a|b`: the guard's elbow hangs as the pose puts it, the solver kept only TG.solver of the way)
    const TG = wards(anim.key) ? tripoGuard(this.rig) : null;
    const off = anim.key === 'charge' && tripoCharge(this.rig) ? 1 : TG ? 1 - TG.solver : 0;
    this.chargeOff = off > (this.chargeOff ?? 0) ? Math.min(off, (this.chargeOff ?? 0) + dt / CHARGE_ELBOW_FADE) : Math.max(off, (this.chargeOff ?? 0) - dt / CHARGE_ELBOW_FADE);
    const c0 = (1 - Math.min(1, Math.max(0, anim.tripoArmW || 0))) * (1 - this.chargeOff);
    // (eased in, ELBOW_IN s: from the stand, where the model's own clip holds the arm, the solver took the arm in one frame
    // and the elbow jumped 18 cm; the owner, 2026-12-08: "the right arm and elbow animation and movement looks unnatural and
    // buggy" in the charge-up. `?elbowEase=0`: as before)
    const cw0 = this.cw ?? c0;
    const c = ELBOW_EASE && dt > 0 && c0 > cw0 ? cw0 + (c0 - cw0) * Math.min(1, dt / ELBOW_IN) : c0;
    this.cw = c;
    if (!A || c < 0.002) {
      this.ok = false;
      return;
    }
    const a = DIM.upperArm, b = DIM.foreArm;
    r.chest.updateWorldMatrix(true, false);
    // the wrist (the forearm's end: the sword joint before the grip's shift) and the hand's frame, in chest space
    _eT.copy(sw.position);
    // (… or, with the right hand slid down the grip (TRIPO_GRIP_ORDER), `gripSwapK` m behind the joint, along the blade)
    if (anim.gripSwapK > 1e-4 && sw.userData.gripSwap) _eT.addScaledVector(_gzV.copy(_zAxis).applyQuaternion(sw.quaternion), -anim.gripSwapK);
    r.body.localToWorld(_eT);
    r.chest.worldToLocal(_eT);
    r.chest.getWorldQuaternion(_eQc).invert();
    r.body.getWorldQuaternion(_eQh);
    _eQh.premultiply(_eQc).multiply(sw.quaternion).multiply(_qr.setFromAxisAngle(_zAxis, GRIP_ROLL));
    // the elbow the hand asks for: the forearm as the model's own wrist holds it (TRIPO_WRIST), a forearm back from the wrist
    _eF.copy(_eQh).multiply(_eD0i);
    _eW.set(0, 1, 0).applyQuaternion(_eF).multiplyScalar(b).add(_eT).sub(A.upper.position).normalize();
    // (the elbow the pose chose, for the share ELBOW_K leaves it; and the owner, 2026-12-06, of the second cut's end: "the
    // elbow is still not in the right angle". The fist asked for the elbow out level with the shoulder, a wing; a sword
    // arm's elbow hangs (docs/motion-ref-claude: elbows down, wide only overhead). Past the cap the hand gets less of
    // the way, down to the pose's own elbow)
    _eC.set(0, -a, 0).applyQuaternion(A.upper.quaternion).normalize();
    // (an elbow hangs: below the lower of the shoulder and the hand, unless the hands are above his head, ELBOW_HIGH)
    const sy = A.upper.position.y;
    const top = _eT.y > sy + ELBOW_HIGH ? sy + ELBOW_OVER : Math.min(sy, _eT.y) + ELBOW_OVER;
    // (`?heroStance=b`, heroStance.js `fist`: in the stance the elbow stands where the row has it, out at his right)
    const own = anim.key === 'loco' ? holdFist() : null, stood = own === null ? 0 : Math.min(1, Math.max(0, anim.fightW || 0)) * (1 - Math.min(1, Math.max(0, anim.moveW || 0)));
    for (let i = 0, k = ELBOW_K + ((own ?? 0) - ELBOW_K) * stood; i < 3; i++, k *= 0.5) {
      _eP.copy(_eW).multiplyScalar(i === 2 ? 0 : k).addScaledVector(_eC, i === 2 ? 1 : 1 - k);
      solveTwoBone(A.upper.position, _eT, _eP, a, b, 1, _eQu, _eE);
      if (A.upper.position.y + _eS.set(0, -a, 0).applyQuaternion(_eQu).y <= top) break;
    }
    // (`?tripoChargeArm`, tripoPose.js: in the charge the elbow's pole is leant out to his side by CHARGE_ELBOW_OUT; as the
    // wind-up's grip came forward the fist asked for an elbow through the middle of his chest, 4 cm from it, then back out)
    const cleave = CLEAVE_ELBOW && anim.key === 'attack' && /^cleave/.test(anim.atkAnim?.clip ?? '');
    if ((anim.key === 'charge' || cleave) && tripoChargeFlat(r)) {
      _eP.normalize();
      _eP.x += Math.sign(A.upper.position.x || -1) * (cleave ? CLEAVE_ELBOW_OUT : CHARGE_ELBOW_OUT);
    }
    // (turned toward it at most ELBOW_RATE: as the hand spins in a cut the elbow it asks for can jump; starting again, from
    // the elbow the pose has, not from wherever the solver last left it)
    if (!this.ok && ELBOW_EASE) (this.pole.copy(_eC)), (this.ok = true), this.poleV?.set(0, 0, 0);
    if (this.ok && dt > 0 && ELBOW_EASE) {
      // (a critically damped spring on the pole, not a capped turn: the capped turn swung the elbow at its full rate and
      // stopped it dead, 4.7 cm a frame to 0.9 while the hand held still. Stiffer in a cut, where the elbow must keep up)
      const hold = anim.key === 'charge' || wards(anim.key) || (anim.key === 'attack' && /^heavyThrust/.test(anim.atkAnim?.clip ?? ''));
      const w = hold ? ELBOW_SPRING.hold : ELBOW_SPRING.cut, V = (this.poleV ??= new THREE.Vector3());
      _eP.normalize();
      for (let n = Math.max(1, Math.ceil(dt / 0.01)), h = dt / n, i = 0; i < n; i++) {
        V.addScaledVector(_eS.copy(_eP).sub(this.pole), w * w * h).multiplyScalar(Math.max(0, 1 - 2 * w * h));
        this.pole.addScaledVector(V, h);
      }
      // (a NaN from a degenerate frame: back on the pose's own pole, the spring at rest)
      const ok = Number.isFinite(_eS.copy(this.pole).normalize().angleTo(_eP));
      _eP.copy(this.pole);
      if (!ok) { _eP.copy(_eC); V.set(0, 0, 0); }
    } else if (this.ok && dt > 0) {
      const ang = this.pole.angleTo(_eP), lim = ELBOW_RATE * dt;
      if (ang > lim) _eP.normalize().sub(this.pole).multiplyScalar(lim / ang).add(this.pole);
    }
    if (!(_eP.lengthSq() > 1e-8)) return;
    this.pole.copy(_eP.normalize());
    this.ok = true;
    const beta = solveTwoBone(A.upper.position, _eT, this.pole, a, b, 1, _eQu, _eE);
    if (!Number.isFinite(beta) || !Number.isFinite(_eQu.w)) return;
    _eQf.setFromAxisAngle(_xAxis, -beta);
    // the forearm's turn round its own line: what is left between it and the hand, toward the model's wrist (TWIST_MAX)
    _eQx.copy(_eQu).multiply(_eQf).invert().multiply(_eQh).multiply(_eD0i);
    if (_eQx.w < 0) _eQx.set(-_eQx.x, -_eQx.y, -_eQx.z, -_eQx.w);
    const tw = this._twist(2 * Math.atan2(_eQx.y, _eQx.w), dt);
    _eQf.multiply(_qr.setFromAxisAngle(_yAxis, tw));
    A.upper.quaternion.slerp(_eQu, c);
    A.fore.quaternion.slerp(_eQf, c);
  }
}
