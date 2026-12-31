import { P } from '../../player/anim.js';
import { clamp, lerp, smoothstep, wrapAngle } from '../../../core/math.js';

// THE LONG WALK'S STRIDES, DRAWN (`?anatomy=poses,legs`; ADR-boss-anatomy). The fight carries him at the hero through the first two
// thirds of its wind-up, up to 7.5 m in a second; the old keys put his feet on a spot under him, four times, so he came gliding on
// his toes with his knees together. Here he walks it: as many strides as the way is long, each foot set down where he will be over
// it, the last two where the drawn bow stands (his right foot, then the left before him), and his hips, his shoulders and his arms go
// with them.
//
// The feet are told where to go (the foot planner's `pilot.stride`, footwork.js `told`); the pose is laid over the clip's
// (`pose`, called by DRAWN_POSES.duel). Drawn only: the way he goes and when he is there are the fight's.
//
// Model metres (his size divided out) unless called world; seconds of the move's clock.

export const STRIDES = Object.freeze({
  from: 0.045, by: 0.68, // the parts of the wind-up he goes in
  most: 1.42, // m of his way that two strides take
  lane: 0.115, toe: 0.2, // a foot to its side of his way; its toes out (rad)
  ahead: 0.4, behind: 0.42, // how far before him a foot lands at most, and how far behind him it leaves the floor
  slip: [[0.02, 0.32, 0.36], [0.33, 0.62, 0.66]], // Rebuke's: the left foot's, then the right one's: from, to (of the wind-up), and whose place in the keys
  under: 0.4, // of the first stride's time: the other foot is under him by then
  lunge: 0.23, // s before the contact the front foot leaves for the straight's long step
  swing: 0.94, // of a stride's time, a foot is on its way that long, or longer once it is out of reach
  // his body with them: hips and shoulders turned (rad), the hip of the leg that swings let down, over the foot that stands (m),
  // down as he lands (m), the hands along (m), forward into it (rad)
  hip: 0.17, chest: 0.15, list: 0.06, sway: 0.035, bob: 0.05, hand: 0.075, lean: 0.07,
});

// the share of his step in that is done at `x` of its time (bossBody.js stepIn: he gathers, springs, is there)
const gone = (x, k) => x * x * (k * (3 - 2 * x) + (1 - k) * x * (4 - 3 * x));

export class Strides {
  /** `D`: the drawn body (duelist/drawnBody.js), whose steps it tells. */
  constructor(D) {
    this.D = D;
    this.b = null;
    this.n = 0;
    this.s = -1; // strides behind him now (0 .. n), -1: he does not walk
    this.e = 0; // how much of it is in the pose
    const own = D.body.step;
    D.body.step = (b, t, gx, gz, on) => {
      own.call(D.body, b, t, gx, gz, on);
      this.s = -1;
      if (!b || !D.B.pieces?.poses || !D.B.pieces.legs) return;
      if (b.def.fsWalk) this._step(b, t, gx, gz);
      else if (b.def.fsSlip > 0) this._slip(b, t, gx, gz);
    };
    this.in0 = this.dur = this.k2 = this.a0 = this.rest = 0;
    this.at = { x: 0, z: 0, yaw: 0 };
  }

  /** The law of the way that is left to him, `way` (world m) from `t` on: how much of it he has gone by `x` is `_part(x)`. */
  _law(b, t, by, way) {
    this.in0 = b._in0 ?? b.at(0.15);
    this.k2 = b._inTwo ?? smoothstep(0.45, 0.9, way / this.D.B.drawScale);
    this.dur = Math.max(1e-3, by - this.in0);
    this.a0 = gone(clamp((t - this.in0) / this.dur, 0, 1), this.k2);
    this.rest = Math.max(1e-4, 1 - this.a0);
  }

  _part(x) {
    return clamp((gone(clamp((x - this.in0) / this.dur, 0, 1), this.k2) - this.a0) / this.rest, 0, 1);
  }

  _step(b, t, gx, gz) {
    const S = STRIDES, { view: d, B } = this.D, St = d.pilot.stride, hs = B.drawScale, by = typeof b.def.closeBy === 'number' ? b.def.closeBy : S.by;
    const t0 = b.at(S.from), t1 = b.at(by), hero = d.game?.player?.position;
    if (!St || !hero || b.hl > 0) return;
    if (t > t1 + 0.01) {
      this._bow(b, t, gx, gz);
      return;
    }
    let way = Math.hypot(gx, gz);
    const in0 = b._in0 ?? b.at(0.15);
    if (t <= in0 + 1e-3 && way < 1e-3) {
      // (he stands yet: as far as he is going to go)
      const x = hero.x - d.position.x, z = hero.z - d.position.z, l = Math.hypot(x, z) || 1;
      way = clamp(l - d.brain._ideal(b.def.zone), 0, b.close);
      gx = (x / l) * way;
      gz = (z / l) * way;
    }
    if (this.b !== b) {
      this.b = b;
      this.n = 2 * Math.max(1, Math.ceil(way / hs / S.most));
      this.act = d.brain.act;
    }
    const n = this.n, T = (t1 - t0) / n;
    if (t < t0) return;
    this.s = clamp((t - t0) / T, 0, n);
    this.e = smoothstep(0, 0.7, this.s) * (1 - smoothstep(n - 1, n, this.s));
    this._law(b, t, t1, way);
    const c = Math.cos(d.yaw), s = Math.sin(d.yaw);
    for (let f = 0; f < 2; f++) {
      const Q = St[f], F = B.feet[f], sd = f ? 1 : -1;
      Q.go = Q.down = Q.hop = Q.place = Q.dash = Q.far = false;
      Q.land = 0;
      Q.hold = true;
      // the stride that is this foot's: the right one's are the even ones
      let i = Math.floor(this.s);
      if (i % 2 !== f) i += 1;
      const land = t0 + (i + 1) * T;
      if (i >= n || land - t < 1 / 120) continue;
      const fz = ((F.lock ? F.wx : F.qx) - d.position.x) * s + ((F.lock ? F.wz : F.qz) - d.position.z) * c, under = t0 + S.under * T;
      if (!F.lock && i === 1 && t < under) {
        // (off his jets: the one that strides second is set down under him first, not carried through the air till then)
        Q.hold = false;
        Q.go = Q.hop = true;
        Q.left = Math.max(under - t, 1 / 60);
        Q.x = d.position.x + (sd * S.lane * c - 0.05 * s) * hs;
        Q.z = d.position.z + (-0.05 * c - sd * S.lane * s) * hs;
        Q.yaw = d.yaw + sd * S.toe;
        continue;
      }
      if (F.lock && land - t > S.swing * T && (fz > -S.behind * hs || land - t > 1.6 * T)) continue;
      Q.hold = false;
      Q.go = Q.hop = true;
      Q.left = land - t;
      let x, z, p;
      if (i >= n - 2) {
        // (the bow's own)
        if (!this._want(b, f, b.at(by + 0.04))) continue;
        p = 1;
        x = this.at.x;
        z = this.at.z;
        Q.yaw = d.yaw + this.at.yaw;
      } else {
        p = Math.min(this._part(land + 0.5 * T), this._part(land) + (S.ahead * hs) / Math.max(0.1, way));
        x = sd * S.lane;
        z = 0.04;
        Q.yaw = d.yaw + sd * S.toe;
      }
      Q.x = d.position.x + gx * p + (x * c + z * s) * hs;
      Q.z = d.position.z + gz * p + (z * c - x * s) * hs;
    }
  }

  /** Rebuke's slip: his root is carried to his left through the draw (moves/melee.js `beatMotion`). The left foot is out there first,
   *  his weight follows onto it, and the right one closes behind him; the step into the blow is the planner's own. */
  _slip(b, t, gx, gz) {
    const { view: d, B } = this.D, St = d.pilot.stride, hs = B.drawScale, T = STRIDES.slip;
    if (!St || b.hl > 0 || t > b.at(T[1][1]) + 0.01) return;
    this._law(b, t, b.impact, Math.hypot(gx, gz));
    const side = Math.max(0, b.def.fsSlip - (b._slip || 0)), c = Math.cos(d.yaw), s = Math.sin(d.yaw);
    for (let f = 0; f < 2; f++) {
      const Q = St[f], i = 1 - f, from = b.at(T[i][0]), to = b.at(T[i][1]);
      Q.go = Q.down = Q.hop = Q.place = Q.dash = Q.far = false;
      Q.land = 0;
      Q.hold = true;
      if (t < from || to - t < 1 / 120) continue;
      if (!this._want(b, f, b.at(T[i][2]))) continue;
      const x = this.at.x * hs + side, z = this.at.z * hs, p = this._part(to + 0.05);
      Q.hold = false;
      Q.go = Q.hop = true;
      Q.left = to - t;
      Q.x = d.position.x + gx * p + x * c + z * s;
      Q.z = d.position.z + gz * p + z * c - x * s;
      Q.yaw = d.yaw + this.at.yaw;
    }
  }

  /** The bow is held on both feet; the front one goes with the straight, down as it lands, and the rear one pushes until it has. */
  _bow(b, t, gx, gz) {
    const { view: d, B } = this.D, St = d.pilot.stride, hs = B.drawScale, left = b.impact - t;
    if (left < 0.012) return;
    const c = Math.cos(d.yaw), s = Math.sin(d.yaw);
    for (let f = 0; f < 2; f++) {
      const Q = St[f];
      Q.go = Q.down = Q.hop = Q.place = Q.dash = Q.far = false;
      Q.land = 0;
      Q.hold = true;
      if (!f || left > STRIDES.lunge || !this._want(b, 1, b.impact)) continue;
      Q.hold = false;
      Q.go = Q.hop = Q.place = true;
      Q.left = left - 0.01;
      Q.x = d.position.x + gx + (this.at.x * c + this.at.z * s) * hs;
      Q.z = d.position.z + gz + (this.at.z * c - this.at.x * s) * hs;
      Q.yaw = d.yaw + this.at.yaw;
    }
  }

  /** Where the clip has foot `f` (0 right) at `t` of the move → `this.at` { x, z, yaw } (his axes), the other foot in front if the
   *  planner strikes this blow that way (footwork.js `mirrorOf`). False: it has not read the move yet. */
  _want(b, f, t) {
    const W = this.D.B.footwork, m = W.mirrorOf(b);
    if (!W.ahead.clip) return false;
    const r = W.ahead.at(t), i = (m ? 1 - f : f) * 4, q = m ? -1 : 1, o = this.at;
    o.x = q * r[i];
    o.z = r[i + 2];
    o.yaw = q * r[i + 3];
    return true;
  }

  /** Over the clip's pose, before his feet are planned. */
  pose(p) {
    if (this.s < 0 || !(this.e > 0) || this.D.view.brain.act !== this.act) return;
    const S = STRIDES, e = this.e, a = Math.PI * this.s, cs = Math.cos(a), sn = Math.sin(a), wide = Math.min(1, this.n / 3);
    // cs: + as his left foot is before him, sn: + over his left foot
    const hip = -S.hip * cs * e * wide, chest = S.chest * cs * e * wide, list = S.list * sn * e, y = p[P.yaw];
    p[P.pelvY] += hip;
    p[P.spY] += chest - hip;
    p[P.hdY] -= chest;
    p[P.pelvZ] += list;
    p[P.spZ] -= 1.1 * list;
    p[P.bodyY] -= S.bob * (0.35 + 0.65 * (0.5 + 0.5 * Math.cos(2 * a - 0.6))) * e;
    p[P.bodyX] += S.sway * sn * Math.cos(y) * e;
    p[P.bodyZ] -= S.sway * sn * Math.sin(y) * e;
    p[P.pitch] += S.lean * e;
    p[P.hdX] -= 0.8 * S.lean * e;
    p[P.rH + 2] += S.hand * cs * e * wide;
    p[P.lH + 2] -= S.hand * cs * e * wide;
    p[P.rH + 1] += 0.2 * S.hand * cs * e * wide;
    p[P.lH + 1] -= 0.2 * S.hand * cs * e * wide;
  }
}
