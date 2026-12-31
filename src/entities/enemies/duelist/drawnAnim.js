import * as THREE from 'three';
import { HeroAnimator, P } from '../../player/anim.js';
import { DIM } from '../../player/heroDims.js';
import { clamp, smoothstep, wrapAngle } from '../../../core/math.js';
import { Reacts } from './drawnReact.js';
import { goBy, newWalk, sinks, walkGait } from './walk.js';
import { soleOf, rollSole } from './soles.js';
import { Trunk } from './trunk.js';
import { Footing } from './clipGait.js';
import { Footwork } from './footwork.js';
import { Strides } from './strides.js';
import { Joints } from './joints.js';
import { DrawnCloth } from './drawnCloth.js';

// THE ANIMATOR A DUELIST IS DRAWN WITH (`?anatomy=`; drawnBody.js says why there are two): the hero's, with what a boss's body
// asks of it. Every piece is off unless anatomy.js says so: with none on it poses to the last digit as the one the fight is
// played on.

const _roll = { on: 0, up: 0 }, _t = new THREE.Vector3(), _q = new THREE.Quaternion(), ANK = DIM.ankle;
const WHIP = [14, 42]; // rad/s: the fastest his head goes round on his chest; in a turn right round (trunk.js)
const REACH = 0.985 * (DIM.thigh + DIM.shin), TIPTOE = 0.8, HEEL = 0.45, AHEAD = 0.16, ROLLS = 14; // m, rad: how far from its hip a standing foot's ankle is; how high its heel comes for it, or, this far ahead of him, its toes; rad/s: how fast
const KICKED = 0.1; // s: a kicking leg gives back what it was opened by
// on foot his body turns faster than his feet step: a standing foot comes round on its ball once its toes are this far (rad) off
// where the stride has them, no faster than `most` (rad/s), and one in the air comes down turned the way he will face (at most `lead` ahead, `soon` s on)
const ROUND = { off: 0.42, ball: 0.11, most: 9, lead: 0.7, soon: 0.16 };
// down from a jump out of the way his legs have him up again no faster than this (m/s², m/s; model m); `from`: s into it, he is on his way down
const UP = { push: 7, most: 0.8, from: 0.3, of: new Set(['backstep', 'sidestep']) };
/** `q` turned by `h` rad about its own x (a foot: + the heel up). */
function pitchBy(q, h) {
  const s = Math.sin(h / 2), c = Math.cos(h / 2), x = q.x, y = q.y, z = q.z, w = q.w;
  return q.set(x * c + w * s, y * c + z * s, z * c - y * s, w * c - x * s);
}

export class DrawnAnimator extends HeroAnimator {
  constructor(rig, pilot, poses, opts = {}) {
    super(rig, pilot, poses, opts);
    this.kitId = opts.kitId ?? '';
    this.sole = soleOf(this.kitId); // his own feet (soles.js)
    this.pieces = null; // anatomy.js, set by drawnBody.js before each pose
    this.reacts = new Reacts(this); // a blow goes through him (`react`)
    this.wk = newWalk();
    // the pitch of each foot (R, L; rad): + up on its ball, - on its heel. What the pose asks, and what it has
    this.rollTo = [0, 0];
    this.rollAt = [0, 0];
    this.kicked = [0, 0]; // how far each leg is opened past where its foot was put, as a kick's (_openAsKicked)
    // a model's own clip over him (clipGait.js): how much of his legs it has, how much of that is a walk or a run, and that one's
    // stride: how long a foot stands, half the way it goes under him, its middle, the pace over what its cadence allows
    this.clipLegs = this.clipGoes = 0;
    this.clipMove = null; // … how much of them is a move's clip, for a model that says so (_walks)
    this.clipStep = { beta: 0.6, exc: 0.3, mid: 0, fast: 1 };
    this.footing = new Footing(this.sole);
    this._ask = (i, F) => this._footNow(i, F);
    this.trunk = new Trunk(this);
    this.host = null; // the duelist as this body sees him (drawnBody.js)
    this.footwork = new Footwork(this);
    this.strides = new Strides(this);
    this.joints = new Joints(this);
    this.cloth = null; // what hangs on him (drawnCloth.js), made when its piece is first on
    this.dressed = new WeakMap(); // (_over)
    this.neckYaw.rib = NaN; // which way his chest faced (_neckYaw)
    this.up = { on: false, y: 0, v: 0 }; // his hips on their way up (_upAgain)
    this.poses = this._poses;
  }

  /** The pose set he plays (his own, or the drawn body's: drawnBody.js), with this body's pieces over its clips. */
  get poses() {
    return this._poses;
  }
  set poses(set) {
    this._poses = this.dressed ? this._over(set) : set;
  }
  _over(set) {
    const duel = set?.duel;
    if (!duel || duel.own) return set;
    let own = this.dressed.get(set);
    if (!own) {
      const his = (p, A) => {
        const def = this.def;
        if (this.pieces?.trunk && def?.kit) this.def = this.trunk.on(def); // (each part of him at its own moment)
        duel(p, A);
        this.def = def;
        if (this.pieces?.react) this.reacts.perform(p); // (a reaction with lines of its own)
      };
      his.own = true;
      this.dressed.set(set, (own = { ...set, duel: his }));
    }
    return own;
  }

  update(dt, ...rest) {
    const re = this.pieces?.react ? this.reacts : this.reacts?.off();
    re?.before(dt);
    this.rollTo[0] = this.rollTo[1] = 0;
    this.clipLegs = 0;
    if (this.pieces?.any) this.joints.begin();
    if (this.pieces?.trunk) this.trunk.follow(dt);
    super.update(dt, ...rest);
    re?.after();
  }

  play(...a) {
    this.trunk?.unturned(this.cur);
    this.footwork?.handOver();
    if (this.pieces?.react) this.reacts.handOver();
    super.play(...a);
  }

  /** The pose, and what a blow does to it on the way to his joints (`cur` itself never has it) → `_worn`: as he is drawn. */
  apply(p) {
    const re = this.reacts;
    if (!re || this.pieces?.look) return super.apply(p);
    this._worn.set(p);
    super.apply(this.pieces?.react && re.busy ? re.wave(this._worn) : p);
  }

  /** (a knee he goes down on: as far down as his soles are, `reacts.low`) */
  _hingeFloor(parent, S, end, mid, floor, out, outX) {
    const low = this.pieces?.react && parent === this.rig.pelvis ? this.reacts.low : 0;
    return super._hingeFloor(parent, S, end, mid, floor - low, out, outX);
  }

  reset() {
    if (this.trunk) this.trunk.round.ok = this.trunk.round.put = false;
    super.reset();
    this.cloth?.reset();
  }

  _gait(sp) {
    if (this.pieces?.trunk) this.turnLag = 0; // (how he comes round after his root: trunk.js)
    if (this.pieces?.walk) walkGait(this, sp);
    else super._gait(sp);
  }

  /** How high a step on the spot goes (m): one of a hand's breadth is a foot put right, not a stamp (anim.js `_feet`). `x, z`: how far it is
   *  in his own space; over the floor it goes round with him as well (a man who turned to face the hero dragged its toes a foot's length). */
  stepRise(x, z) {
    if (!this.pieces?.walk) return 0.05;
    const w = this.trunk?.round.rate;
    return 0.016 + 0.034 * smoothstep(0.06, 0.3, Math.hypot(x, z) + (w ? 0.06 * Math.abs(w) : 0));
  }

  /** His head on his chest: in a turn right round it goes as fast as trunk.js has it. And a head that goes on looking where it looks
   *  while the chest turns away under it does not turn (held to the chest's pace, a cut that turns him in one frame took his face off the
   *  hero with it, and the freeze of the hit kept it there). */
  _neckYaw(hy) {
    const st = this.neckYaw, dt = this.frameDt, was = st.rib, r = this.rig, most = this.neckMax;
    const q = _q.copy(r.body.quaternion).multiply(r.pelvis.quaternion).multiply(r.spine.quaternion);
    // (which way his chest faces; one tipped right over faces no way round)
    st.rib = 1 - 2 * (q.x * q.x + q.z * q.z) > 0.35 ? Math.atan2(2 * (q.x * q.z + q.w * q.y), 1 - 2 * (q.x * q.x + q.y * q.y)) : NaN;
    if (!(this.pieces?.trunk && this.key === 'duel' && st.ok && dt > 0)) return super._neckYaw(hy);
    const turned = wrapAngle(st.rib - was), stays = turned === turned ? clamp(st.v - turned, -most, most) : st.v, w = WHIP[this.trunk.turn.k > 0 ? 1 : 0] * dt;
    return (st.v = clamp(clamp(wrapAngle(hy || 0), -most, most), Math.min(st.v, stays) - w, Math.max(st.v, stays) + w));
  }

  /** His feet in a move (footwork.js). On his way home they go with his hips (trunk.js). */
  _feetClip(dt) {
    const pl = this.player, t = pl.animT;
    if (this.pieces?.trunk) pl.animT = this.trunk.footed(t);
    try {
      if (!(this.pieces?.legs && this.footwork.step(dt))) super._feetClip(dt);
    } finally {
      pl.animT = t; // (the fight reads it too)
    }
  }

  /** A jump back or aside ends in his knees, and he comes up out of them: his clip had him up in two frames, and the way it was going then
   *  took him a hand's breadth over his stance, like a ball. */
  _upAgain(dt) {
    const U = this.up, C = this.cur, R = this.host?.mode === 'react' ? this.host.brain?.react : null, goes = !!R && UP.of.has(R.kind), to = C[P.bodyY];
    if (goes ? !(R.t >= UP.from) : !(U.on && this.key === 'loco')) {
      U.on = false;
      U.y = to;
      U.v = 0;
      return;
    }
    const d = to - U.y;
    if (!(d > 0)) (U.y = to), (U.v = 0);
    else {
      if (dt > 0) (U.v = Math.min(U.v + UP.push * dt, UP.most, Math.sqrt(2 * UP.push * d))), (U.y = Math.min(to, U.y + U.v * dt));
      C[P.bodyY] = U.y;
    }
    U.on = goes || this.blendT < this.blendDur || to - U.y > 0.002;
  }

  _feet(dt) {
    const key = this.key, turns = this.pieces?.trunk, T = this.trunk;
    this.footwork.on = false;
    if (this.pieces?.walk && !this.pieces.look) this._upAgain(dt);
    if (this.pieces?.react && this.reacts.feet(dt)) this.wantOK = false; // (a blow has just gone through him: drawnReact.js)
    else {
      if (this.pieces?.walk && this.pieces.legs && this.strides.step(dt)) this.key = 'loco'; // (he runs through a blow)
      if (turns) {
        if (this.key === 'loco') T.feetRound(this.cur);
        this.player.turnLag = T.round.h; // (a move's planner looks ahead itself)
      }
      if (this.pieces?.walk) this._round(dt);
      if (this.pieces?.legs && this.key === 'loco') this._stepOn();
      super._feet(dt);
      if (this.pieces?.walk && this.key === 'loco') (goBy(this), sinks(this));
      this.key = key;
    }
    if (!this.footwork.on && this.footwork.lowT > 0) this.footwork.waited(this.cur, dt, 0);
    if (!this.footwork.on && this.footwork.hop > 0) this.footwork._hops(dt, null);
    if (turns) {
      T.leapt(this.cur);
      if (T.fly.on && this.footwork.on) this.footwork.drew();
      T.turned(this.cur);
    } else {
      if (!this.pieces?.look) T.round.put = false; // (a pose only looked at, drawnClock.js, leaves it as it is)
      this.air = 0;
    }
  }

  /** His feet as his body turns over them on foot (ROUND). */
  _round(dt) {
    const pl = this.player, yaw = pl?.yaw, was = this.yawWas;
    this.yawWas = yaw;
    if (this.key !== 'loco' || !pl.position || pl.aloft || !(dt > 0) || !Number.isFinite(yaw) || !Number.isFinite(was)) return;
    const w = wrapAngle(yaw - was) / dt;
    this.yawRate = Math.abs(w) > 25 ? 0 : (this.yawRate ?? 0) + (w - (this.yawRate ?? 0)) * Math.min(1, dt / 0.04);
    if (this.pieces.trunk && !this.cycOn) return; // (he turns where he stands: trunk.js feetRound)
    const G = this.gait, T = (G.len * this.drawScale) / Math.max(0.3, this.speed), on = this.cycOn;
    for (let k = 0; k < 2; k++) {
      const F = this.feet[k], iy = k ? P.lFy : P.rFy;
      if (!F.init) continue;
      if (F.lock) {
        const over = wrapAngle(F.wyaw - yaw - this.cur[iy]), l = Math.abs(over) - ROUND.off;
        if (l <= 0) continue;
        const a = F.wyaw, r = ROUND.ball * this.drawScale;
        F.wyaw = a - Math.sign(over) * Math.min(l, ROUND.most * dt);
        F.wx += r * (Math.sin(a) - Math.sin(F.wyaw));
        F.wz += r * (Math.cos(a) - Math.cos(F.wyaw));
        continue;
      }
      let u = k ? this.phase : this.phase + 0.5;
      u -= Math.floor(u);
      const left = F.mode === 1 ? (1 - F.s) * F.dur : on ? (1 - u) * T : 0;
      this.cur[iy] += clamp(this.yawRate * Math.min(ROUND.soon, left + 0.5 * G.beta * T), -ROUND.lead, ROUND.lead);
    }
  }

  /** A step of the planner's under way as the move ends goes on from where it is to where he stands now (the foot took off a second
   *  time, in the air). */
  _stepOn() {
    const c = this.cur;
    for (let k = 0; k < 2; k++) {
      const F = this.feet[k], i = k ? P.lF : P.rF;
      if (!F.own || F.lock || F.mode !== 1 || !(F.s > 0.05 && F.s < 0.97)) continue;
      const x = c[i] - F.ox, z = c[i + 2] - F.oz, by = wrapAngle(c[k ? P.lFy : P.rFy] - F.oyaw), way = Math.hypot(x, z);
      if (!(way < 0.3 && Math.abs(by) < 0.6)) continue;
      // (the stand's own step, set so that it is there now: from as far behind, its arc as high)
      const left = Math.max(F.dur * (1 - F.s), way / 2.5, Math.abs(by) / 8), s = Math.min(F.s, 0.7), e = smoothstep(0, 1, s), m = e / (1 - e);
      F.lx = F.ox - x * m;
      F.lz = F.oz - z * m;
      F.lyaw = F.oyaw - by * m;
      F.ly = ANK;
      F.lift = ((F.oy - ANK) / Math.sin(Math.PI * s) - 0.05) / 0.25;
      F.s = s;
      F.dur = left / (1 - s);
      F.own = F.led = F.told = false;
    }
  }

  /** A foot rolls: about its ball with the heel up, about its heel with the toes up. The planner's spot is where its sole
   *  lies flat; the ankle goes where the roll takes it, and nothing of the sole goes into the floor or slides on it. */
  _leg(leg, p, fi, ki, yi, ffi) {
    const R = this.rollAt, k = fi === P.lF ? 1 : 0;
    if (R && this.pieces?.react && this.reacts._leg(leg, p, fi, ki, yi, ffi)) return;
    if (R && this.kickStretch && this.pieces?.legs && this._openAsKicked(leg, p, fi, k)) {
      const KS = this.kickStretch, x = p[fi], y = p[fi + 1], z = p[fi + 2];
      p[fi] = _t.x;
      p[fi + 1] = _t.y;
      p[fi + 2] = _t.z;
      this.kickStretch = null;
      this._legAt(leg, p, fi, ki, yi, ffi, k);
      this.kickStretch = KS;
      p[fi] = x;
      p[fi + 1] = y;
      p[fi + 2] = z;
      return;
    }
    this._legAt(leg, p, fi, ki, yi, ffi, k);
  }

  /** `kickStretch` (HeroAnimator._leg: a kicking leg that is nearly out is opened all the way) with a way back: taken away as the foot
   *  came in it had the knee fold three times as fast as the foot moved, 60 degrees in one frame. It goes over `KICKED` s instead.
   *  True: the foot, opened, is in `_t` (root space). */
  _openAsKicked(leg, p, fi, k) {
    const [a, b, by, lift0, lift1] = this.kickStretch, L = DIM.thigh + DIM.shin, r = this.rig, S = leg.thigh.position, was = this.kicked[k];
    const w = smoothstep(lift0, lift1, p[fi + 1]);
    _t.set(p[fi], p[fi + 1], p[fi + 2]);
    r.pelvis.worldToLocal(r.root.localToWorld(_t)).sub(S);
    const l = _t.length(), now = w > 0 && l > 1e-4 ? smoothstep(a * L, b * L, l) : 0, on = Math.max(now, w > 0 && !this.pieces.look ? was - this.frameDt / KICKED : 0);
    if (!this.pieces.look) this.kicked[k] = on;
    if (!(on * w > 1e-3)) return false;
    _t.multiplyScalar((l + on * w * by * L) / l).add(S);
    r.root.worldToLocal(r.pelvis.localToWorld(_t));
    return true;
  }

  _legAt(leg, p, fi, ki, yi, ffi, k) {
    const R = this.rollAt;
    if (!R || !this.pieces?.walk) return super._leg(leg, p, fi, ki, yi, ffi);
    const to = this.pieces.trunk && this.trunk.fly.on && this.trunk.fly.heel[k] ? this.trunk.fly.heel[k] : this.wantOK ? this._rollOf(k) : this.footwork.on ? this.footwork.rollOf(k) : 0;
    R[k] += (to - R[k]) * (1 - Math.exp(-40 * this.frameDt));
    const x = p[fi], y = p[fi + 1], z = p[fi + 2], fy = p[P.yaw] + clamp(wrapAngle(p[yi] - p[P.yaw]), -1.2, 1.2);
    const on = this.wantOK ? this._lands(k) : 0;
    if (on > 0) {
      const q = this.frameDt > 0 ? ROLLS * this.frameDt : 9;
      R[k] += clamp((this._tiptoe(leg, x, y, z, fy, R[k], this.sole.feet[k]) - R[k]) * on, -q, q);
    }
    const h = R[k];
    if (Math.abs(h) < 1e-3) return super._leg(leg, p, fi, ki, yi, ffi);
    rollSole(this.sole.feet[k], h, _roll);
    p[fi] = x + _roll.on * Math.sin(fy);
    p[fi + 1] = y + _roll.up;
    p[fi + 2] = z + _roll.on * Math.cos(fy);
    super._leg(leg, p, fi, ki, yi, ffi);
    p[fi] = x;
    p[fi + 1] = y;
    p[fi + 2] = z;
    pitchBy(leg.foot.quaternion, h);
  }

  /** A foot that stands further off than his leg goes comes up on its ball, or, well ahead of him as he walks, stands on its heel with the toes up (it
   *  hung flat over the floor): the roll, on from `h`, with which its ankle is in reach; the best there is, where none has it there. */
  _tiptoe(leg, x, y, z, fy, h, sole) {
    const r = this.rig, far = (a) => {
      rollSole(sole, a, _roll);
      _t.set(x + _roll.on * Math.sin(fy), y + _roll.up, z + _roll.on * Math.cos(fy));
      return r.pelvis.worldToLocal(r.root.localToWorld(_t)).distanceTo(leg.thigh.position);
    };
    if (far(h) <= REACH) return h;
    r.root.worldToLocal(r.pelvis.localToWorld(_t.copy(leg.thigh.position)));
    const way = this.cycOn && (x - _t.x) * Math.sin(fy) + (z - _t.z) * Math.cos(fy) > AHEAD ? -1 : 1; // (as he walks: a foot he only stands on comes up on its ball)
    let lo = Math.max(0, way * h), hi = way < 0 ? HEEL : TIPTOE;
    if (lo >= hi) return h;
    if (far(way * hi) > REACH) {
      let best = far(way * hi);
      for (let i = 1, l = lo, n = hi - lo; i < 8; i++) {
        const d = far(way * (l + (n * i) / 8));
        if (d < best) (best = d), (hi = l + (n * i) / 8);
      }
      if (best > REACH) return way * hi;
    }
    for (let i = 0; i < 7; i++) {
      const m = (lo + hi) / 2;
      if (far(way * m) > REACH) lo = m;
      else hi = m;
    }
    return way * hi;
  }

  /** How much foot `k` has the floor under it already: all of it as it stands, and more and more as it comes down (one that lands at the
   *  end of his reach comes down on its heel or its ball: it went over onto that in the frame after). */
  _lands(k) {
    const F = this.feet[k];
    if (F.lock) return 1;
    if (F.mode === 1) return smoothstep(0.6, 1, F.s);
    if (F.mode !== 0 || !this.cycOn) return 0;
    let u = k ? this.phase : this.phase + 0.5;
    u -= Math.floor(u);
    return smoothstep(0.6, 1, (u - this.gait.beta) / Math.max(0.05, 1 - this.gait.beta));
  }

  /** What foot `k` (0 right, 1 left) does with its roll now: the stride's, a step's of the planner's own, or none (it stands). */
  _rollOf(k) {
    const F = this.feet[k];
    if (F.lock) {
      if (!this.cycOn) return this.pieces.trunk ? this.trunk.round.heel[k] : 0;
      let u = k ? this.phase : this.phase + 0.5;
      u -= Math.floor(u);
      return u < this.gait.beta ? this.rollTo[k] : 0;
    }
    if (F.mode === 1) return 0.5 * (1 - smoothstep(0.1, 0.55, F.s)) - 0.16 * smoothstep(0.55, 0.85, F.s) * (1 - smoothstep(0.92, 1, F.s));
    return this.rollTo[k];
  }

  /** After the layers (bossBody.js, react.js): what a joint does with the pose as it is drawn. */
  finish(dt) {
    const r = this.rig, S = this.sole;
    if (this.pieces?.any) this.joints.apply(this.pieces, dt);
    if (this.pieces?.feet) {
      // his soles on the floor, all of him with them
      r.body.position.y += S.raise;
      if (S.tilt) {
        const k = 1 - this.clipLegs; // (a clip's own foot lies as the model's does)
        pitchBy(r.legs.R.foot.quaternion, S.tilt[0] * k);
        pitchBy(r.legs.L.foot.quaternion, S.tilt[1] * k);
      }
      const own = this.pieces.walk ? this._walks() : 0;
      if (own < 1) this.footing.step(r, dt, this.clipLegs, this.drawScale);
      if (own > 0) {
        this.footing.own = own;
        this.footing.walk(r, this._ask, S.tilt);
      }
    }
    if (this.pieces?.legs && this.footwork.hop > 0) r.body.position.y += this.footwork.hop; // (between two steps he is in the air, all of him)
    if (this.pieces?.react) this.reacts.finish();
  }

  /** His cloth, last of all: off where his hips and his legs are drawn (drawnCloth.js; the old springs rest while it has it). */
  hang(dt, live) {
    if (this.pieces?.cloth) this.cloth ??= new DrawnCloth(this);
    this.cloth?.step(dt, live);
  }

  _coat(dt) {
    if (!this.pieces?.cloth) super._coat(dt);
  }

  _streamers(dt) {
    if (!this.pieces?.cloth) super._streamers(dt);
  }

  teleported(...a) {
    super.teleported(...a);
    this.cloth?.teleported();
  }

  /** How much of his feet is the planner's over a model's own walk or run (0..1). That one goes out under the move he has begun, and
   *  comes in while the clip of the last one goes: put there all at once, or not at all from the move's first frame, a foot was
   *  20 to 60 cm further on in one frame. */
  _walks() {
    if (this.clipMove === null) return this.clipGoes > 0.004 && this.wantOK ? 1 : 0;
    return smoothstep(0, 0.2, this.clipGoes) * (1 - this.clipMove);
  }

  /** Where the planner has foot `k` (0 right, 1 left) this frame, and how much it holds it there (clipGait.js Footing.walk). */
  _footNow(k, O) {
    const c = this.cur, i = k ? P.lF : P.rF, F = this.feet[k];
    O.x = c[i];
    O.up = Math.max(0, c[i + 1] - ANK);
    O.z = c[i + 2];
    O.yaw = c[k ? P.lFy : P.rFy];
    O.k = O.on = 1;
    if (F.lock || F.mode !== 0) return;
    let u = k ? this.phase : this.phase + 0.5;
    u -= Math.floor(u);
    const s = clamp((u - this.gait.beta) / Math.max(0.05, 1 - this.gait.beta), 0, 1);
    O.k = 1 - smoothstep(0, 0.4, s) + smoothstep(0.6, 1, s);
    // (over the floor some of the planner's way all through the swing: taking up speed the clip is behind it, and caught up in two
    // frames as it came down)
    O.on = Math.max(O.k, 0.4);
  }
}
