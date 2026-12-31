import { P } from '../../player/anim.js';
import { wrapAngle } from '../../../core/math.js';

// ANSELM'S FEET WHERE A CLIP CANNOT KNOW WHAT IS ASKED OF THEM, DRAWN (`?anatomy=poses`; ADR-boss-anatomy). They are told where and
// when to step the way the body behind a blow does it (`pilot.stride`; duelist/bossBody.js, footwork.js).

// how he comes back in to the floor from a kick out by the wall, s after it: the foot that kicked is down; the other one leaves the
// floor, is down
const BACK = { down: 0.27, off: 0.12, through: 0.46, least: 0.3 };
// how he turns about with a load, s after he has it: from .. to, in which no foot goes of itself; a foot further from its place than
// `least` (m) steps to it: when, if it is the one he turns on; the other one after it, or at once
const ABOUT_FACE = { from: -0.07, to: 0.34, least: 0.16, on: [0, 0.15], after: [0.14, 0.31], once: [0.06, 0.23] };
// how he changes his feet on the way home from a blow struck off the other one: this much of the recovery he stays on them as he
// struck; then the front one goes, the other one after it, each this long in the air (s), his hips up to `up` over them (bodyY)
const CHANGE = { at: 0.36, after: 0.035, air: 0.2, up: -0.09 };
// the turn behind his jet-spun elbow, s after it lands: it begins, the latest it may, the other foot is down so long after the turn
const WHIRL = { from: 0.012, by: 0.08, late: 0.03 };

/** His feet where a clip cannot know what is asked of them. Drawn only: which way he turns and how far he is sent is the fight's.
 *    about  he turns round with what he lifts, half a turn, to whichever side the hero is nearer: he takes hold of it with the foot in
 *           front that he will not have to cross (the planner's own way of striking from the other foot, footwork.js `mir`)
 *    back   after a kick out by the wall the fight carries him in to the floor at once, metres in a third of a second (terrain.js
 *           `_home`): a bound, down on the foot that kicked and on to the other. The planner sees nothing of that way and let the leg
 *           he had stood on trail after him on its toes.
 *    whirl  his jet-spun elbow lands with his back to the hero, half way through the turn. The planner's turn on one foot had the other
 *           all the way round by then: his legs crossed under him at the blow. He lands it on the right one and goes on round on that.
 *    change a last blow struck with the other foot in front than his guard has (Lauds, whose kick comes down there): the planner drew
 *           the front one back at once, from under him, and he sank on to that knee. He stays on both until he is up, then changes
 *           them in one hop. */
export class Errands {
  /** `D`: the drawn body (duelist/drawnBody.js). */
  constructor(D) {
    this.D = D;
    this.act = null;
    this.other = this.told = false;
    this.stays = null; // the foot he turns on is where it will be
    this.lead = null; // the foot he changes first
    this.lift = 0; // how far up he is in the change
    this.elbow = null; // the blow he whirls on from
    this.at = [{ x: 0, z: 0, yaw: 0 }, { x: 0, z: 0, yaw: 0 }];
    const own = D.body.before;
    D.body.before = (dt) => {
      own.call(D.body, dt);
      this._tell();
    };
  }

  /** Over the clip's pose, before his feet are planned: up through the change. */
  pose(p) {
    if (this.lift > 0) p[P.bodyY] += Math.max(0, CHANGE.up - p[P.bodyY]) * this.lift;
  }

  _tell() {
    this.lift = 0;
    const { view: d, B } = this.D, a = d.mode === 'act' && B.pieces?.poses && B.pieces.legs ? d.brain.act : null;
    if (a !== this.act) {
      this.act = a;
      this.other = false;
      if (this.told) for (const Q of d.pilot.stride ?? []) Q.go = Q.hold = Q.hop = Q.place = false;
      this.told = false;
      this.stays = this.lead = this.elbow = null;
      if (a?.name === 'censerWheel' || a?.name === 'thurible') for (const b of a.beats) if (b.def.part === 'elbowR') this.elbow = b;
      if (a?.name === 'relic') this.other = this._leftAbout(d, a);
    }
    if (!a) return;
    if (this.other && B.footwork.act === a) B.footwork.mir.fill(1);
    if (this.elbow) this._whirl(B, a);
    if (a.name === 'relic') this._about(d, B, a);
    else if (a.name === 'offertory') this._back(d, B, a);
    else this._change(d, B, a);
  }

  _whirl(B, a) {
    const W = B.footwork, T = W.turn, b = this.elbow, F = B.feet[0], S = B.feet[1], t = a.t - b.impact;
    if (W.act !== a) return;
    T.seen = Infinity;
    W.mir[b.index] = 0;
    if (b === T.of || t < WHIRL.from || t > WHIRL.by || !F.lock) return;
    const HS = B.drawScale, x = (S.lock ? S.wx : S.qx) - F.wx, z = (S.lock ? S.wz : S.qz) - F.wz;
    T.of = b;
    T.on = T.ok = true;
    T.foot = 0;
    T.from = T.a0 = a.t;
    T.to = b.impact + b.F;
    T.b = T.to + WHIRL.late;
    T.all = -3.9; // (rad: from the blow to his guard, drawnBoost.js `spun`)
    T.a = Math.atan2(x, z);
    T.r = Math.hypot(x, z) / HS;
    T.then = W._rests(1); // (where it lands, from the first: its way there swung about with the clip's own foot)
    T.by = T.ty = NaN;
    T.deep = 0;
    S.sy = S.lock ? 0 : Math.max(0, S.oy - 0.07);
    S.lyaw = S.lock ? S.wyaw : S.qyaw;
    S.lock = S.led = S.told = S.down = S.aim = false;
    S.mode = 4;
    S.s = 0;
  }

  /** Home from a blow struck off the other foot: he stays on both, then changes them in the air. (Another move on its way: it begins
   *  from the feet he stands on.) */
  _change(d, B, a) {
    const K = CHANGE, W = B.footwork, St = d.pilot.stride, n = W.mir.length - 1, b = W.beats[n];
    if (!St || W.act !== a || n < 0 || W.next >= 0 || W.mir[n] !== 1 || !(a.t > b.impact)) return;
    this.told = true;
    const go = a.recoveryStart + K.at * (a.end - a.recoveryStart), x = (a.t - go + 0.07) / (K.after + K.air + 0.1), p = d.position, F0 = B.feet[0], F1 = B.feet[1], s = Math.sin(d.yaw), c = Math.cos(d.yaw);
    // (which one is in front: the one that goes back)
    this.lead ??= (F0.wx - F1.wx) * s + (F0.wz - F1.wz) * c > 0 ? 0 : 1;
    this.lift = !a.next && x > 0 && x < 1 ? Math.sin(Math.PI * x) ** 2 : 0;
    for (let k = 0; k < 2; k++) {
      const f = k ? 1 - this.lead : this.lead, Q = St[f], t0 = go + k * K.after, left = t0 + K.air - a.t;
      Q.go = Q.down = Q.hop = Q.place = Q.dash = Q.far = false;
      Q.land = 0;
      Q.hold = true;
      if (!a.next && a.t >= t0 && left > 1 / 120) this._step(Q, this._place(f, 9, p.x, p.z, d.yaw), left);
    }
  }

  /** Where the clip has foot `f` at `t`, him standing at (px, pz) turned to `yaw` → this.at[f]: the room's (x, z), and its yaw there. */
  _place(f, t, px, pz, yaw) {
    const { B } = this.D, W = B.footwork, r = W.ahead.at(t), m = W.m, i = (m ? 1 - f : f) * 4, q = m ? -1 : 1, x = q * r[i] * B.drawScale, z = r[i + 2] * B.drawScale, c = Math.cos(yaw), s = Math.sin(yaw), o = this.at[f];
    o.x = px + x * c + z * s;
    o.z = pz + z * c - x * s;
    o.yaw = yaw + q * r[i + 3];
    return o;
  }

  _step(Q, o, left) {
    Q.hold = false;
    Q.go = Q.hop = true;
    Q.left = left;
    Q.x = o.x;
    Q.z = o.z;
    Q.yaw = o.yaw;
  }

  /** Half a turn with it in his hands: on the ball of the foot that will be in front, the other one round behind him. */
  _about(d, B, a) {
    const K = ABOUT_FACE, St = d.pilot.stride, H = d.game?.player?.position, W = B.footwork, t0 = a.beats[1].start, t = a.t - t0, p = d.position;
    if (!St || !H || W.act !== a || t < K.from || t > K.to + 0.05) return;
    this.told = true;
    const yaw = Math.atan2(H.x - p.x, H.z - p.z), on = this.other ? 1 : 0;
    let turns = true;
    for (let k = 0; k < 2; k++) {
      const f = k ? 1 - on : on, Q = St[f], F = B.feet[f], o = this._place(f, t0 + K.to, p.x, p.z, yaw);
      Q.go = Q.down = Q.hop = Q.place = Q.dash = Q.far = false;
      Q.land = 0;
      Q.hold = t <= K.to;
      if (!k) turns = this.stays ??= Math.hypot(F.wx - o.x, F.wz - o.z) < K.least * B.drawScale;
      const w = k ? (turns ? K.once : K.after) : K.on;
      if ((!k && turns) || t < w[0] || w[1] - t < 1 / 120) continue;
      this._step(Q, o, w[1] - t);
    }
  }

  /** Is the hero round to his left, once he stands before the piece? */
  _leftAbout(d, a) {
    const P = d.parts?.terrain?._planOf?.(a), pc = P?.piece, H = d.game?.player?.position;
    return !!pc && !!H && Number.isFinite(P.sx + P.sz) && wrapAngle(Math.atan2(H.x - P.sx, H.z - P.sz) - Math.atan2(pc.x - P.sx, pc.z - P.sz)) > 0;
  }

  _back(d, B, a) {
    const b = a.beats[1], St = d.pilot.stride, W = B.footwork, t = a.t - b.impact, p = d.position, r = Math.hypot(p.x, p.z), R = d.bound;
    if (!St || !(t > 0.1) || W.act !== a) return;
    if (!this.told) {
      if (t > BACK.off || !(r - R > BACK.least)) return;
      this.told = true;
    }
    // (where he will stand when he is in: the spots of his guard there)
    const k = Math.min(1, R / Math.max(1e-3, r));
    for (let f = 0; f < 2; f++) {
      const Q = St[f], F = B.feet[f], land = f ? BACK.through : BACK.down;
      Q.go = Q.down = Q.hop = Q.place = Q.dash = Q.far = false;
      Q.land = 0;
      Q.hold = true;
      if (land - t < 1 / 120) continue;
      this._step(Q, this._place(f, 9, p.x * k, p.z * k, d.yaw), land - t);
      // (the one that kicked is in the air as the clip has it: it goes on from there)
      if (!f && !F.lock && F.mode !== 1) W._leave(F, F.ox, F.oy, F.oz, F.oyaw, Q.left, 0.8, p.x, p.z, Math.cos(d.yaw), Math.sin(d.yaw), d.yaw, B.drawScale);
    }
  }
}
