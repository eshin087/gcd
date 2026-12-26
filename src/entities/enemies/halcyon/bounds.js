import { DIM } from '../../player/heroDims.js';
import { P, to3 } from '../../player/anim.js';
import { clamp, lerp, smoothstep } from '../../../core/math.js';

// BEHIND A HERO WHO RUNS HE BOUNDS (`?anatomy=poses`; the body that is drawn, duelist/drawnBody.js). touch.js lands him out of every
// dash in one pose: that foot ahead, both set wide, still for a third of a second (the owner's pick). A hero at a run is out of reach
// again before it is over, so it came twice a second, the same foot in front every time: a pogo stick. The rhythm is the fight's and
// stays. A short hop is drawn as one stride of a bound: he comes down on the other foot; the leg behind swings through while he
// stands and its knee drives up; the leg he stands on opens and stays behind, long; his arms go against his legs, his chest is over
// his front foot as he leaves it. A landing out of a real dash, and one he stays in, is touch.js's own.
//
// `DrawnTouch` is what the drawn body's poses read as his landing (poses.js touchLoco): touch.js's numbers, on feet of its own.

const ANK = DIM.ankle;
const B = {
  short: 6.5, // m: a dash at a hero no further than this is a hop
  lift: 15, rel: 8, // 1/s: from a walk into the air: his body, his feet
  chain: 0.36, // s: he is off again within this: the leg behind does not touch down
  // where the free foot goes (out from his middle line, up, ahead): behind him as he lands, past the other, up in front as he goes
  through: [[0.1, ANK + 0.27, -0.36], [0.085, ANK + 0.17, -0.02], [0.1, ANK + 0.36, 0.17]],
  // … and on, off the street: out ahead and down
  lead: [[0.1, ANK + 0.36, 0.17], [0.1, ANK + 0.3, 0.39], [0.115, ANK, 0.3]],
  // the one he pushed off
  trail: [[0.12, ANK + 0.05, -0.5], [0.1, ANK + 0.24, -0.58], [0.1, ANK + 0.27, -0.36]],
  hands: [[0.03, -0.25, 0.27], [0.09, -0.42, -0.2]], // out, up, ahead: the one that goes forward, the one that goes back
  pole: [0.6, -0.55, -0.65],
};
/** Through three places, the second at a half. */
const via = (K, k, u) => K[0][k] * (1 - u) * (1 - 2 * u) + 4 * K[1][k] * u * (1 - u) + K[2][k] * u * (2 * u - 1);

export class DrawnTouch {
  constructor(D) {
    this.D = D;
    this.off = new Float64Array(8);
    this.f0 = new Float64Array(6);
    this.v0 = new Float64Array(6);
    this.was = new Float64Array(6);
    this.st = '';
    this.first = 1; // the foot he comes down on: 1 his left, 0 his right
    this.t = 9;
    this.k = this.T = 0;
    this.air = this.fly = this.reach = this.arms = this.plant = this.pitch = this.roll = this.sink = this.fold = this.turn = this.rel = 0;
    this.bnd = 0; // how much of him is in a bound
    this.q = 0; // on the street: how far he is to the next one
    this.u = 0; // off it: how far he is through this one
    this.hop = false;
    this.lift = 0; // how much of his pose is off the street in it: out of a walk it is not there in one frame
    this.dist = NaN;
    this.rate = 0; // m/s the hero gets away from him
  }

  /** Before his pose, with what touch.js has made of this frame. */
  step(dt) {
    const D = this.D, d = D.d, S = d.touch, A = D.B, cur = A.cur, h = d.game?.player?.position, M = d.T.move, foot = d.mode === 'foot';
    if (!S) return;
    const dist = h ? Math.hypot(h.x - d.position.x, h.z - d.position.z) : 9, v = d.pilot.groundVel;
    if (dt > 0) {
      const r = Number.isFinite(this.dist) ? clamp((dist - this.dist) / dt, -12, 12) : 0;
      this.rate += (r - this.rate) * (1 - Math.exp(-dt * 14));
    }
    this.dist = dist;
    if (S.st !== this.st || (S.st === 'down' && S.t < this.t - 1e-3)) this._turns(S, A, cur, dist, v, foot);
    if (dt > 0) for (let i = 0; i < 6; i++) this.was[i] = this._foot(cur, i);
    this.st = S.st;
    this.t = S.t;
    this.k = S.k;
    this.T = S.T;
    for (const f of ['fly', 'reach', 'arms', 'plant', 'pitch', 'roll', 'sink', 'fold', 'turn']) this[f] = S[f];
    this.air = S.air;
    if (!foot) {
      this.bnd = Math.max(0, this.bnd - dt * 9);
      return;
    }
    if (S.st === 'down') {
      this.rel = 0;
      // will he be off again, and how soon? (touch.js glide: a hero past `sprintAt` who runs)
      const eta = Math.max(0.2 - S.t, dist >= M.sprintAt ? 0 : this.rate > 0.8 ? (M.sprintAt - dist) / this.rate : 9);
      const on = eta < B.chain && S.t + eta < 0.7, q = on ? S.t / Math.max(0.02, S.t + eta) : 0;
      this.q += clamp(q - this.q, -dt * 8, dt * 9);
      const to = on ? (this.hop ? 1 : smoothstep(0.35, 0.7, this.q)) : 0;
      this.bnd += clamp(to - this.bnd, -dt * 8, dt * 12);
    } else {
      this.lift = Math.min(1, this.lift + dt * B.lift);
      this.rel = Math.max(0, this.rel - dt * B.rel);
      this.air = Math.max(this.air, this.hop ? this.lift : 0);
      const f = S.st === 'flare';
      this.u = Math.max(this.u, f ? lerp(this.u0, 1, S.k) : 0);
      if (!f) this.u0 = this.u = Math.min(0.25, this.u + dt / 0.2);
      this.bnd += clamp((this.hop ? 1 : 0) - this.bnd, -dt * 9, dt * 20);
    }
  }

  /** His feet as his pose has them (`i`: right x y z, left x y z), without what airLegs.js adds: it goes on adding that, and a brake that
   *  began at a foot his turn had swung aside was swung aside once more: 16 cm in one frame. */
  _foot(cur, i) {
    return cur[P.rF + i] - (this.D.d.airLegs?.told(P.rF + i) ?? 0);
  }

  /** After the planner's feet, while he stands: the free one is the bound's, not a step's. */
  free(dt) {
    const A = this.D.B, w = this.st === 'down' ? smoothstep(0.02, 0.5, this.bnd) : 0;
    if (!(w > 0) || A.key !== 'loco') return;
    const i = 1 - this.stood, o = i ? P.lF : P.rF, F = A.feet[i], cur = A.cur;
    for (let k = 0; k < 3; k++) cur[o + k] = lerp(cur[o + k], A.target[o + k], w);
    if (A.rollAt) A.rollAt[i] *= 1 - w;
    F.lock = false;
    F.mode = 2;
    F.ox = cur[o];
    F.oy = cur[o + 1];
    F.oz = cur[o + 2];
    F.oyaw = cur[i ? P.lFy : P.rFy];
  }

  /** From the street to the air, into the brake, onto the street. */
  _turns(S, A, cur, dist, v, foot) {
    if (S.st === 'air') {
      const d = this.D.d, fwd = v.x * Math.sin(d.yaw) + v.z * Math.cos(d.yaw), sp = Math.hypot(v.x, v.z);
      this.hop = foot && this.st === 'down' && dist < B.short && fwd > 0.6 * sp;
      this.u = this.u0 = 0;
      this.lift = this.bnd > 0.3 ? 1 : 0;
      // (… and his feet go there from where they were, not from where a stride at a dash's pace has them)
      this.rel = this.hop && !this.lift ? 1 : 0;
      for (let i = 0; i < 6; i++) this.off[i < 3 ? i : i + 1] = this._foot(cur, i);
      this.off[3] = cur[P.rFy];
      this.off[7] = cur[P.lFy];
      // (the leg behind goes first: he comes down on that one)
      if (this.hop) this.first = cur[P.lF + 2] < cur[P.rF + 2] ? 1 : 0;
      if (this.hop && this.bnd > 0.3) this.first = this.stood ? 0 : 1;
    } else if (S.st === 'flare') {
      if (!this.hop) this.first = S.first;
      for (let i = 0; i < 6; i++) {
        this.f0[i] = this._foot(cur, i);
        this.v0[i] = clamp((this.f0[i] - this.was[i]) * 60, -10, 10);
      }
    } else {
      if (!this.hop) this.first = S.first;
      this.stood = this.first;
      this.q = 0;
      if (foot && S.t < 0.05) A.phase = this.first ? 0 : 0.5; // (the stride goes on from this foot: touch.js _down)
    }
  }
}

/** The bound, over his footwork's pose `p`. No allocation. */
export function bound(p, T, G) {
  const w = T?.bnd;
  if (!(w > 0.001)) return;
  const down = T.st === 'down', first = down ? T.stood : T.first, s = first ? 1 : -1, q = T.q, u = T.u;
  const lead = down ? s * Math.cos(Math.PI * q) : s; // (+1 his left leg ahead .. -1 his right)
  const f = down ? 1 - first : first, F = f ? P.lF : P.rF, O = f ? P.rF : P.lF, e = f ? 1 : -1; // (the free foot, the other)
  const K = down ? B.through : B.lead, k = down ? q : u;
  to3(p, F, e * via(K, 0, k), Math.max(ANK, via(K, 1, k)), via(K, 2, k), w);
  if (down) to3(p, O, -e * 0.13, ANK, 0.19, w);
  else to3(p, O, -e * via(B.trail, 0, u), via(B.trail, 1, u), via(B.trail, 2, u), w);
  to3(p, f ? P.lK : P.rK, e * 0.12, down ? 0.35 * q : 0.35 * (1 - u), 1, w);
  to3(p, f ? P.rK : P.lK, -e * 0.12, 0, 1, w);
  p[P.rFy] = lerp(p[P.rFy], -0.12, w);
  p[P.lFy] = lerp(p[P.lFy], 0.12, w);
  p[P.footFlat] = lerp(p[P.footFlat], 1, w);
  p[f ? P.lFf : P.rFf] = lerp(p[f ? P.lFf : P.rFf], down ? 0.25 + 0.25 * q : lerp(0.5, 1, u), w);
  p[f ? P.rFf : P.lFf] = lerp(p[f ? P.rFf : P.lFf], down ? 1 : 0.2, w);
  // his weight goes down into the leg and out of it again, forward over the foot
  const go = smoothstep(0.35, 1, q), pitch = down ? lerp(0.12, 0.3, q) : lerp(0.32, 0.13, u);
  p[P.bodyX] = lerp(p[P.bodyX], down ? 0.03 * s : 0, w);
  p[P.bodyY] = lerp(p[P.bodyY], down ? lerp(-0.05 + 0.6 * T.sink, 0, go) : lerp(0, -0.05, u), w);
  p[P.bodyZ] = lerp(p[P.bodyZ], down ? lerp(-0.02, 0.17, smoothstep(0, 1, q)) : lerp(0.12, -0.02, smoothstep(0, 1, u)), w);
  p[P.pitch] = lerp(p[P.pitch], pitch, w);
  p[P.roll] = lerp(p[P.roll], 0, w);
  p[P.yaw] = lerp(p[P.yaw], -0.03, w);
  p[P.pelvX] = lerp(p[P.pelvX], 0, w);
  p[P.pelvY] = lerp(p[P.pelvY], -0.2 * lead, w);
  p[P.pelvZ] = lerp(p[P.pelvZ], down ? 0.05 * s * (1 - q) : 0, w);
  p[P.spX] = lerp(p[P.spX], 0.05, w);
  p[P.spY] = lerp(p[P.spY], 0.38 * lead, w);
  p[P.spZ] = lerp(p[P.spZ], down ? -0.05 * s * (1 - q) : 0, w);
  p[P.hdX] = lerp(p[P.hdX], G.GUARD.hdX - 0.85 * pitch, w);
  p[P.hdY] = lerp(p[P.hdY], 0.03 - 0.17 * lead, w);
  for (let i = 0; i < 2; i++) {
    const g = i ? 1 : -1, a = 0.5 - 0.5 * g * lead, R = B.hands, H = i ? P.lH : P.rH; // (against his legs)
    to3(p, H, g * lerp(R[1][0], R[0][0], a), lerp(R[1][1], R[0][1], a), lerp(R[1][2], R[0][2], a), w);
    to3(p, i ? P.lP : P.rP, g * B.pole[0], B.pole[1], B.pole[2], w);
  }
}
